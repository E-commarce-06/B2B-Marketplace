"use server";

import type { PaginatedResponse, Product, ProductListParams } from "@spree/sdk";
import { cacheLife, cacheTag } from "next/cache";
import {
  cacheTagSuffix,
  DEFAULT_SURFACE,
  getAccessToken,
  getClientForSurface,
  getLocaleOptions,
  type Surface,
} from "@/lib/spree";
import {
  type CachedFetchResult,
  rehydrateFetchError,
  serializeFetchError,
} from "@/lib/spree/errors";

/**
 * Cached product list fetch. Cache key is derived from all function
 * arguments by Next.js "use cache":
 *
 * - locale/country: determines language and market-specific pricing
 * - surface: DTC vs wholesale — different catalog + channel pricing. Baked
 *   into both the cache tag and the arguments so the two never share entries.
 * - userToken: per-user cache segmentation (separate arg, NOT passed to
 *   SDK). Authenticated users may see different prices (B2B, loyalty).
 *   Each user's JWT is unique so the cache is segmented per user.
 *   Guest users pass undefined. On the wholesale surface the token is
 *   always present — the channel 401s guests.
 */
async function cachedListProductsResult(
  params: ProductListParams | undefined,
  options: { locale?: string; country?: string },
  surface: Surface,
  userToken?: string,
): Promise<CachedFetchResult<PaginatedResponse<Product>>> {
  "use cache: remote";
  cacheTag(`products${cacheTagSuffix(surface)}`);
  try {
    const data = await getClientForSurface(surface).products.list(params, {
      ...options,
      // Forward JWT when present so gated B2B channels and company catalog
      // pricing / MOQs resolve for authenticated buyers on every surface.
      ...(userToken ? { token: userToken } : undefined),
    });
    if (data.data.length > 0) {
      cacheLife("tenMinutes");
    } else {
      cacheLife("seconds");
    }
    return { ok: true, data };
  } catch (error) {
    cacheLife("seconds");
    return { ok: false, error: serializeFetchError(error) };
  }
}

export async function cachedListProducts(
  params: ProductListParams | undefined,
  options: { locale?: string; country?: string },
  surface: Surface,
  userToken?: string,
): Promise<PaginatedResponse<Product>> {
  const result = await cachedListProductsResult(
    params,
    options,
    surface,
    userToken,
  );
  if (!result.ok) {
    throw rehydrateFetchError(result.error);
  }
  return result.data;
}

export async function getProducts(
  params?: ProductListParams,
  surface: Surface = DEFAULT_SURFACE,
) {
  const options = await getLocaleOptions();
  const userToken = await getAccessToken();
  return cachedListProducts(params, options, surface, userToken);
}

export async function getProductsForLocale(
  options: { locale?: string; country?: string },
  params?: ProductListParams,
  surface: Surface = DEFAULT_SURFACE,
) {
  const userToken = await getAccessToken();
  return cachedListProducts(params, options, surface, userToken);
}

async function cachedGetProductResult(
  slugOrId: string,
  expand: string[],
  options: { locale?: string; country?: string },
  surface: Surface,
  userToken?: string,
): Promise<CachedFetchResult<Product>> {
  "use cache: remote";
  cacheTag(
    `products${cacheTagSuffix(surface)}`,
    `product:${slugOrId}${cacheTagSuffix(surface)}`,
  );
  try {
    const data = await getClientForSurface(surface).products.get(
      slugOrId,
      { expand },
      {
        ...options,
        ...(userToken ? { token: userToken } : undefined),
      },
    );
    cacheLife("tenMinutes");
    return { ok: true, data };
  } catch (error) {
    cacheLife("seconds");
    return { ok: false, error: serializeFetchError(error) };
  }
}

/**
 * Persistent cached product detail fetch. Cache key is derived from:
 *
 * - slugOrId, expand: identify the product and response shape
 * - locale/country: determines language and market-specific pricing
 * - surface: DTC vs wholesale — see cachedListProducts
 * - userToken: per-user cache segmentation (separate arg, NOT passed to
 *   SDK). Authenticated users may see different prices (B2B, loyalty).
 *   Guest users pass undefined, so all guests share one entry.
 */
export async function cachedGetProduct(
  slugOrId: string,
  expand: string[],
  options: { locale?: string; country?: string },
  surface: Surface,
  userToken?: string,
): Promise<Product> {
  const result = await cachedGetProductResult(
    slugOrId,
    expand,
    options,
    surface,
    userToken,
  );
  if (!result.ok) {
    throw rehydrateFetchError(result.error);
  }
  return result.data;
}

export async function getProduct(
  slugOrId: string,
  params?: { expand?: string[] },
  surface: Surface = DEFAULT_SURFACE,
  localeOptions?: { locale?: string; country?: string },
) {
  const options = localeOptions ?? (await getLocaleOptions());
  const userToken = await getAccessToken();
  return cachedGetProduct(
    slugOrId,
    params?.expand ?? [],
    options,
    surface,
    userToken,
  );
}

async function cachedGetProductFilters(
  params: Record<string, unknown> | undefined,
  options: { locale?: string; country?: string },
  surface: Surface,
  userToken?: string,
) {
  "use cache: remote";
  cacheLife("tenMinutes");
  cacheTag(`product-filters${cacheTagSuffix(surface)}`);
  return getClientForSurface(surface).products.filters(params, {
    ...options,
    ...(userToken ? { token: userToken } : undefined),
  });
}

export async function getProductFilters(
  params?: Record<string, unknown>,
  surface: Surface = DEFAULT_SURFACE,
) {
  const options = await getLocaleOptions();
  const userToken = await getAccessToken();
  return cachedGetProductFilters(params, options, surface, userToken);
}

export async function getProductFiltersForLocale(
  options: { locale?: string; country?: string },
  params?: Record<string, unknown>,
  surface: Surface = DEFAULT_SURFACE,
) {
  const userToken = await getAccessToken();
  return cachedGetProductFilters(params, options, surface, userToken);
}
