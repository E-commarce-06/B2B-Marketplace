import { SpreeError } from "@spree/sdk";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/spree", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/spree")>()),
  isMarketplaceEnabled: () => true,
}));

vi.mock("next-intl/server", () => ({
  getTranslations: vi.fn(
    async ({ namespace }: { namespace: string }) =>
      (key: string) =>
        `${namespace}.${key}`,
  ),
}));

vi.mock("@/components/b2b/B2BCatalogGate", () => ({
  B2BCatalogGate: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="b2b-gate">{children}</div>
  ),
}));

vi.mock("@/components/b2b/B2BSignInWall", () => ({
  B2BSignInWall: () => <div data-testid="b2b-sign-in-wall">Sign In Wall</div>,
}));

vi.mock("@/components/products/CatalogUnavailableState", () => ({
  CatalogUnavailableState: () => (
    <div data-testid="catalog-unavailable">
      products.catalogUnavailableTitle
    </div>
  ),
}));

vi.mock("@/components/products/ListingFilterBar", () => ({
  ListingFilterBar: ({ totalCount }: { totalCount: number }) => (
    <div data-testid="filter-bar" data-total={totalCount} />
  ),
}));

vi.mock("@/components/products/InfiniteProductList", () => ({
  InfiniteProductList: ({
    initialProducts,
  }: {
    initialProducts: { id: string }[];
  }) => <div data-testid="product-grid" data-count={initialProducts.length} />,
}));

vi.mock("@/components/products/ListingAnalytics", () => ({
  ListingAnalytics: () => null,
}));

import { ProductListing } from "../ProductListing";

const baseState = {
  filters: {
    optionValues: [],
  },
};

async function renderInner(element: ReactElement): Promise<string> {
  const suspenseChild = (element.props as { children: ReactElement }).children;
  const InnerComponent = suspenseChild.type as (
    props: unknown,
  ) => Promise<ReactElement>;
  const resolved = await InnerComponent(suspenseChild.props);
  return renderToStaticMarkup(resolved);
}

describe("ProductListing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders B2BSignInWall for 401 authentication_required", async () => {
    const html = await renderInner(
      ProductListing({
        state: baseState,
        basePath: "/et/en",
        locale: "en",
        listId: "all-products",
        listName: "All Products",
        fetchProducts: async () => {
          throw new SpreeError(
            {
              error: {
                code: "authentication_required",
                message: "Login required",
              },
            },
            401,
          );
        },
        fetchFilters: async () =>
          ({
            filters: [],
            sort_options: [],
            default_sort: "manual",
            total_count: 0,
          }) as never,
      }),
    );

    expect(html).toContain('data-testid="b2b-sign-in-wall"');
  });

  it("renders CatalogUnavailableState on invalid_token or network failure", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const html = await renderInner(
      ProductListing({
        state: baseState,
        basePath: "/et/en",
        locale: "en",
        listId: "all-products",
        listName: "All Products",
        fetchProducts: async () => {
          throw new SpreeError(
            {
              error: {
                code: "invalid_token",
                message: "Valid API key required",
              },
            },
            401,
          );
        },
        fetchFilters: async () =>
          ({
            filters: [],
            sort_options: [],
            default_sort: "manual",
            total_count: 0,
          }) as never,
      }),
    );

    expect(html).not.toContain('data-testid="b2b-sign-in-wall"');
    expect(html).toContain("products.catalogUnavailableTitle");
    consoleError.mockRestore();
  });

  it("renders products on the marketplace page when Spree returns items", async () => {
    const html = await renderInner(
      ProductListing({
        state: baseState,
        basePath: "/et/en",
        locale: "en",
        listId: "all-products",
        listName: "All Products",
        fetchProducts: async () =>
          ({
            data: [{ id: "prod_1", name: "A4 Paper" }],
            meta: {
              page: 1,
              limit: 12,
              count: 1,
              pages: 1,
              from: 1,
              to: 1,
              in: 1,
              previous: null,
              next: null,
            },
          }) as never,
        fetchFilters: async () =>
          ({
            filters: [],
            sort_options: [],
            default_sort: "manual",
            total_count: 1,
          }) as never,
      }),
    );

    expect(html).toContain('data-testid="product-grid"');
    expect(html).toContain('data-count="1"');
  });
});
