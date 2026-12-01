import type {
  PaginatedResponse,
  Product,
  ProductFiltersResponse,
  ProductListParams,
} from "@spree/sdk";
import { Search } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { type ReactElement, Suspense } from "react";
import { B2BCatalogGate } from "@/components/b2b/B2BCatalogGate";
import { B2BSignInWall } from "@/components/b2b/B2BSignInWall";
import { CatalogUnavailableState } from "@/components/products/CatalogUnavailableState";
import { InfiniteProductList } from "@/components/products/InfiniteProductList";
import { ListingAnalytics } from "@/components/products/ListingAnalytics";
import { ListingFilterBar } from "@/components/products/ListingFilterBar";
import { ProductListingSkeleton } from "@/components/products/ProductListingSkeleton";
import {
  MARKETPLACE_PRODUCT_CARD_EXPAND,
  PRODUCT_CARD_EXPAND,
  PRODUCT_CARD_FIELDS,
} from "@/lib/data/cached";
import { isMarketplaceEnabled, isStorefrontAuthGateError } from "@/lib/spree";
import { getActiveFilterCount } from "@/lib/utils/filters";
import {
  type ListingSearchParams,
  listingKey,
} from "@/lib/utils/listing-search-params";
import {
  buildProductQueryParams,
  wrapInRansackParams,
} from "@/lib/utils/product-query";

const PAGE_SIZE = 12;

interface ProductListingProps {
  state: ListingSearchParams;
  basePath: string;
  currency?: string;
  locale: Locale;
  listId: string;
  listName: string;
  categoryId?: string;
  /** Extra params always merged into the products list fetch (e.g. in_category). */
  baseParams?: ProductListParams;
  /**
   * Server action fetching a page of products. Must be a server action
   * reference (not an inline closure) so it can be passed to the client
   * InfiniteProductList island for subsequent load-more calls.
   */
  fetchProducts: (
    params: ProductListParams,
  ) => Promise<PaginatedResponse<Product>>;
  /** Fetcher for the facet data (filters + sort options). Server-only. */
  fetchFilters: (
    params: Record<string, unknown>,
  ) => Promise<ProductFiltersResponse>;
  /** Shown when the fetch returns zero results. */
  emptyMessage?: string;
}

export function ProductListing(props: ProductListingProps): ReactElement {
  return (
    <Suspense fallback={<ProductListingSkeleton />}>
      <ProductListingInner {...props} />
    </Suspense>
  );
}

async function ProductListingInner({
  state,
  basePath,
  currency,
  locale,
  listId,
  listName,
  categoryId,
  baseParams,
  fetchProducts,
  fetchFilters,
  emptyMessage,
}: ProductListingProps): Promise<ReactElement> {
  const t = await getTranslations({ locale, namespace: "products" });
  const marketplaceEnabled = isMarketplaceEnabled();

  const queryParams = buildProductQueryParams(state.filters, state.query);
  const isFiltered =
    Boolean(state.query) || getActiveFilterCount(state.filters) > 0;

  const listParams: ProductListParams = {
    limit: PAGE_SIZE,
    ...queryParams,
    ...baseParams,
    expand: marketplaceEnabled
      ? MARKETPLACE_PRODUCT_CARD_EXPAND
      : PRODUCT_CARD_EXPAND,
    fields: PRODUCT_CARD_FIELDS,
  };

  const { sort: _sort, ...filterQueryParams } = queryParams;
  const filterFetchParams = wrapInRansackParams({
    ...filterQueryParams,
    ...baseParams,
  });

  let productsResponse: PaginatedResponse<Product>;
  let filtersResponse: ProductFiltersResponse | null = null;
  try {
    [productsResponse, filtersResponse] = await Promise.all([
      fetchProducts({ ...listParams, page: 1 }),
      fetchFilters(filterFetchParams).catch((error) => {
        console.error("ProductListing: filters fetch failed", error);
        return null;
      }),
    ]);
  } catch (error) {
    if (isStorefrontAuthGateError(error)) {
      return (
        <B2BSignInWall
          basePath={basePath}
          locale={locale}
          redirectPath={`${basePath}/products`}
        />
      );
    }
    console.error("ProductListing: failed to load products", error);
    return (
      <CatalogUnavailableState
        basePath={basePath}
        locale={locale}
        retryHref={`${basePath}/products`}
      />
    );
  }

  const products = productsResponse.data;
  const totalCount = productsResponse.meta.count;
  const totalPages = productsResponse.meta.pages;

  const hasResults = products.length > 0;

  return (
    <B2BCatalogGate
      basePath={basePath}
      locale={locale}
      redirectPath={`${basePath}/products`}
      showGuestBanner
    >
      <ListingFilterBar
        filtersData={filtersResponse}
        activeFilters={state.filters}
        totalCount={totalCount}
      />

      {hasResults ? (
        <>
          <InfiniteProductList
            key={listingKey(state)}
            initialProducts={products}
            initialPage={1}
            totalPages={totalPages}
            listParams={listParams}
            fetchPage={fetchProducts}
            basePath={basePath}
            categoryId={categoryId}
            listId={listId}
            listName={listName}
            currency={currency}
          />
          <ListingAnalytics
            products={products}
            listId={listId}
            listName={listName}
            query={state.query}
            currency={currency}
            stateKey={listingKey(state)}
          />
        </>
      ) : (
        <div className="text-center py-12">
          <Search
            className="mx-auto h-12 w-12 text-gray-400"
            strokeWidth={1.5}
          />
          <h3 className="mt-4 text-lg font-medium text-gray-900">
            {t("noProductsFound")}
          </h3>
          <p className="mt-2 text-gray-500">
            {(!isFiltered && emptyMessage) || t("tryAdjustingFilters")}
          </p>
        </div>
      )}
    </B2BCatalogGate>
  );
}
