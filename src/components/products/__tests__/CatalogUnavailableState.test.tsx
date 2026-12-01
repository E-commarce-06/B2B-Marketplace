import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl/server", () => ({
  getTranslations: vi.fn(
    async ({ namespace }: { namespace: string }) =>
      (key: string) =>
        `${namespace}.${key}`,
  ),
}));

import { CatalogUnavailableState } from "../CatalogUnavailableState";

describe("CatalogUnavailableState", () => {
  it("renders status copy and retry/home links", async () => {
    const html = renderToStaticMarkup(
      await CatalogUnavailableState({
        basePath: "/et/en",
        locale: "en",
        retryHref: "/et/en/products",
      }),
    );

    expect(html).toContain('role="status"');
    expect(html).toContain("products.catalogUnavailableTitle");
    expect(html).toContain('href="/et/en/products"');
    expect(html).toContain('href="/et/en"');
  });
});
