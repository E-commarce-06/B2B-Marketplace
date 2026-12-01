import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductListing } from "@/components/products/ProductListing";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  getCategory,
  getCategoryProductsForLocale,
} from "@/lib/data/categories";
import { resolveCurrency } from "@/lib/data/markets";
import { getProductFiltersForLocale } from "@/lib/data/products";
import { generateCategoryMetadata } from "@/lib/metadata/category";
import { buildBreadcrumbJsonLd } from "@/lib/seo";
import { getStoreUrl } from "@/lib/store";
import { parseListingSearchParams } from "@/lib/utils/listing-search-params";
import { CategoryBanner } from "./CategoryBanner";

interface CategoryPageProps {
  params: Promise<{
    country: string;
    locale: string;
    permalink: string[];
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { country, locale, permalink } = await params;
  return generateCategoryMetadata({ country, locale, permalink });
}

export default async function CategoryPage({
  params,
  searchParams,
}: CategoryPageProps) {
  const { country, locale, permalink } = await params;
  const rawSearchParams = await searchParams;
  const fullPermalink = permalink.join("/");
  const basePath = `/${country}/${locale}`;

  let category;
  try {
    category = await getCategory(
      fullPermalink,
      {
        expand: ["ancestors", "children"],
      },
      { country, locale },
    );
  } catch (error) {
    console.error("Failed to fetch category:", error);
    notFound();
  }

  if (!category) {
    notFound();
  }

  const storeUrl = getStoreUrl();
  const currency = await resolveCurrency(country);
  const listingState = parseListingSearchParams(rawSearchParams);

  // Pre-bind categoryId and locale options onto the server action so the
  // client-side InfiniteProductList island gets a single-arg (params) fetcher.
  const fetchCategoryProducts = getCategoryProductsForLocale.bind(
    null,
    category.id,
    { country, locale },
  );
  const fetchCategoryFilters = getProductFiltersForLocale.bind(null, {
    country,
    locale,
  });

  return (
    <div>
      {storeUrl && (
        <JsonLd data={buildBreadcrumbJsonLd(category, basePath, storeUrl)} />
      )}

      <CategoryBanner category={category} basePath={basePath} locale={locale} />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-4">
        <ProductListing
          state={listingState}
          basePath={basePath}
          currency={currency}
          locale={locale as Locale}
          listId={`category-${category.id}`}
          listName={`Category: ${category.name}`}
          categoryId={category.id}
          baseParams={{ in_category: category.id }}
          fetchProducts={fetchCategoryProducts}
          fetchFilters={fetchCategoryFilters}
        />
      </div>
    </div>
  );
}
