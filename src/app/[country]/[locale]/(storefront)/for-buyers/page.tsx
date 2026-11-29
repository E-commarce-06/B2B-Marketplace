import {
  Boxes,
  Building2,
  ClipboardCheck,
  FileText,
  Lock,
  ShieldCheck,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";

interface ForBuyersPageProps {
  params: Promise<{ country: string; locale: string }>;
}

export async function generateMetadata({
  params,
}: ForBuyersPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "forBuyers",
  });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
  };
}

export default async function ForBuyersPage({ params }: ForBuyersPageProps) {
  const { country, locale } = await params;
  const basePath = `/${country}/${locale}`;
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "forBuyers",
  });

  const features = [
    {
      icon: Lock,
      title: t("featureGatedTitle"),
      description: t("featureGatedDescription"),
    },
    {
      icon: Boxes,
      title: t("featureBatchTitle"),
      description: t("featureBatchDescription"),
    },
    {
      icon: FileText,
      title: t("featurePoTitle"),
      description: t("featurePoDescription"),
    },
    {
      icon: ShieldCheck,
      title: t("featureVerifiedTitle"),
      description: t("featureVerifiedDescription"),
    },
  ];

  return (
    <div className="bg-white">
      <section className="bg-[#0B2D6B] py-16 text-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[#FF8C00]">
            <Building2 className="h-3.5 w-3.5" />
            {t("badge")}
          </span>
          <h1 className="mt-4 max-w-3xl text-3xl font-extrabold tracking-tight sm:text-5xl">
            {t("title")}
          </h1>
          <p className="mt-4 max-w-2xl text-base text-slate-200 sm:text-lg">
            {t("subtitle")}
          </p>
          <div className="mt-8 flex flex-wrap gap-3.5">
            <Button
              asChild
              size="lg"
              className="bg-[#FF8C00] text-white font-semibold hover:bg-[#E07B00]"
            >
              <Link href={`${basePath}/account/register`}>
                {t("ctaRegister")}
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-white/30 bg-transparent text-white hover:bg-white hover:text-[#0B2D6B]"
            >
              <Link href={`${basePath}/products`}>{t("ctaBrowse")}</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid gap-6 md:grid-cols-2">
          {features.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-xl border border-[#E5E7EB] bg-slate-50/70 p-6"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B2D6B] text-[#FF8C00]">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-[#0B2D6B]">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">
                {description}
              </p>
            </div>
          ))}
        </div>

        {/* Example batch ordering highlight */}
        <div className="mt-12 rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-10 shadow-xs">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FF8C00]">
                <ClipboardCheck className="h-4 w-4" />
                {t("exampleBadge")}
              </div>
              <h2 className="mt-2 text-2xl font-bold text-[#0B2D6B]">
                {t("exampleTitle")}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">
                {t("exampleDescription")}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Button
                asChild
                size="lg"
                className="bg-[#0B2D6B] text-white hover:bg-[#092457]"
              >
                <Link href={`${basePath}/wholesale/quick-order`}>
                  {t("ctaQuickOrder")}
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
