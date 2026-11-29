import { Boxes, Building2, ClipboardList, Factory } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { isWholesaleEnabled } from "@/lib/spree";

interface WholesaleSectionProps {
  basePath: string;
  locale: string;
}

/**
 * Dual-sided B2B trade band on the homepage highlighting both Buyer Company
 * procurement (MOQs, quick order, PO checkout) and Verified Supplier onboarding.
 */
export async function WholesaleSection({
  basePath,
  locale,
}: WholesaleSectionProps) {
  const wholesaleEnabled = isWholesaleEnabled();

  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "home",
  });

  const benefits = [
    {
      icon: Boxes,
      title: t("wholesaleBenefitPricingTitle"),
      description: t("wholesaleBenefitPricingDescription"),
    },
    {
      icon: ClipboardList,
      title: t("wholesaleBenefitQuickOrderTitle"),
      description: t("wholesaleBenefitQuickOrderDescription"),
    },
    {
      icon: Building2,
      title: t("wholesaleBenefitOrdersTitle"),
      description: t("wholesaleBenefitOrdersDescription"),
    },
  ];

  return (
    <section className="bg-[#0B2D6B] text-white">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center lg:gap-16">
          {/* Buyer Trade Portal Pitch */}
          <div>
            <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#FF8C00]">
              {t("wholesaleBadge")}
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-white">
              {t("wholesaleTitle")}
            </h2>
            <p className="mt-4 text-slate-200 leading-relaxed">
              {t("wholesaleDescription")}
            </p>
            <div className="mt-8 flex flex-wrap gap-3.5">
              <Button
                size="lg"
                asChild
                className="bg-[#FF8C00] text-white font-semibold hover:bg-[#E07B00]"
              >
                <Link
                  href={
                    wholesaleEnabled
                      ? `${basePath}/wholesale`
                      : `${basePath}/for-buyers`
                  }
                >
                  {t("wholesaleCtaPrimary")}
                </Link>
              </Button>
              <Button
                variant="outline"
                size="lg"
                asChild
                className="border-white/30 bg-transparent text-white hover:bg-white hover:text-[#0B2D6B]"
              >
                <Link href={`${basePath}/account/register`}>
                  {t("wholesaleCtaSecondary")}
                </Link>
              </Button>
            </div>
          </div>

          {/* Buyer Benefits + Supplier Onboarding Card */}
          <div className="space-y-4">
            <ul className="grid gap-3.5">
              {benefits.map(({ icon: Icon, title, description }) => (
                <li
                  key={title}
                  className="flex items-start gap-4 rounded-xl border border-white/15 bg-white/5 px-5 py-4"
                >
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FF8C00]/15 text-[#FF8C00]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-white">{title}</h3>
                    <p className="mt-1 text-sm text-slate-300">{description}</p>
                  </div>
                </li>
              ))}
            </ul>

            {/* Supplier card with Ethiopian commercial logistics visual */}
            <div className="relative overflow-hidden rounded-xl border border-white/15 bg-[#071F4A] p-5">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="relative h-20 w-full sm:w-28 shrink-0 overflow-hidden rounded-lg">
                  <Image
                    src="/hero-logistics.jpg"
                    alt="Ethiopian B2B warehouse and trade logistics"
                    fill
                    sizes="120px"
                    className="object-cover"
                  />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FF8C00]">
                    <Factory className="h-3.5 w-3.5" />
                    {t("supplierCardBadge")}
                  </div>
                  <h3 className="mt-1 text-base font-bold text-white">
                    {t("supplierCardTitle")}
                  </h3>
                  <p className="mt-1 text-xs text-slate-300">
                    {t("supplierCardDescription")}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    <Link
                      href={`${basePath}/for-sellers`}
                      className="text-xs font-bold text-[#FF8C00] hover:underline"
                    >
                      {t("supplierCardCta")} &rarr;
                    </Link>
                    <Link
                      href={`${basePath}/seller-portal`}
                      className="text-xs font-semibold text-white/90 hover:text-white hover:underline"
                    >
                      {t("supplierPortalCta")} &rarr;
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
