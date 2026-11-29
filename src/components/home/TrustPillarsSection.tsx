import { Handshake, ShieldCheck, Zap } from "lucide-react";
import { getTranslations } from "next-intl/server";

interface TrustPillarsSectionProps {
  locale: string;
}

/**
 * Three-pillar trust bar directly below the hero matching the HULUM Brand Board:
 * Trusted Platform · Business Network · Fast & Secure.
 */
export async function TrustPillarsSection({
  locale,
}: TrustPillarsSectionProps) {
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "home",
  });

  const pillars = [
    {
      icon: ShieldCheck,
      title: t("pillarTrustedTitle"),
      description: t("pillarTrustedDescription"),
    },
    {
      icon: Handshake,
      title: t("pillarNetworkTitle"),
      description: t("pillarNetworkDescription"),
    },
    {
      icon: Zap,
      title: t("pillarFastTitle"),
      description: t("pillarFastDescription"),
    },
  ];

  return (
    <section className="border-b border-[#E5E7EB] bg-white">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {pillars.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="flex flex-col items-start rounded-xl border border-[#E5E7EB] bg-slate-50/70 p-6 transition-shadow hover:shadow-sm"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0B2D6B] text-white">
                <Icon className="h-6 w-6 text-[#FF8C00]" strokeWidth={2.2} />
              </div>
              <h2 className="mt-4 text-lg font-bold text-[#0B2D6B]">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">
                {description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
