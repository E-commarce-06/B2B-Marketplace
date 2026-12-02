"use server";

import { cookies } from "next/headers";
import { normalizeSpreeApiUrl } from "@/lib/spree";
import { adminFetch, getAdminConfigStatus } from "@/lib/spree/admin";

const SELLER_TOKEN_COOKIE = "hulum_seller_token";
const SELLER_ID_COOKIE = "hulum_seller_id";

const COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

export interface SellerPortalOrg {
  id: string;
  name: string;
  slug?: string;
  status?: string;
}

export interface SellerOnboardingRequirement {
  id: string;
  kind?: string;
  title?: string;
  name?: string;
  required?: boolean;
  status: string;
  message?: string | null;
}

export interface SellerOnboardingStatus {
  status: string;
  progress: { done: number; total: number };
  requirements: SellerOnboardingRequirement[];
}

export interface SellerPortalUser {
  id: string;
  email: string;
  first_name?: string | null;
  last_name?: string | null;
}

export interface SellerStockLocation {
  id: string;
  name: string;
  default?: boolean;
}

export interface SellerPortalProduct {
  id: string;
  name: string;
  slug: string;
  status?: string;
  purchasable: boolean;
  price?: { amount?: string | null; currency?: string | null } | null;
  metadata?: Record<string, unknown> | null;
  default_variant?: {
    id: string;
    sku?: string | null;
    minimum_order_quantity?: number | null;
    order_multiple?: number | null;
    purchase_unit?: string | null;
    units_per_carton?: number | null;
  } | null;
}

export interface SellerInvitationLookup {
  id: string;
  email: string;
  status: string;
  expires_at?: string | null;
  inviter_email?: string;
  invitee_exists?: boolean;
  seller: {
    id: string;
    name: string;
  };
}

export type SellerSessionResult =
  | {
      authenticated: false;
    }
  | {
      authenticated: true;
      user: SellerPortalUser;
      sellers: SellerPortalOrg[];
      activeSellerId: string;
      stockLocations: SellerStockLocation[];
      products: SellerPortalProduct[];
      onboarding: SellerOnboardingStatus | null;
    };

function apiBaseUrl(): string {
  return (
    normalizeSpreeApiUrl(process.env.SPREE_API_URL ?? "") || "https://localhost"
  );
}

async function persistSellerCookies(
  token: string,
  sellerId?: string,
): Promise<void> {
  const store = await cookies();
  const isSecure = process.env.NODE_ENV === "production";
  store.set(SELLER_TOKEN_COOKIE, token, {
    httpOnly: true,
    secure: isSecure,
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });
  if (sellerId) {
    store.set(SELLER_ID_COOKIE, sellerId, {
      httpOnly: true,
      secure: isSecure,
      sameSite: "lax",
      path: "/",
      maxAge: COOKIE_MAX_AGE,
    });
  }
}

function extractTokenFromAcceptanceUrl(acceptanceUrl?: string): string | null {
  if (!acceptanceUrl) return null;
  try {
    const parsed = new URL(acceptanceUrl, "https://localhost");
    return parsed.searchParams.get("token")?.trim() || null;
  } catch {
    return null;
  }
}

const GENERIC_SUPPLIER_SERVICE_ERROR =
  "Unable to reach the supplier service right now. Please try again in a moment.";

const GENERIC_REGISTRATION_ERROR =
  "We could not complete your supplier registration right now. Please try again later or contact our support team.";

const INTERNAL_ERROR_PATTERN =
  /spree|SPREE_|api\/v3|x-spree|econnrefused|enotfound|fetch failed|127\.0\.0\.1|localhost|not configured|access token was not|you do not have access to this store/i;

function sanitizeStorefrontError(
  raw: string | undefined,
  fallback: string,
): string {
  const trimmed = raw?.trim();
  if (!trimmed) return fallback;
  if (INTERNAL_ERROR_PATTERN.test(trimmed)) return fallback;
  return trimmed;
}

async function sellerFetch<T>(
  path: string,
  options: {
    method?: string;
    token?: string;
    sellerId?: string;
    body?: unknown;
  },
): Promise<
  { ok: true; data: T } | { ok: false; status: number; error: string }
> {
  try {
    const headers: Record<string, string> = {
      Accept: "application/json",
    };
    if (options.token) {
      headers.Authorization = `Bearer ${options.token}`;
    }
    if (options.sellerId) {
      headers["x-spree-seller-id"] = options.sellerId;
    }
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    const res = await fetch(`${apiBaseUrl()}/api/v3/seller${path}`, {
      method: options.method ?? "GET",
      headers,
      body:
        options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
    });

    if (!res.ok) {
      let rawMessage: string | undefined;
      try {
        const payload = (await res.json()) as {
          error?: { message?: string };
          message?: string;
        };
        rawMessage = payload.error?.message || payload.message;
      } catch {
        // Keep fallback
      }
      if (res.status >= 500) {
        console.error("[HULUM seller-portal] Upstream supplier error:", {
          path,
          status: res.status,
          error: rawMessage,
        });
        return {
          ok: false,
          status: res.status,
          error: GENERIC_SUPPLIER_SERVICE_ERROR,
        };
      }
      return {
        ok: false,
        status: res.status,
        error: sanitizeStorefrontError(
          rawMessage,
          "We could not complete your request right now. Please try again.",
        ),
      };
    }

    if (res.status === 204) {
      return { ok: true, data: {} as T };
    }
    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch (error) {
    console.error("[HULUM seller-portal] Supplier request failed:", error);
    return {
      ok: false,
      status: 503,
      error: GENERIC_SUPPLIER_SERVICE_ERROR,
    };
  }
}

export async function getSellerSession(): Promise<SellerSessionResult> {
  const store = await cookies();
  const token = store.get(SELLER_TOKEN_COOKIE)?.value;
  if (!token) {
    return { authenticated: false };
  }

  const meResult = await sellerFetch<{
    user?: SellerPortalUser;
    id?: string;
    email?: string;
    first_name?: string | null;
    last_name?: string | null;
    sellers?: SellerPortalOrg[];
  }>("/me", { token });

  if (!meResult.ok) {
    return { authenticated: false };
  }

  const sellers = meResult.data.sellers ?? [];
  const storedSellerId = store.get(SELLER_ID_COOKIE)?.value;
  const activeSellerId =
    sellers.find((s) => s.id === storedSellerId)?.id ?? sellers[0]?.id ?? "";

  const user: SellerPortalUser = meResult.data.user ?? {
    id: meResult.data.id ?? "seller-user",
    email: meResult.data.email ?? "",
    first_name: meResult.data.first_name,
    last_name: meResult.data.last_name,
  };

  if (!activeSellerId) {
    return {
      authenticated: true,
      user,
      sellers,
      activeSellerId: "",
      stockLocations: [],
      products: [],
      onboarding: null,
    };
  }

  const [productsRes, locationsRes, onboardingRes] = await Promise.all([
    sellerFetch<{ data?: SellerPortalProduct[] }>(
      "/products?expand=default_variant,variants&limit=50",
      { token, sellerId: activeSellerId },
    ),
    sellerFetch<{ data?: SellerStockLocation[] }>("/stock_locations?limit=20", {
      token,
      sellerId: activeSellerId,
    }),
    sellerFetch<SellerOnboardingStatus>("/onboarding", {
      token,
      sellerId: activeSellerId,
    }),
  ]);

  return {
    authenticated: true,
    user,
    sellers,
    activeSellerId,
    stockLocations: locationsRes.ok ? (locationsRes.data.data ?? []) : [],
    products: productsRes.ok ? (productsRes.data.data ?? []) : [],
    onboarding: onboardingRes.ok ? onboardingRes.data : null,
  };
}

export async function sellerLogin(
  email: string,
  password: string,
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const res = await fetch(`${apiBaseUrl()}/api/v3/seller/auth/login`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ provider: "email", email, password }),
      cache: "no-store",
    });

    if (!res.ok) {
      let rawMessage: string | undefined;
      try {
        const payload = (await res.json()) as {
          error?: { message?: string };
          message?: string;
        };
        rawMessage = payload.error?.message || payload.message;
      } catch {
        // Keep fallback
      }
      if (res.status >= 500) {
        console.error("[HULUM seller-portal] Supplier sign-in failed:", {
          status: res.status,
          error: rawMessage,
        });
        return { success: false, error: GENERIC_SUPPLIER_SERVICE_ERROR };
      }
      return {
        success: false,
        error: sanitizeStorefrontError(
          rawMessage,
          "Invalid supplier email or password.",
        ),
      };
    }

    const payload = (await res.json()) as {
      token?: string;
      sellers?: SellerPortalOrg[];
    };
    if (!payload.token) {
      return {
        success: false,
        error: "Unable to sign in right now. Please try again.",
      };
    }

    let firstSellerId = payload.sellers?.[0]?.id;
    if (!firstSellerId) {
      const meRes = await sellerFetch<{ sellers?: SellerPortalOrg[] }>("/me", {
        token: payload.token,
      });
      if (meRes.ok) {
        firstSellerId = meRes.data.sellers?.[0]?.id;
      }
    }

    await persistSellerCookies(payload.token, firstSellerId);
    return { success: true };
  } catch (error) {
    console.error(
      "[HULUM seller-portal] Supplier sign-in request failed:",
      error,
    );
    return {
      success: false,
      error: GENERIC_SUPPLIER_SERVICE_ERROR,
    };
  }
}

export async function sellerLogout(): Promise<void> {
  const store = await cookies();
  const token = store.get(SELLER_TOKEN_COOKIE)?.value;
  if (token) {
    await sellerFetch("/auth/logout", { method: "POST", token }).catch(
      () => undefined,
    );
  }
  store.delete(SELLER_TOKEN_COOKIE);
  store.delete(SELLER_ID_COOKIE);
}

export async function selectSellerOrg(sellerId: string): Promise<void> {
  const store = await cookies();
  store.set(SELLER_ID_COOKIE, sellerId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });
}

export async function submitSellerOnboardingForReview(): Promise<
  | { success: true; onboarding: SellerOnboardingStatus }
  | { success: false; error: string }
> {
  const store = await cookies();
  const token = store.get(SELLER_TOKEN_COOKIE)?.value;
  const sellerId = store.get(SELLER_ID_COOKIE)?.value;

  if (!token || !sellerId) {
    return {
      success: false,
      error: "Please sign in to your supplier account first.",
    };
  }

  const res = await sellerFetch<SellerOnboardingStatus>(
    "/onboarding/submit_for_review",
    {
      method: "POST",
      token,
      sellerId,
    },
  );

  if (!res.ok) {
    return { success: false, error: res.error };
  }
  return { success: true, onboarding: res.data };
}

export async function lookupSellerInvitation(
  invitationId: string,
  token: string,
): Promise<
  | { success: true; invitation: SellerInvitationLookup }
  | { success: false; error: string }
> {
  const id = invitationId.trim();
  const inviteToken = token.trim();
  if (!id || !inviteToken) {
    return {
      success: false,
      error: "This invitation link is incomplete or invalid.",
    };
  }

  const res = await sellerFetch<SellerInvitationLookup>(
    `/auth/invitations/${encodeURIComponent(id)}/lookup?token=${encodeURIComponent(inviteToken)}`,
    {},
  );

  if (!res.ok) {
    return { success: false, error: res.error };
  }

  return { success: true, invitation: { ...res.data, id } };
}

export async function acceptSellerInvitation(input: {
  invitationId: string;
  token: string;
  password: string;
  passwordConfirmation?: string;
  firstName?: string;
  lastName?: string;
}): Promise<
  { success: true; sellerId?: string } | { success: false; error: string }
> {
  const id = input.invitationId.trim();
  const inviteToken = input.token.trim();
  if (!id || !inviteToken) {
    return {
      success: false,
      error: "This invitation link is incomplete or invalid.",
    };
  }

  const body: Record<string, string> = {
    password: input.password,
    ...(input.passwordConfirmation !== undefined && {
      password_confirmation: input.passwordConfirmation,
    }),
    ...(input.firstName?.trim() && { first_name: input.firstName.trim() }),
    ...(input.lastName?.trim() && { last_name: input.lastName.trim() }),
  };

  const res = await sellerFetch<{
    token?: string;
    sellers?: SellerPortalOrg[];
  }>(
    `/auth/invitations/${encodeURIComponent(id)}/accept?token=${encodeURIComponent(inviteToken)}`,
    {
      method: "POST",
      body,
    },
  );

  if (!res.ok) {
    return { success: false, error: res.error };
  }

  if (!res.data.token) {
    return {
      success: false,
      error:
        "Your invitation was accepted, but we could not start your session. Please sign in on the Supplier Portal.",
    };
  }

  const sellerId = res.data.sellers?.[0]?.id;
  await persistSellerCookies(res.data.token, sellerId);
  return { success: true, sellerId };
}

export interface CreateSellerProductInput {
  name: string;
  sku: string;
  description?: string;
  price: string;
  currency: string;
  minimumOrderQuantity: number;
  orderMultiple: number;
  purchaseUnit: "unit" | "carton";
  unitsPerCarton?: number | null;
  customUnitLabel?: string;
  stockLocationId?: string;
  stockCount?: number;
  submitForReview?: boolean;
}

export async function createSellerProduct(
  input: CreateSellerProductInput,
): Promise<
  | { success: true; product: SellerPortalProduct; submitted: boolean }
  | { success: false; error: string }
> {
  const store = await cookies();
  const token = store.get(SELLER_TOKEN_COOKIE)?.value;
  const sellerId = store.get(SELLER_ID_COOKIE)?.value;

  if (!token || !sellerId) {
    return {
      success: false,
      error: "Please sign in to your supplier account first.",
    };
  }

  const normalizedPrice = Number.parseFloat(input.price);
  if (!Number.isFinite(normalizedPrice) || normalizedPrice <= 0) {
    return { success: false, error: "Please enter a valid positive price." };
  }

  const moq = Math.max(1, Math.floor(input.minimumOrderQuantity || 1));
  const step = Math.max(1, Math.floor(input.orderMultiple || 1));
  const unitsPerCarton =
    input.purchaseUnit === "carton"
      ? Math.max(1, Math.floor(input.unitsPerCarton || 1))
      : input.unitsPerCarton && input.unitsPerCarton > 0
        ? Math.floor(input.unitsPerCarton)
        : null;

  const cleanUnitLabel = input.customUnitLabel?.trim();

  const body = {
    name: input.name.trim(),
    description: input.description?.trim() || undefined,
    metadata: cleanUnitLabel
      ? { hulum_selling_unit: cleanUnitLabel }
      : undefined,
    variants: [
      {
        sku: input.sku.trim(),
        minimum_order_quantity: moq,
        order_multiple: step,
        purchase_unit: input.purchaseUnit,
        units_per_carton: unitsPerCarton,
        prices: [
          {
            currency: input.currency,
            amount: normalizedPrice.toFixed(2),
          },
        ],
        ...(input.stockLocationId && input.stockCount != null
          ? {
              track_inventory: true,
              stock_levels: [
                {
                  stock_location_id: input.stockLocationId,
                  count_on_hand: Math.max(0, Math.floor(input.stockCount)),
                },
              ],
            }
          : {}),
      },
    ],
  };

  const created = await sellerFetch<SellerPortalProduct>("/products", {
    method: "POST",
    token,
    sellerId,
    body,
  });

  if (!created.ok) {
    return { success: false, error: created.error };
  }

  let submitted = false;
  if (input.submitForReview && created.data.id) {
    const submitRes = await sellerFetch<SellerPortalProduct>(
      `/products/${created.data.id}/submit`,
      { method: "PATCH", token, sellerId },
    );
    submitted = submitRes.ok;
  }

  return { success: true, product: created.data, submitted };
}

export async function submitSellerProduct(
  productId: string,
): Promise<{ success: true } | { success: false; error: string }> {
  const store = await cookies();
  const token = store.get(SELLER_TOKEN_COOKIE)?.value;
  const sellerId = store.get(SELLER_ID_COOKIE)?.value;
  if (!token || !sellerId) {
    return { success: false, error: "Not authenticated as a supplier." };
  }
  const res = await sellerFetch(`/products/${productId}/submit`, {
    method: "PATCH",
    token,
    sellerId,
  });
  return res.ok ? { success: true } : { success: false, error: res.error };
}

export interface SupplierApplicationInput {
  companyName: string;
  contactFirstName: string;
  contactLastName: string;
  email: string;
  phone: string;
  tinNumber?: string;
  businessCategory: string;
  typicalBatchSize?: string;
  password: string;
  passwordConfirmation: string;
}

export type SupplierOnboardingMode =
  | "onboarded"
  | "invited"
  | "invited_existing_account"
  | "pending_admin_invite";

/**
 * Registers a supplier business in Spree 6 WITHOUT creating a storefront
 * Customer record (so existing buyers can also apply using the same email).
 *
 * Flow against Spree 6's invite-led Seller model:
 * 1. Create `Spree::Seller` via `POST /api/v3/admin/sellers`.
 * 2. When user-authenticated Admin credentials are available
 *    (`SPREE_ADMIN_EMAIL`+`SPREE_ADMIN_PASSWORD` or Bearer OAuth/JWT token),
 *    send a seller invitation via `POST /api/v3/admin/sellers/:id/invite`.
 * 3. Resolve the pending invitation's acceptance link and auto-accept via
 *    `POST /api/v3/seller/auth/invitations/:id/accept` using the applicant's
 *    password so they get an immediate `/seller-portal` session (`onboarded`).
 */
export async function registerSupplierCompany(
  input: SupplierApplicationInput,
): Promise<
  | {
      success: true;
      mode: SupplierOnboardingMode;
      sellerId: string;
      invitationId?: string;
      invitationToken?: string;
    }
  | { success: false; error: string }
> {
  if (input.password !== input.passwordConfirmation) {
    return { success: false, error: "Passwords do not match." };
  }
  if (input.password.length < 6) {
    return {
      success: false,
      error: "Password must be at least 6 characters.",
    };
  }

  const adminConfig = getAdminConfigStatus();
  if (!adminConfig.adminProvisioningConfigured) {
    console.error(
      "[HULUM supplier-onboarding] Admin provisioning credentials are not configured on this server.",
    );
    return {
      success: false,
      error:
        "Online supplier registration is temporarily unavailable. Please try again later or contact our support team.",
    };
  }

  const email = input.email.trim();
  const companyName = input.companyName.trim();
  const phone = input.phone.trim();
  const tinNumber = input.tinNumber?.trim() || "";
  const category = input.businessCategory.trim();
  const typicalBatch = input.typicalBatchSize?.trim() || "";
  const firstName = input.contactFirstName.trim();
  const lastName = input.contactLastName.trim();

  const aboutParts = [
    category && `Category: ${category}`,
    tinNumber && `TIN: ${tinNumber}`,
    typicalBatch && `Typical MOQ: ${typicalBatch}`,
    phone && `Phone: ${phone}`,
  ].filter(Boolean);

  const createRes = await adminFetch<{ id?: string; status?: string }>(
    "/sellers",
    {
      method: "POST",
      authMode: "any",
      body: {
        name: companyName,
        contact_email: email,
        billing_email: email,
        ...(tinNumber ? { registration_number: tinNumber } : {}),
        ...(aboutParts.length > 0 ? { about: aboutParts.join(" · ") } : {}),
        metadata: {
          source: "storefront_supplier_onboarding",
          business_category: category,
          ...(tinNumber ? { tin_number: tinNumber } : {}),
          ...(typicalBatch ? { typical_batch_size: typicalBatch } : {}),
          contact_first_name: firstName,
          contact_last_name: lastName,
          contact_phone: phone,
        },
      },
    },
  );

  if (!createRes.ok || !createRes.data.id) {
    console.error(
      "[HULUM supplier-onboarding] Supplier registration failed:",
      createRes.ok
        ? { error: "Missing seller ID" }
        : {
            status: createRes.status,
            code: createRes.code,
            error: createRes.error,
          },
    );
    return {
      success: false,
      error:
        !createRes.ok && createRes.status === 422
          ? sanitizeStorefrontError(createRes.error, GENERIC_REGISTRATION_ERROR)
          : GENERIC_REGISTRATION_ERROR,
    };
  }

  const sellerId = createRes.data.id;

  if (!adminConfig.adminInviteConfigured) {
    return {
      success: true,
      mode: "pending_admin_invite",
      sellerId,
    };
  }

  const inviteRes = await adminFetch(`/sellers/${sellerId}/invite`, {
    method: "POST",
    authMode: "user",
    body: { email },
  });

  if (!inviteRes.ok) {
    console.warn("[HULUM supplier-onboarding] Seller created, invite failed:", {
      sellerId,
      status: inviteRes.status,
      error: inviteRes.error,
    });
    return {
      success: true,
      mode: "pending_admin_invite",
      sellerId,
    };
  }

  const invitationsRes = await adminFetch<{
    data?: Array<{ id: string; email?: string; status?: string }>;
  }>(`/sellers/${sellerId}/invitations`, {
    method: "GET",
    authMode: "user",
  });

  const matchingInvitation = invitationsRes.ok
    ? (invitationsRes.data.data?.find(
        (inv) => inv.email?.toLowerCase() === email.toLowerCase(),
      ) ?? invitationsRes.data.data?.[0])
    : undefined;

  if (!matchingInvitation?.id) {
    return { success: true, mode: "invited", sellerId };
  }

  const linkRes = await adminFetch<{ acceptance_url?: string }>(
    `/sellers/${sellerId}/invitations/${matchingInvitation.id}/acceptance_link`,
    {
      method: "GET",
      authMode: "user",
    },
  );

  const inviteToken = linkRes.ok
    ? extractTokenFromAcceptanceUrl(linkRes.data.acceptance_url)
    : null;

  if (!inviteToken) {
    return {
      success: true,
      mode: "invited",
      sellerId,
      invitationId: matchingInvitation.id,
    };
  }

  const acceptRes = await sellerFetch<{
    token?: string;
    sellers?: SellerPortalOrg[];
  }>(
    `/auth/invitations/${encodeURIComponent(matchingInvitation.id)}/accept?token=${encodeURIComponent(inviteToken)}`,
    {
      method: "POST",
      body: {
        first_name: firstName,
        last_name: lastName,
        password: input.password,
        password_confirmation: input.passwordConfirmation,
      },
    },
  );

  if (acceptRes.ok && acceptRes.data.token) {
    await persistSellerCookies(acceptRes.data.token, sellerId);
    return {
      success: true,
      mode: "onboarded",
      sellerId,
      invitationId: matchingInvitation.id,
    };
  }

  if (!acceptRes.ok && acceptRes.status === 401) {
    // Email already holds a Spree Admin/Seller account with another password.
    return {
      success: true,
      mode: "invited_existing_account",
      sellerId,
      invitationId: matchingInvitation.id,
      invitationToken: inviteToken,
    };
  }

  return {
    success: true,
    mode: "invited",
    sellerId,
    invitationId: matchingInvitation.id,
    invitationToken: inviteToken,
  };
}
