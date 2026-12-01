import { SpreeError } from "@spree/sdk";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockCachedListProducts, mockGetAccessToken } = vi.hoisted(() => ({
  mockCachedListProducts: vi.fn(),
  mockGetAccessToken: vi.fn(),
}));

vi.mock("@/lib/data/products", () => ({
  cachedListProducts: mockCachedListProducts,
}));

vi.mock("@/lib/spree", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/spree")>()),
  getAccessToken: mockGetAccessToken,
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

vi.mock("@/components/products/LazyProductCarousel", () => ({
  LazyProductCarousel: ({ products }: { products: { id: string }[] }) => (
    <div data-testid="carousel" data-count={products.length} />
  ),
}));

import { FeaturedProducts } from "../FeaturedProducts";

describe("FeaturedProducts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetAccessToken.mockResolvedValue(undefined);
  });

  it("renders B2BSignInWall only when Spree enforces login_required", async () => {
    mockCachedListProducts.mockRejectedValue(
      new SpreeError(
        {
          error: {
            code: "authentication_required",
            message: "Sign in required",
          },
        },
        401,
      ),
    );

    const html = renderToStaticMarkup(
      await FeaturedProducts({
        basePath: "/et/en",
        locale: "en",
        country: "et",
      }),
    );

    expect(html).toContain('data-testid="b2b-sign-in-wall"');
  });

  it("renders CatalogUnavailableState instead of B2BSignInWall on invalid_token or network errors", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    mockCachedListProducts.mockRejectedValue(
      new SpreeError(
        { error: { code: "invalid_token", message: "Valid API key required" } },
        401,
      ),
    );

    const html = renderToStaticMarkup(
      await FeaturedProducts({
        basePath: "/et/en",
        locale: "en",
        country: "et",
      }),
    );

    expect(html).not.toContain('data-testid="b2b-sign-in-wall"');
    expect(html).toContain("products.catalogUnavailableTitle");
    consoleError.mockRestore();
  });

  it("renders products when the Store API returns active listings", async () => {
    mockCachedListProducts.mockResolvedValue({
      data: [{ id: "prod_1", name: "A4 Paper" }],
    });

    const html = renderToStaticMarkup(
      await FeaturedProducts({
        basePath: "/et/en",
        locale: "en",
        country: "et",
      }),
    );

    expect(html).toContain('data-testid="carousel"');
    expect(html).toContain('data-count="1"');
  });
});
