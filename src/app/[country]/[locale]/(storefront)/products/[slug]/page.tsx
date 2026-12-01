import type { Category } from "@spree/sdk";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { B2BCatalogGate } from "@/components/b2b/B2BCatalogGate";
import { B2BSignInWall } from "@/components/b2b/B2BSignInWall";
import { Breadcrumbs } from "@/components/navigation/Breadcrumbs";
import { CatalogUnavailableState } from "@/components/products/CatalogUnavailableState";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  getCachedProduct,
  MARKETPLACE_PRODUCT_PAGE_EXPAND,
  PRODUCT_PAGE_EXPAND,
} from "@/lib/data/cached";
import { generateProductMetadata } from "@/lib/metadata/product";
import {
  buildBreadcrumbJsonLd,
  buildCanonicalUrl,
  buildProductJsonLd,
} from "@/lib/seo";
import { isMarketplaceEnabled, isStorefrontAuthGateError } from "@/lib/spree";
import { getStoreUrl } from "@/lib/store";
import { ProductDetails } from "./ProductDetails";

interface ProductPageProps {
  params: Promise<{
    country: string;
    locale: string;
    slug: string;
  }>;
  searchParams: Promise<{
    category_id?: string;
  }>;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { country, locale, slug } = await params;
  return generateProductMetadata({ country, locale, slug });
}

function findBreadcrumbCategory(
  categories: Category[],
  categoryId?: string,
): Category | undefined {
  if (categories.length === 0) return undefined;
  if (categoryId) {
    const match = categories.find((c) => c.id === categoryId);
    if (match) return match;
  }
  return categories[0];
}

function ProductPageFallback() {
  return (
    <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 animate-pulse">
        <div className="aspect-square rounded-xl bg-gray-200" />
        <div className="space-y-4">
          <div className="h-8 w-2/3 rounded bg-gray-200" />
          <div className="h-6 w-1/3 rounded bg-gray-200" />
          <div className="h-28 w-full rounded-xl bg-gray-100" />
          <div className="h-12 w-56 rounded-lg bg-gray-200" />
        </div>
      </div>
    </div>
  );
}

async function ProductPageContent({
  country,
  locale,
  slug,
  categoryId,
}: {
  country: string;
  locale: string;
  slug: string;
  categoryId?: string;
}) {
  const basePath = `/${country}/${locale}`;
  const marketplaceEnabled = isMarketplaceEnabled();

  let product;
  try {
    product = await getCachedProduct(
      slug,
      marketplaceEnabled
        ? MARKETPLACE_PRODUCT_PAGE_EXPAND
        : PRODUCT_PAGE_EXPAND,
      "dtc",
      country,
      locale,
    );
  } catch (error) {
    if (isStorefrontAuthGateError(error)) {
      return (
        <B2BSignInWall
          basePath={basePath}
          locale={locale}
          redirectPath={`${basePath}/products/${slug}`}
        />
      );
    }
    const status =
      error && typeof error === "object" && "status" in error
        ? (error as { status?: number }).status
        : undefined;
    if (status === 404) {
      notFound();
    }
    console.error("ProductPage: failed to load product", error);
    return (
      <CatalogUnavailableState
        basePath={basePath}
        locale={locale}
        retryHref={`${basePath}/products/${slug}`}
      />
    );
  }

  const storeUrl = getStoreUrl();
  const canonicalUrl = storeUrl
    ? buildCanonicalUrl(
        storeUrl,
        `/${country}/${locale}/products/${product.slug}`,
      )
    : undefined;

  const breadcrumbCategory = findBreadcrumbCategory(
    product.categories || [],
    categoryId,
  );

  const { seller, ...clientProduct } = product;

  return (
    <B2BCatalogGate
      basePath={basePath}
      locale={locale}
      redirectPath={`${basePath}/products/${product.slug}`}
    >
      {canonicalUrl && (
        <JsonLd data={buildProductJsonLd(product, canonicalUrl)} />
      )}
      {breadcrumbCategory && storeUrl && (
        <JsonLd
          data={buildBreadcrumbJsonLd(breadcrumbCategory, basePath, storeUrl, {
            name: product.name,
            slug: product.slug,
          })}
        />
      )}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {breadcrumbCategory && (
          <Breadcrumbs
            category={breadcrumbCategory}
            basePath={basePath}
            productName={product.name}
            locale={locale}
          />
        )}
      </div>
      <ProductDetails
        product={clientProduct}
        basePath={basePath}
        seller={seller ? { name: seller.name, slug: seller.slug } : null}
      />
    </B2BCatalogGate>
  );
}

export default async function ProductPage({
  params,
  searchParams,
}: ProductPageProps) {
  const { country, locale, slug } = await params;
  const { category_id } = await searchParams;

  return (
    <Suspense fallback={<ProductPageFallback />}>
      <ProductPageContent
        country={country}
        locale={locale}
        slug={slug}
        categoryId={category_id}
      />
    </Suspense>
  );
}
