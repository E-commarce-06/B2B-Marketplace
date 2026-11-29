import { Building2, Lock, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { getAccessToken } from "@/lib/spree";

interface B2BSignInWallProps {
  basePath: string;
  locale: string;
  redirectPath?: string;
}

/**
 * Full-page B2B access gate displayed when the Spree channel requires login
 * (`login_required`) or when an unauthenticated visitor hits a restricted B2B flow.
 */
export async function B2BSignInWall({
  basePath,
  locale,
  redirectPath,
}: B2BSignInWallProps): Promise<React.JSX.Element> {
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "b2b",
  });
  const token = await getAccessToken();

  const target = redirectPath?.startsWith("/")
    ? `?redirect=${encodeURIComponent(redirectPath)}`
    : "";

  return (
    <section className="mx-auto my-12 max-w-3xl px-4 sm:px-6 lg:px-8">
      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        <div className="bg-[#0B2D6B] px-6 py-8 text-white sm:px-10">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#FF8C00]">
            <Lock className="h-3.5 w-3.5" />
            {t("gateBadge")}
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
            {t("gateTitle")}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
            {t("gateDescription")}
          </p>
        </div>

        <div className="grid gap-6 p-6 sm:grid-cols-2 sm:p-10">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0B2D6B]" />
            <div>
              <h2 className="text-sm font-semibold text-[#0B2D6B]">
                {t("verifiedTradeTitle")}
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                {t("verifiedTradeDescription")}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-[#FF8C00]" />
            <div>
              <h2 className="text-sm font-semibold text-[#0B2D6B]">
                {t("batchOrderingTitle")}
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                {t("batchOrderingDescription")}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E7EB] bg-slate-50 px-6 py-5 sm:px-10">
          <div className="flex flex-wrap gap-3">
            {!token && (
              <Button
                asChild
                size="lg"
                className="bg-[#0B2D6B] text-white hover:bg-[#092457]"
              >
                <Link href={`${basePath}/account${target}`}>
                  {t("signInBuyer")}
                </Link>
              </Button>
            )}
            <Button
              asChild
              size="lg"
              className="bg-[#FF8C00] text-white hover:bg-[#E07B00]"
            >
              <Link href={`${basePath}/account/register`}>
                {t("registerBusiness")}
              </Link>
            </Button>
          </div>
          <Link
            href={`${basePath}/for-sellers`}
            className="text-sm font-semibold text-[#0B2D6B] underline-offset-4 hover:underline"
          >
            {t("supplierPortalLink")} &rarr;
          </Link>
        </div>
      </div>
    </section>
  );
}
