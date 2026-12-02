// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adminFetch, getAdminConfigStatus, resetAdminAuthCache } from "./admin";

describe("Spree 6 Admin API helper", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetAdminAuthCache();
    vi.stubEnv("SPREE_API_URL", "https://spree.example.test");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("classifies secret sk_ tokens as X-Spree-Api-Key capable without invite user context", () => {
    vi.stubEnv("SPREE_ADMIN_TOKEN", "sk_live_abc123");

    expect(getAdminConfigStatus()).toEqual({
      tokenKind: "secret_key",
      secretKeyConfigured: true,
      userAuthConfigured: false,
      hasAdminCredentials: false,
      adminProvisioningConfigured: true,
      adminInviteConfigured: false,
    });
  });

  it("rejects publishable pk_ tokens accidentally pasted into SPREE_ADMIN_TOKEN", async () => {
    vi.stubEnv("SPREE_ADMIN_TOKEN", "pk_wrong_key");

    expect(getAdminConfigStatus().tokenKind).toBe("publishable_invalid");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const res = await adminFetch("/sellers", { method: "POST", body: {} });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(503);
      expect(res.error).toContain("pk_");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends sk_ secret keys via X-Spree-Api-Key rather than Authorization Bearer", async () => {
    vi.stubEnv("SPREE_ADMIN_SECRET_KEY", "sk_live_secret_key");

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "sell_1" }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await adminFetch<{ id: string }>("/sellers", {
      method: "POST",
      body: { name: "Abay Packaging" },
    });

    expect(res).toEqual({ ok: true, status: 201, data: { id: "sell_1" } });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://spree.example.test/api/v3/admin/sellers");
    const headers = init.headers as Record<string, string>;
    expect(headers["X-Spree-Api-Key"]).toBe("sk_live_secret_key");
    expect(headers.Authorization).toBeUndefined();
  });

  it("authenticates via /api/v3/admin/auth/login when admin credentials are set and refreshes on 401", async () => {
    vi.stubEnv("SPREE_ADMIN_EMAIL", "admin@hulum.test");
    vi.stubEnv("SPREE_ADMIN_PASSWORD", "super-secret");

    expect(getAdminConfigStatus()).toEqual({
      tokenKind: "missing",
      secretKeyConfigured: false,
      userAuthConfigured: true,
      hasAdminCredentials: true,
      adminProvisioningConfigured: true,
      adminInviteConfigured: true,
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ token: "jwt-1" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: "Token expired" } }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ token: "jwt-2" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "inv_1" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const res = await adminFetch<{ id: string }>("/sellers/sell_1/invite", {
      method: "POST",
      authMode: "user",
      body: { email: "owner@abay.et" },
    });

    expect(res).toEqual({ ok: true, status: 200, data: { id: "inv_1" } });
    expect(fetchMock).toHaveBeenCalledTimes(4);

    const [loginUrl, loginInit] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(loginUrl).toBe("https://spree.example.test/api/v3/admin/auth/login");
    expect(JSON.parse(loginInit.body as string)).toEqual({
      provider: "email",
      email: "admin@hulum.test",
      password: "super-secret",
    });

    const [, retryInit] = fetchMock.mock.calls[3] as [string, RequestInit];
    expect((retryInit.headers as Record<string, string>).Authorization).toBe(
      "Bearer jwt-2",
    );
  });

  it("refuses authMode='user' requests when only a secret sk_ key is configured", async () => {
    vi.stubEnv("SPREE_ADMIN_TOKEN", "sk_only_123");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const res = await adminFetch("/sellers/sell_1/invite", {
      method: "POST",
      authMode: "user",
      body: { email: "owner@abay.et" },
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(503);
      expect(res.error).toContain("SPREE_ADMIN_EMAIL");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("formats Spree Rails validation details cleanly", async () => {
    vi.stubEnv("SPREE_ADMIN_TOKEN", "sk_live_123");

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "validation_error",
            message: "Validation failed",
            details: { slug: ["has already been taken"] },
          },
        }),
        { status: 422, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await adminFetch("/sellers", {
      method: "POST",
      body: { name: "Duplicate" },
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(422);
      expect(res.error).toContain("slug has already been taken");
    }
  });

  it("resolves X-Spree-Store-Id from SPREE_PUBLISHABLE_KEY and attaches it to Admin JWT calls", async () => {
    vi.stubEnv("SPREE_PUBLISHABLE_KEY", "pk_store_2");
    vi.stubEnv("SPREE_ADMIN_EMAIL", "admin@hulum.test");
    vi.stubEnv("SPREE_ADMIN_PASSWORD", "super-secret");

    const fetchMock = vi
      .fn()
      // 1. Admin login returns user.stores containing store_2 (not Store.default!)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            token: "jwt-multi-store",
            user: {
              stores: [{ id: "store_2", name: "HULUM B2B", code: "hulum" }],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      // 2. GET /api/v3/store/store resolves store_2 from pk_store_2
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "store_2", name: "HULUM B2B" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      // 3. POST /api/v3/admin/sellers receives X-Spree-Store-Id: store_2
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "sell_store_2" }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const res = await adminFetch<{ id: string }>("/sellers", {
      method: "POST",
      authMode: "user",
      body: { name: "Arkeo Net" },
    });

    expect(res).toEqual({
      ok: true,
      status: 201,
      data: { id: "sell_store_2" },
    });

    const [sellerUrl, sellerInit] = fetchMock.mock.calls[2] as [
      string,
      RequestInit,
    ];
    expect(sellerUrl).toBe("https://spree.example.test/api/v3/admin/sellers");
    const headers = sellerInit.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer jwt-multi-store");
    expect(headers["X-Spree-Store-Id"]).toBe("store_2");
  });

  it("reports a clear error when SPREE_ADMIN_EMAIL lacks access to the storefront store", async () => {
    vi.stubEnv("SPREE_PUBLISHABLE_KEY", "pk_hulum");
    vi.stubEnv("SPREE_ADMIN_EMAIL", "wrong-store@hulum.test");
    vi.stubEnv("SPREE_ADMIN_PASSWORD", "super-secret");

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            token: "jwt-other",
            user: {
              stores: [{ id: "store_other", name: "Other Store" }],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "store_hulum", name: "HULUM" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const res = await adminFetch("/sellers", {
      method: "POST",
      authMode: "user",
      body: { name: "Arkeo Net" },
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(403);
      expect(res.code).toBe("store_access_mismatch");
      expect(res.error).toContain("store_hulum");
      expect(res.error).toContain("store_other");
    }
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
