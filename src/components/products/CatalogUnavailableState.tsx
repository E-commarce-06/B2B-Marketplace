import { AlertCircle } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";

interface CatalogUnavailableStateProps {
  basePath: string;
  locale: string;
  retryHref: string;
}

/**
 * Shown when a product listing request fails due to backend connectivity or
 * configuration rather than an intentional B2B authentication gate.
 */
export async function CatalogUnavailableState({
  basePath,
  locale,
  retryHref,
}: CatalogUnavailableStateProps): Promise<React.JSX.Element> {
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "products",
  });

  return (
    <div
      role="status"
      className="mx-auto my-8 max-w-2xl rounded-xl border border-[#E5E7EB] bg-slate-50 px-6 py-10 text-center"
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#0B2D6B]/10 text-[#0B2D6B]">
        <AlertCircle className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-lg font-semibold text-[#0B2D6B]">
        {t("catalogUnavailableTitle")}
      </h3>
      <p className="mt-2 text-sm text-gray-600">
        {t("catalogUnavailableDescription")}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button asChild className="bg-[#0B2D6B] text-white hover:bg-[#092457]">
          <Link href={retryHref}>{t("retryListing")}</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={basePath || "/"}>{t("browseCatalogAgain")}</Link>
        </Button>
      </div>
    </div>
  );
}
