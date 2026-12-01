import { SpreeError } from "@spree/sdk";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getClient, resetClient } from "../config";
import {
  isStorefrontAuthGateError,
  rehydrateFetchError,
  serializeFetchError,
} from "../errors";
import { normalizeSpreeApiUrl } from "../url";

describe("normalizeSpreeApiUrl", () => {
  it("keeps clean origins unchanged and strips trailing slashes", () => {
    expect(normalizeSpreeApiUrl("https://spree.example.com")).toBe(
      "https://spree.example.com",
    );
    expect(normalizeSpreeApiUrl("https://spree.example.com///")).toBe(
      "https://spree.example.com",
    );
  });

  it("prepends https:// when the scheme was omitted", () => {
    expect(normalizeSpreeApiUrl("spree.example.com")).toBe(
      "https://spree.example.com",
    );
  });

  it("strips accidental Spree mount suffixes such as /admin or /api/v3/store", () => {
    expect(normalizeSpreeApiUrl("https://spree.example.com/admin")).toBe(
      "https://spree.example.com",
    );
    expect(normalizeSpreeApiUrl("https://spree.example.com/admin/")).toBe(
      "https://spree.example.com",
    );
    expect(
      normalizeSpreeApiUrl("https://spree.example.com/api/v3/store/"),
    ).toBe("https://spree.example.com");
    expect(normalizeSpreeApiUrl("https://spree.example.com/shop/admin")).toBe(
      "https://spree.example.com/shop",
    );
  });

  it("returns empty string for blank inputs", () => {
    expect(normalizeSpreeApiUrl("   ")).toBe("");
  });
});

describe("isStorefrontAuthGateError", () => {
  it("returns true only for real storefront gating 401/403 responses", () => {
    expect(
      isStorefrontAuthGateError(
        new SpreeError(
          {
            error: {
              code: "authentication_required",
              message: "Login required",
            },
          },
          401,
        ),
      ),
    ).toBe(true);

    expect(
      isStorefrontAuthGateError(
        new SpreeError(
          { error: { code: "access_denied", message: "Forbidden" } },
          403,
        ),
      ),
    ).toBe(true);
  });

  it("returns false for invalid_token, server errors, and network failures", () => {
    expect(
      isStorefrontAuthGateError(
        new SpreeError(
          {
            error: { code: "invalid_token", message: "Valid API key required" },
          },
          401,
        ),
      ),
    ).toBe(false);

    expect(
      isStorefrontAuthGateError(
        new SpreeError(
          { error: { code: "record_not_found", message: "Not found" } },
          404,
        ),
      ),
    ).toBe(false);

    expect(isStorefrontAuthGateError(new Error("ECONNREFUSED"))).toBe(false);
  });
});

describe("getClient", () => {
  afterEach(() => {
    resetClient();
    vi.unstubAllEnvs();
  });

  it("auto-initializes with normalized SPREE_API_URL and trimmed key", () => {
    vi.stubEnv("SPREE_API_URL", "https://spree.example.com/admin/");
    vi.stubEnv("SPREE_PUBLISHABLE_KEY", "  pk_live_123  ");

    const client = getClient();
    expect(client).toBeDefined();
  });
});

describe("serializeFetchError / rehydrateFetchError", () => {
  it("preserves SpreeError status and code across cache serialization boundaries", () => {
    const authGate = new SpreeError(
      { error: { code: "authentication_required", message: "Sign in" } },
      401,
    );
    const serialized = serializeFetchError(authGate);
    const rehydrated = rehydrateFetchError(serialized);

    expect(rehydrated).toBeInstanceOf(SpreeError);
    expect(isStorefrontAuthGateError(rehydrated)).toBe(true);

    const invalidToken = new SpreeError(
      { error: { code: "invalid_token", message: "Valid API key required" } },
      401,
    );
    const rehydratedInvalid = rehydrateFetchError(
      serializeFetchError(invalidToken),
    );
    expect(rehydratedInvalid).toBeInstanceOf(SpreeError);
    expect(isStorefrontAuthGateError(rehydratedInvalid)).toBe(false);
  });
});
