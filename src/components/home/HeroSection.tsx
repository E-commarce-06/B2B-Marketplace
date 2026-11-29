import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { getStore } from "@/lib/data/store";

interface HeroSectionProps {
  basePath: string;
  locale: string;
}

export async function HeroSection({ basePath, locale }: HeroSectionProps) {
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "home",
  });
  const { name: storeName } = await getStore(locale);

  return (
    <section className="relative overflow-hidden bg-[#0B2D6B] min-h-[520px] md:min-h-[560px] flex items-center">
      {/* Addis Ababa dusk skyline backdrop */}
      <Image
        src="/hero-addis.jpg"
        alt="Addis Ababa commercial business skyline"
        fill
        priority
        sizes="100vw"
        className="object-cover object-center opacity-55"
      />
      {/* Navy gradient scrim for crisp WCAG AA contrast matching Brand Board */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#0B2D6B]/95 via-[#0B2D6B]/80 to-[#0B2D6B]/45"
      />

      <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[#FF8C00] backdrop-blur-xs">
            {t("heroEyebrow")}
          </span>
          <h1 className="mt-5 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.1]">
            {t("welcome", { storeName })}
          </h1>
          <p className="mt-5 text-base sm:text-lg text-slate-200 leading-relaxed max-w-xl">
            {t("heroDescription")}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <Button
              size="lg"
              asChild
              className="h-12 bg-[#FF8C00] px-7 text-base font-bold text-white shadow-lg hover:bg-[#E07B00]"
            >
              <Link href={`${basePath}/products`}>
                {t("startTrading")} &rarr;
              </Link>
            </Button>
            <Button
              variant="outline"
              size="lg"
              asChild
              className="h-12 border-white/35 bg-white/10 px-6 text-base font-semibold text-white backdrop-blur-xs hover:bg-white hover:text-[#0B2D6B]"
            >
              <Link href={`${basePath}/account/register`}>
                {t("registerBusinessCta")}
              </Link>
            </Button>
            <Link
              href={`${basePath}/for-sellers`}
              className="px-2 py-2 text-sm font-semibold text-white/90 underline underline-offset-4 hover:text-[#FF8C00] transition-colors"
            >
              {t("becomeSupplierLink")}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
