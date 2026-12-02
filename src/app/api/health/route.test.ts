// @vitest-environment node
import { SpreeError } from "@spree/sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetAdminAuthCache } from "@/lib/spree/admin";

const {
  mockStoreGet,
  mockMarketsList,
  mockProductsList,
  mockCollectionsList,
  mockCategoriesList,
  mockCreateClient,
} = vi.hoisted(() => ({
  mockStoreGet: vi.fn(),
  mockMarketsList: vi.fn(),
  mockProductsList: vi.fn(),
  mockCollectionsList: vi.fn(),
  mockCategoriesList: vi.fn(),
  mockCreateClient: vi.fn(),
}));

mockCreateClient.mockReturnValue({
  store: { get: mockStoreGet },
  markets: { list: mockMarketsList },
  products: { list: mockProductsList },
  collections: { list: mockCollectionsList },
  categories: { list: mockCategoriesList },
});

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    connection: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock("@spree/sdk", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@spree/sdk")>()),
  createClient: mockCreateClient,
}));

import { GET } from "./route";

describe("GET /api/health", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetAdminAuthCache();
    vi.stubEnv("SPREE_API_URL", "https://api.hulum.test");
    vi.stubEnv("SPREE_PUBLISHABLE_KEY", "pk_test_123");
    vi.stubEnv("SPREE_MARKETPLACE_ENABLED", "true");
    vi.stubEnv("NEXT_PUBLIC_DEFAULT_COUNTRY", "et");
    vi.stubEnv("NEXT_PUBLIC_DEFAULT_LOCALE", "en");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("reports healthy status when store and localized products succeed", async () => {
    mockStoreGet.mockResolvedValue({ id: "store_1", name: "HULUM" });
    mockMarketsList.mockResolvedValue({
      data: [
        {
          name: "Ethiopia",
          currency: "ETB",
          default_locale: "en",
          supported_locales: ["en"],
          countries: [{ iso: "ET" }],
        },
      ],
    });
    mockProductsList.mockResolvedValue({
      data: [{ id: "prod_1" }],
      meta: { count: 4 },
    });
    mockCollectionsList.mockResolvedValue({
      data: [],
      meta: { count: 0 },
    });
    mockCategoriesList.mockResolvedValue({
      data: [{ id: "cat_1" }],
      meta: { count: 1 },
    });

    const response = await GET(
      new Request("https://hulum1.vercel.app/api/health"),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.status).toBe("ok");
    expect(body.config.keyStatus).toBe("publishable");
    expect(body.probes.productsLocalized.totalCount).toBe(4);
    expect(body.diagnostics).toEqual([]);
  });

  it("flags secret sk_ keys without contacting Spree", async () => {
    vi.stubEnv("SPREE_PUBLISHABLE_KEY", "sk_secret_123");

    const response = await GET(
      new Request("https://hulum1.vercel.app/api/health"),
    );
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.status).toBe("error");
    expect(body.config.keyStatus).toBe("secret_key_not_allowed");
    expect(mockCreateClient).not.toHaveBeenCalled();
  });

  it("detects market currency mismatch when default market has products but et has 0", async () => {
    mockStoreGet.mockResolvedValue({ id: "store_1", name: "HULUM" });
    mockMarketsList.mockResolvedValue({
      data: [
        {
          name: "Ethiopia",
          currency: "ETB",
          default_locale: "en",
          supported_locales: ["en"],
          countries: [{ iso: "ET" }],
        },
      ],
    });
    mockProductsList
      .mockResolvedValueOnce({ data: [{ id: "prod_1" }], meta: { count: 3 } })
      .mockResolvedValueOnce({ data: [], meta: { count: 0 } });
    mockCollectionsList.mockResolvedValue({ data: [], meta: { count: 0 } });
    mockCategoriesList.mockResolvedValue({ data: [], meta: { count: 0 } });

    const response = await GET(
      new Request("https://hulum1.vercel.app/api/health?country=et&locale=en"),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.status).toBe("empty");
    expect(body.diagnostics.join(" ")).toContain('country="et"');
  });

  it("distinguishes invalid_token from login_required gating", async () => {
    mockStoreGet.mockRejectedValue(
      new SpreeError(
        { error: { code: "invalid_token", message: "Valid API key required" } },
        401,
      ),
    );
    mockMarketsList.mockRejectedValue(
      new SpreeError(
        { error: { code: "invalid_token", message: "Valid API key required" } },
        401,
      ),
    );
    mockProductsList.mockRejectedValue(
      new SpreeError(
        { error: { code: "invalid_token", message: "Valid API key required" } },
        401,
      ),
    );
    mockCollectionsList.mockRejectedValue(
      new SpreeError(
        { error: { code: "invalid_token", message: "Valid API key required" } },
        401,
      ),
    );
    mockCategoriesList.mockRejectedValue(
      new SpreeError(
        { error: { code: "invalid_token", message: "Valid API key required" } },
        401,
      ),
    );

    const response = await GET(
      new Request("https://hulum1.vercel.app/api/health"),
    );
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.status).toBe("error");
    expect(body.diagnostics.join(" ")).toContain("401 invalid_token");
  });

  it("reports admin provisioning status booleans and flags pk_ keys in SPREE_ADMIN_TOKEN", async () => {
    vi.stubEnv("SPREE_ADMIN_TOKEN", "pk_not_an_admin_key");
    mockStoreGet.mockResolvedValue({ id: "store_1", name: "HULUM" });
    mockMarketsList.mockResolvedValue({ data: [] });
    mockProductsList.mockResolvedValue({
      data: [{ id: "prod_1" }],
      meta: { count: 1 },
    });
    mockCollectionsList.mockResolvedValue({ data: [], meta: { count: 0 } });
    mockCategoriesList.mockResolvedValue({ data: [], meta: { count: 0 } });

    const response = await GET(
      new Request("https://hulum1.vercel.app/api/health"),
    );
    const body = await response.json();

    expect(body.config.adminTokenKind).toBe("publishable_invalid");
    expect(body.config.adminProvisioningConfigured).toBe(false);
    expect(body.config.adminInviteConfigured).toBe(false);
    expect(body.diagnostics.join(" ")).toContain("SPREE_ADMIN_TOKEN");
  });

  it("probes Spree Admin access with X-Spree-Store-Id when admin credentials are set", async () => {
    vi.stubEnv("SPREE_ADMIN_EMAIL", "admin@hulum.et");
    vi.stubEnv("SPREE_ADMIN_PASSWORD", "pass123");

    mockStoreGet.mockResolvedValue({ id: "store_hulum", name: "HULUM" });
    mockMarketsList.mockResolvedValue({ data: [] });
    mockProductsList.mockResolvedValue({
      data: [{ id: "prod_1" }],
      meta: { count: 1 },
    });
    mockCollectionsList.mockResolvedValue({ data: [], meta: { count: 0 } });
    mockCategoriesList.mockResolvedValue({ data: [], meta: { count: 0 } });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            token: "admin-jwt",
            user: { stores: [{ id: "store_hulum", name: "HULUM" }] },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "store_hulum", name: "HULUM" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(
      new Request("https://hulum1.vercel.app/api/health"),
    );
    const body = await response.json();

    expect(body.probes.admin).toEqual({ ok: true, status: 200 });
    expect(body.diagnostics).toEqual([]);
  });
});
