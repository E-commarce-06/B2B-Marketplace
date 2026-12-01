"use server";

import { cookies } from "next/headers";
import { getClient, normalizeSpreeApiUrl } from "@/lib/spree";

const SELLER_TOKEN_COOKIE = "hulum_seller_token";
const SELLER_ID_COOKIE = "hulum_seller_id";

const COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

export interface SellerPortalOrg {
  id: string;
  name: string;
  slug?: string;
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
    };

function apiBaseUrl(): string {
  return (
    normalizeSpreeApiUrl(process.env.SPREE_API_URL ?? "") || "https://localhost"
  );
}

async function sellerFetch<T>(
  path: string,
  options: {
    method?: string;
    token: string;
    sellerId?: string;
    body?: unknown;
  },
): Promise<
  { ok: true; data: T } | { ok: false; status: number; error: string }
> {
  try {
    const headers: Record<string, string> = {
      Accept: "application/json",
      Authorization: `Bearer ${options.token}`,
    };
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
      let message = `Request failed (${res.status})`;
      try {
        const payload = (await res.json()) as {
          error?: { message?: string };
          message?: string;
        };
        message = payload.error?.message || payload.message || message;
      } catch {
        // Keep status message
      }
      return { ok: false, status: res.status, error: message };
    }

    if (res.status === 204) {
      return { ok: true, data: {} as T };
    }
    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? error.message
          : "Unable to connect to Spree Seller API",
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
    };
  }

  const [productsRes, locationsRes] = await Promise.all([
    sellerFetch<{ data?: SellerPortalProduct[] }>(
      "/products?expand=default_variant,variants&limit=50",
      { token, sellerId: activeSellerId },
    ),
    sellerFetch<{ data?: SellerStockLocation[] }>("/stock_locations?limit=20", {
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
      let message = "Invalid seller email or password";
      try {
        const payload = (await res.json()) as {
          error?: { message?: string };
          message?: string;
        };
        message = payload.error?.message || payload.message || message;
      } catch {
        // Keep fallback
      }
      return { success: false, error: message };
    }

    const payload = (await res.json()) as { token?: string };
    if (!payload.token) {
      return { success: false, error: "Seller authentication failed" };
    }

    const store = await cookies();
    const isSecure = process.env.NODE_ENV === "production";
    store.set(SELLER_TOKEN_COOKIE, payload.token, {
      httpOnly: true,
      secure: isSecure,
      sameSite: "lax",
      path: "/",
      maxAge: COOKIE_MAX_AGE,
    });

    const meRes = await sellerFetch<{ sellers?: SellerPortalOrg[] }>("/me", {
      token: payload.token,
    });
    if (meRes.ok && meRes.data.sellers?.[0]?.id) {
      store.set(SELLER_ID_COOKIE, meRes.data.sellers[0].id, {
        httpOnly: true,
        secure: isSecure,
        sameSite: "lax",
        path: "/",
        maxAge: COOKIE_MAX_AGE,
      });
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unable to connect to Spree Seller API",
    };
  }
}

export async function sellerLogout(): Promise<void> {
  const store = await cookies();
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

/**
 * Registers a supplier applicant's Spree user account and provisions/records
 * the supplier business onboarding request.
 * If `SPREE_ADMIN_TOKEN` is configured, automatically creates & invites the
 * Spree Seller record via `/api/v3/admin/sellers`.
 */
export async function registerSupplierCompany(
  input: SupplierApplicationInput,
): Promise<
  | { success: true; mode: "provisioned" | "application_received" }
  | { success: false; error: string }
> {
  try {
    await getClient().customers.create({
      email: input.email.trim(),
      password: input.password,
      password_confirmation: input.passwordConfirmation,
      first_name: input.contactFirstName.trim(),
      last_name: input.contactLastName.trim(),
    });
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unable to create supplier account. Please verify your details.",
    };
  }

  const adminToken = process.env.SPREE_ADMIN_TOKEN?.trim();
  if (adminToken) {
    try {
      const res = await fetch(`${apiBaseUrl()}/api/v3/admin/sellers`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          name: input.companyName.trim(),
          email: input.email.trim(),
          phone: input.phone.trim(),
          about: [
            input.businessCategory && `Category: ${input.businessCategory}`,
            input.tinNumber && `TIN: ${input.tinNumber}`,
            input.typicalBatchSize && `Typical MOQ: ${input.typicalBatchSize}`,
          ]
            .filter(Boolean)
            .join(" · "),
        }),
        cache: "no-store",
      });

      if (res.ok) {
        const seller = (await res.json()) as { id?: string };
        if (seller.id) {
          await fetch(
            `${apiBaseUrl()}/api/v3/admin/sellers/${seller.id}/invite`,
            {
              method: "POST",
              headers: {
                Accept: "application/json",
                "Content-Type": "application/json",
                Authorization: `Bearer ${adminToken}`,
              },
              body: JSON.stringify({ email: input.email.trim() }),
              cache: "no-store",
            },
          );
          return { success: true, mode: "provisioned" };
        }
      }
    } catch {
      // Fall back cleanly to application intake log below
    }
  }

  console.info("[HULUM supplier-application]", {
    companyName: input.companyName,
    email: input.email,
    phone: input.phone,
    tinNumber: input.tinNumber,
    businessCategory: input.businessCategory,
    typicalBatchSize: input.typicalBatchSize,
  });

  return { success: true, mode: "application_received" };
}
