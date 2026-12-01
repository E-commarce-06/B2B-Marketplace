"use server";

import type {
  CategoryListParams,
  PaginatedResponse,
  Product,
  ProductListParams,
} from "@spree/sdk";
import { cacheLife, cacheTag } from "next/cache";
import { getAccessToken, getClient, getLocaleOptions } from "@/lib/spree";
import {
  type CachedFetchResult,
  rehydrateFetchError,
  serializeFetchError,
} from "@/lib/spree/errors";

async function cachedListCategories(
  params: CategoryListParams | undefined,
  options: { locale?: string; country?: string },
) {
  "use cache: remote";
  cacheLife("hours");
  cacheTag("categories");
  return getClient().categories.list(params, options);
}

export async function getCategories(
  params?: CategoryListParams,
  options?: { locale?: string; country?: string },
) {
  const localeOptions = options ?? (await getLocaleOptions());
  return cachedListCategories(params, localeOptions);
}

export async function cachedGetCategory(
  idOrPermalink: string,
  params: { expand?: string[] } | undefined,
  options: { locale?: string; country?: string },
) {
  "use cache: remote";
  cacheLife("tenMinutes");
  cacheTag("category");
  return getClient().categories.get(idOrPermalink, params, options);
}

export async function getCategory(
  idOrPermalink: string,
  params?: { expand?: string[] },
  localeOptions?: { locale?: string; country?: string },
) {
  const options = localeOptions ?? (await getLocaleOptions());
  return cachedGetCategory(idOrPermalink, params, options);
}

async function cachedListCategoryProductsResult(
  categoryId: string,
  params: ProductListParams | undefined,
  options: { locale?: string; country?: string },
  userToken?: string,
): Promise<CachedFetchResult<PaginatedResponse<Product>>> {
  "use cache: remote";
  cacheTag("products", `category-products:${categoryId}`);
  try {
    const data = await getClient().products.list(
      { ...params, in_category: categoryId },
      {
        ...options,
        ...(userToken ? { token: userToken } : undefined),
      },
    );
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

export async function getCategoryProducts(
  categoryId: string,
  params?: ProductListParams,
) {
  const options = await getLocaleOptions();
  const userToken = await getAccessToken();
  const result = await cachedListCategoryProductsResult(
    categoryId,
    params,
    options,
    userToken,
  );
  if (!result.ok) {
    throw rehydrateFetchError(result.error);
  }
  return result.data;
}

export async function getCategoryProductsForLocale(
  categoryId: string,
  options: { locale?: string; country?: string },
  params?: ProductListParams,
) {
  const userToken = await getAccessToken();
  const result = await cachedListCategoryProductsResult(
    categoryId,
    params,
    options,
    userToken,
  );
  if (!result.ok) {
    throw rehydrateFetchError(result.error);
  }
  return result.data;
}
