import { Boxes, CheckCircle2, Factory, TrendingUp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { SupplierOnboardingForm } from "@/components/b2b/SupplierOnboardingForm";
import { Button } from "@/components/ui/button";

interface ForSellersPageProps {
  params: Promise<{ country: string; locale: string }>;
}

export async function generateMetadata({
  params,
}: ForSellersPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "forSellers",
  });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
  };
}

export default async function ForSellersPage({ params }: ForSellersPageProps) {
  const { country, locale } = await params;
  const basePath = `/${country}/${locale}`;
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "forSellers",
  });

  const highlights = [
    {
      icon: Factory,
      title: t("highlightDirectTitle"),
      description: t("highlightDirectDescription"),
    },
    {
      icon: Boxes,
      title: t("highlightBatchTitle"),
      description: t("highlightBatchDescription"),
    },
    {
      icon: TrendingUp,
      title: t("highlightScaleTitle"),
      description: t("highlightScaleDescription"),
    },
  ];

  return (
    <div className="bg-slate-50/50">
      <section className="bg-[#0B2D6B] py-16 text-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[#FF8C00]">
            <Factory className="h-3.5 w-3.5" />
            {t("badge")}
          </span>
          <h1 className="mt-4 max-w-3xl text-3xl font-extrabold tracking-tight sm:text-5xl">
            {t("title")}
          </h1>
          <p className="mt-4 max-w-2xl text-base text-slate-200 sm:text-lg">
            {t("subtitle")}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <Button
              asChild
              size="lg"
              className="bg-[#FF8C00] text-white font-semibold hover:bg-[#E07B00]"
            >
              <Link href={`${basePath}/seller-portal`}>
                {t("ctaSellerPortal")}
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-white/30 bg-transparent text-white hover:bg-white hover:text-[#0B2D6B]"
            >
              <Link href={`${basePath}/sellers`}>{t("ctaViewSellers")}</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-6 lg:col-span-5">
            <h2 className="text-2xl font-bold text-[#0B2D6B]">
              {t("benefitsHeading")}
            </h2>
            <div className="space-y-4">
              {highlights.map(({ icon: Icon, title, description }) => (
                <div
                  key={title}
                  className="flex items-start gap-4 rounded-xl border border-[#E5E7EB] bg-white p-5"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0B2D6B] text-[#FF8C00]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-[#0B2D6B]">{title}</h3>
                    <p className="mt-1 text-sm text-gray-600">{description}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
                <div>
                  <h3 className="text-sm font-bold text-[#0B2D6B]">
                    {t("existingSupplierTitle")}
                  </h3>
                  <p className="mt-1 text-xs text-gray-600">
                    {t("existingSupplierDescription")}
                  </p>
                  <Link
                    href={`${basePath}/seller-portal`}
                    className="mt-2 inline-block text-xs font-bold text-[#FF8C00] hover:underline"
                  >
                    {t("ctaSellerPortal")} &rarr;
                  </Link>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <SupplierOnboardingForm basePath={basePath} />
          </div>
        </div>
      </section>
    </div>
  );
}
