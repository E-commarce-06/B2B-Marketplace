import { Building2, Globe2, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";

interface AboutPageProps {
  params: Promise<{ country: string; locale: string }>;
}

export async function generateMetadata({
  params,
}: AboutPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "about",
  });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
  };
}

export default async function AboutPage({ params }: AboutPageProps) {
  const { country, locale } = await params;
  const basePath = `/${country}/${locale}`;
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "about",
  });

  const pillars = [
    {
      icon: ShieldCheck,
      title: t("pillar1Title"),
      description: t("pillar1Description"),
    },
    {
      icon: Building2,
      title: t("pillar2Title"),
      description: t("pillar2Description"),
    },
    {
      icon: Globe2,
      title: t("pillar3Title"),
      description: t("pillar3Description"),
    },
  ];

  return (
    <div className="bg-white">
      <section className="bg-[#0B2D6B] py-16 text-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <span className="inline-flex items-center rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[#FF8C00]">
                {t("badge")}
              </span>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
                {t("title")}
              </h1>
              <p className="mt-4 text-base leading-relaxed text-slate-200 sm:text-lg">
                {t("subtitle")}
              </p>
              <div className="mt-8 flex flex-wrap gap-3.5">
                <Button
                  asChild
                  size="lg"
                  className="bg-[#FF8C00] text-white font-semibold hover:bg-[#E07B00]"
                >
                  <Link href={`${basePath}/for-buyers`}>
                    {t("forBuyersCta")}
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="border-white/30 bg-transparent text-white hover:bg-white hover:text-[#0B2D6B]"
                >
                  <Link href={`${basePath}/for-sellers`}>
                    {t("forSellersCta")}
                  </Link>
                </Button>
              </div>
            </div>
            <div className="relative h-72 sm:h-80 overflow-hidden rounded-2xl border border-white/15">
              <Image
                src="/hero-logistics.jpg"
                alt="Ethiopian B2B logistics and warehousing"
                fill
                sizes="(max-width: 1024px) 100vw, 560px"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid gap-6 md:grid-cols-3">
          {pillars.map(({ icon: Icon, title, description }) => (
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
      </section>
    </div>
  );
}
