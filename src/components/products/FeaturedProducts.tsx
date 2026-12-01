import { B2BCatalogGate } from "@/components/b2b/B2BCatalogGate";
import { B2BSignInWall } from "@/components/b2b/B2BSignInWall";
import { CatalogUnavailableState } from "@/components/products/CatalogUnavailableState";
import { LazyProductCarousel } from "@/components/products/LazyProductCarousel";
import {
  MARKETPLACE_PRODUCT_CARD_EXPAND,
  PRODUCT_CARD_EXPAND,
  PRODUCT_CARD_FIELDS,
} from "@/lib/data/cached";
import { cachedListProducts } from "@/lib/data/products";
import {
  getAccessToken,
  isMarketplaceEnabled,
  isStorefrontAuthGateError,
} from "@/lib/spree";

interface FeaturedProductsProps {
  basePath: string;
  locale: string;
  country: string;
  currency?: string;
}

export async function FeaturedProducts({
  basePath,
  locale,
  country,
  currency,
}: FeaturedProductsProps) {
  const userToken = await getAccessToken();
  const expand = isMarketplaceEnabled()
    ? MARKETPLACE_PRODUCT_CARD_EXPAND
    : PRODUCT_CARD_EXPAND;

  try {
    const productsResponse = await cachedListProducts(
      { limit: 8, expand, fields: PRODUCT_CARD_FIELDS },
      { locale, country },
      "dtc",
      userToken,
    );

    return (
      <B2BCatalogGate
        basePath={basePath}
        locale={locale}
        redirectPath={`${basePath}/products`}
      >
        <LazyProductCarousel
          products={productsResponse.data ?? []}
          basePath={basePath}
          currency={currency}
        />
      </B2BCatalogGate>
    );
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

    console.error("FeaturedProducts: failed to load products", error);
    return (
      <CatalogUnavailableState
        basePath={basePath}
        locale={locale}
        retryHref={`${basePath}/products`}
      />
    );
  }
}
