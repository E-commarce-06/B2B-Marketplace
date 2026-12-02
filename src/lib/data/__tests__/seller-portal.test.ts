// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetAdminAuthCache } from "@/lib/spree/admin";

const { mockCookieStore, mockCustomersCreate } = vi.hoisted(() => ({
  mockCookieStore: {
    get: vi.fn(),
    set: vi.fn(),
    delete: vi.fn(),
  },
  mockCustomersCreate: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn().mockResolvedValue(mockCookieStore),
}));

vi.mock("@/lib/spree", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/spree")>();
  return {
    ...actual,
    getClient: () => ({
      customers: {
        create: mockCustomersCreate,
      },
    }),
  };
});

import {
  acceptSellerInvitation,
  lookupSellerInvitation,
  registerSupplierCompany,
  sellerLogout,
  submitSellerOnboardingForReview,
} from "@/lib/data/seller-portal";

const baseInput = {
  companyName: "Abay Packaging PLC",
  contactFirstName: "Abebe",
  contactLastName: "Kebede",
  email: "buyer-and-supplier@abay.et",
  phone: "+251911000000",
  tinNumber: "ET-TIN-0099",
  businessCategory: "Packaging",
  typicalBatchSize: "100 boxes",
  password: "password123",
  passwordConfirmation: "password123",
};

describe("seller-portal server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetAdminAuthCache();
    vi.stubEnv("SPREE_API_URL", "https://spree.example.test");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  describe("registerSupplierCompany", () => {
    it("never creates a storefront customer and hides internal config details when admin credentials are missing", async () => {
      const result = await registerSupplierCompany(baseInput);

      expect(mockCustomersCreate).not.toHaveBeenCalled();
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toMatch(/temporarily unavailable/i);
        expect(result.error).not.toMatch(/SPREE_|Spree Admin|secret|admin/i);
      }
    });

    it("never exposes internal admin store-access or env diagnostics to the storefront UI on failure", async () => {
      vi.stubEnv("SPREE_ADMIN_EMAIL", "admin@hulum.et");
      vi.stubEnv("SPREE_ADMIN_PASSWORD", "admin-pass");

      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            token: "admin-jwt",
            user: { stores: [] },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
      vi.stubGlobal("fetch", fetchMock);

      const result = await registerSupplierCompany(baseInput);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).not.toMatch(
          /SPREE_|Spree Admin|staff\/admin|secret|store_access/i,
        );
        expect(result.error).toMatch(/support team|try again later/i);
      }
    });

    it("creates a Spree::Seller with valid fields via X-Spree-Api-Key and never touches spree_customers", async () => {
      vi.stubEnv("SPREE_ADMIN_TOKEN", "sk_test_seller");

      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ id: "sell_123", status: "pending" }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        }),
      );
      vi.stubGlobal("fetch", fetchMock);

      const result = await registerSupplierCompany(baseInput);

      expect(mockCustomersCreate).not.toHaveBeenCalled();
      expect(result).toEqual({
        success: true,
        mode: "pending_admin_invite",
        sellerId: "sell_123",
      });

      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toBe("https://spree.example.test/api/v3/admin/sellers");
      const headers = init.headers as Record<string, string>;
      expect(headers["X-Spree-Api-Key"]).toBe("sk_test_seller");
      expect(headers.Authorization).toBeUndefined();

      const body = JSON.parse(init.body as string);
      expect(body).toMatchObject({
        name: "Abay Packaging PLC",
        contact_email: "buyer-and-supplier@abay.et",
        billing_email: "buyer-and-supplier@abay.et",
        registration_number: "ET-TIN-0099",
      });
      expect(body.email).toBeUndefined();
    });

    it("creates, invites, auto-accepts, and signs the supplier into Seller Portal when admin credentials exist", async () => {
      vi.stubEnv("SPREE_ADMIN_EMAIL", "admin@hulum.et");
      vi.stubEnv("SPREE_ADMIN_PASSWORD", "admin-pass");

      const fetchMock = vi
        .fn()
        // 1. Admin login
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ token: "admin-jwt" }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        )
        // 2. Create seller
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ id: "sell_456", status: "pending" }), {
            status: 201,
            headers: { "Content-Type": "application/json" },
          }),
        )
        // 3. Invite seller
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ id: "sell_456", status: "invited" }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        )
        // 4. List seller invitations
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              data: [
                {
                  id: "inv_789",
                  email: "buyer-and-supplier@abay.et",
                  status: "pending",
                },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        )
        // 5. Fetch acceptance_link
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              acceptance_url:
                "https://seller.example/invitations/inv_789/accept?token=tok_xyz",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        )
        // 6. Accept seller invitation
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              token: "seller-portal-jwt",
              sellers: [{ id: "sell_456", name: "Abay Packaging PLC" }],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );
      vi.stubGlobal("fetch", fetchMock);

      const result = await registerSupplierCompany(baseInput);

      expect(mockCustomersCreate).not.toHaveBeenCalled();
      expect(result).toEqual({
        success: true,
        mode: "onboarded",
        sellerId: "sell_456",
        invitationId: "inv_789",
      });

      expect(mockCookieStore.set).toHaveBeenCalledWith(
        "hulum_seller_token",
        "seller-portal-jwt",
        expect.any(Object),
      );
      expect(mockCookieStore.set).toHaveBeenCalledWith(
        "hulum_seller_id",
        "sell_456",
        expect.any(Object),
      );

      const [acceptUrl, acceptInit] = fetchMock.mock.calls[5] as [
        string,
        RequestInit,
      ];
      expect(acceptUrl).toBe(
        "https://spree.example.test/api/v3/seller/auth/invitations/inv_789/accept?token=tok_xyz",
      );
      expect(JSON.parse(acceptInit.body as string)).toEqual({
        first_name: "Abebe",
        last_name: "Kebede",
        password: "password123",
        password_confirmation: "password123",
      });
    });

    it("returns invited_existing_account with invitation link details when an existing AdminUser password differs", async () => {
      vi.stubEnv("SPREE_ADMIN_EMAIL", "admin@hulum.et");
      vi.stubEnv("SPREE_ADMIN_PASSWORD", "admin-pass");

      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ token: "admin-jwt" }), { status: 200 }),
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ id: "sell_999" }), { status: 201 }),
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ id: "sell_999" }), { status: 200 }),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              data: [{ id: "inv_999", email: "buyer-and-supplier@abay.et" }],
            }),
            { status: 200 },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              acceptance_url:
                "https://seller.example/invitations/inv_999/accept?token=tok_exist",
            }),
            { status: 200 },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ error: { message: "Invalid password" } }),
            { status: 401 },
          ),
        );
      vi.stubGlobal("fetch", fetchMock);

      const result = await registerSupplierCompany(baseInput);

      expect(result).toEqual({
        success: true,
        mode: "invited_existing_account",
        sellerId: "sell_999",
        invitationId: "inv_999",
        invitationToken: "tok_exist",
      });
    });
  });

  describe("seller invitation lookup, acceptance, onboarding & logout", () => {
    it("looks up an invitation from Spree Seller API", async () => {
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            email: "team@abay.et",
            status: "pending",
            invitee_exists: false,
            seller: { id: "sell_1", name: "Abay Packaging" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
      vi.stubGlobal("fetch", fetchMock);

      const res = await lookupSellerInvitation("inv_1", "tok_1");
      expect(res).toEqual({
        success: true,
        invitation: {
          id: "inv_1",
          email: "team@abay.et",
          status: "pending",
          invitee_exists: false,
          seller: { id: "sell_1", name: "Abay Packaging" },
        },
      });
    });

    it("accepts a seller invitation and persists seller cookies", async () => {
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            token: "seller-tok-2",
            sellers: [{ id: "sell_2", name: "Nile Textile" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
      vi.stubGlobal("fetch", fetchMock);

      const res = await acceptSellerInvitation({
        invitationId: "inv_2",
        token: "tok_2",
        password: "secret123",
        passwordConfirmation: "secret123",
        firstName: "Sara",
        lastName: "Tadesse",
      });

      expect(res).toEqual({ success: true, sellerId: "sell_2" });
      expect(mockCookieStore.set).toHaveBeenCalledWith(
        "hulum_seller_token",
        "seller-tok-2",
        expect.any(Object),
      );
      expect(mockCookieStore.set).toHaveBeenCalledWith(
        "hulum_seller_id",
        "sell_2",
        expect.any(Object),
      );
    });

    it("submits onboarding profile for review using seller headers", async () => {
      mockCookieStore.get.mockImplementation((name: string) => {
        if (name === "hulum_seller_token") return { value: "seller-jwt" };
        if (name === "hulum_seller_id") return { value: "sell_5" };
        return undefined;
      });

      const fetchMock = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            status: "ready_for_review",
            progress: { done: 2, total: 2 },
            requirements: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
      vi.stubGlobal("fetch", fetchMock);

      const res = await submitSellerOnboardingForReview();
      expect(res.success).toBe(true);
      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toBe(
        "https://spree.example.test/api/v3/seller/onboarding/submit_for_review",
      );
      expect(
        (init.headers as Record<string, string>)["x-spree-seller-id"],
      ).toBe("sell_5");
    });

    it("calls /api/v3/seller/auth/logout and clears cookies on logout", async () => {
      mockCookieStore.get.mockImplementation((name: string) =>
        name === "hulum_seller_token" ? { value: "seller-jwt" } : undefined,
      );
      const fetchMock = vi
        .fn()
        .mockResolvedValue(new Response(null, { status: 204 }));
      vi.stubGlobal("fetch", fetchMock);

      await sellerLogout();

      expect(fetchMock).toHaveBeenCalledWith(
        "https://spree.example.test/api/v3/seller/auth/logout",
        expect.objectContaining({ method: "POST" }),
      );
      expect(mockCookieStore.delete).toHaveBeenCalledWith("hulum_seller_token");
      expect(mockCookieStore.delete).toHaveBeenCalledWith("hulum_seller_id");
    });
  });
});
