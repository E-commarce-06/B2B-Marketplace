import { Lock } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { HiddenPricingProvider } from "@/contexts/HiddenPricingContext";
import { getAccessToken } from "@/lib/spree";

interface B2BCatalogGateProps {
  basePath: string;
  locale: string;
  redirectPath: string;
  /** Render the slim guest trade banner above the catalog section. */
  showGuestBanner?: boolean;
  children: React.ReactNode;
}

/**
 * Enforces strict HULUM B2B-only gated access on storefront catalog views:
 * - Signed-in B2B buyers see negotiated prices, custom MOQ / batch controls,
 *   and ordering actions.
 * - Guests stay inside `HiddenPricingProvider` so all prices and B2C Add-to-Cart
 *   buttons remain masked behind B2B sign-in / company registration.
 */
export async function B2BCatalogGate({
  basePath,
  locale,
  redirectPath,
  showGuestBanner = false,
  children,
}: B2BCatalogGateProps): Promise<React.JSX.Element> {
  const token = await getAccessToken();

  if (token) {
    return <>{children}</>;
  }

  const signInHref = `${basePath}/account?redirect=${encodeURIComponent(redirectPath)}`;
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "b2b",
  });

  return (
    <HiddenPricingProvider value={{ signInHref }}>
      {showGuestBanner && (
        <div className="mb-6 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3.5 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0B2D6B]/10 text-[#0B2D6B]">
                <Lock className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#0B2D6B]">
                  {t("guestBannerTitle")}
                </p>
                <p className="text-xs text-gray-600 sm:text-sm">
                  {t("guestBannerDescription")}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <Link
                href={signInHref}
                className="inline-flex h-9 items-center justify-center rounded-md border border-[#0B2D6B] px-3.5 text-xs font-semibold text-[#0B2D6B] transition-colors hover:bg-[#0B2D6B] hover:text-white"
              >
                {t("signInBuyer")}
              </Link>
              <Link
                href={`${basePath}/account/register`}
                className="inline-flex h-9 items-center justify-center rounded-md bg-[#FF8C00] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#E07B00]"
              >
                {t("registerBusiness")}
              </Link>
            </div>
          </div>
        </div>
      )}
      {children}
    </HiddenPricingProvider>
  );
}
