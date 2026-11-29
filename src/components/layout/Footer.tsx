import type { Category } from "@spree/sdk";
import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { POLICY_LINKS } from "@/lib/constants/policies";
import { getStore } from "@/lib/data/store";
import { isMarketplaceEnabled, isWholesaleEnabled } from "@/lib/spree";
import { CurrentYear } from "./CurrentYear";

interface FooterProps {
  basePath: string;
  locale: Locale;
  categoryLinks: ReactNode;
}

interface FooterCategoryLinksProps {
  rootCategories: Category[];
  basePath: string;
}

export function FooterCategoryLinks({
  rootCategories,
  basePath,
}: FooterCategoryLinksProps) {
  return rootCategories.map((category) => (
    <li key={category.id}>
      <Link
        href={`${basePath}/c/${category.permalink}`}
        className="text-sm text-slate-300 hover:text-white transition-colors"
      >
        {category.name}
      </Link>
    </li>
  ));
}

export async function Footer({ basePath, locale, categoryLinks }: FooterProps) {
  const [t, tp, { name: storeName }] = await Promise.all([
    getTranslations({ locale, namespace: "footer" }),
    getTranslations({ locale, namespace: "policies" }),
    getStore(locale),
  ]);
  const wholesaleEnabled = isWholesaleEnabled();
  const marketplaceEnabled = isMarketplaceEnabled();

  return (
    <footer id="contact" className="bg-[#0B2D6B] text-slate-200">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-5">
          {/* HULUM Brand */}
          <div className="col-span-1 md:col-span-2">
            <Image
              src="/hulum-logo-dark.svg"
              alt={storeName}
              width={184}
              height={46}
              className="h-11 w-auto object-contain"
            />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-300">
              {t("description")}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href={`${basePath}/account/register`}
                className="inline-flex items-center rounded-md bg-[#FF8C00] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E07B00] transition-colors"
              >
                {t("registerCta")}
              </Link>
              <Link
                href={`${basePath}/seller-portal`}
                className="inline-flex items-center rounded-md border border-white/25 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
              >
                {t("sellerPortalCta")}
              </Link>
            </div>
          </div>

          {/* Marketplace */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              {t("shop")}
            </h3>
            <ul className="mt-4 space-y-3">
              <li>
                <Link
                  href={`${basePath}/products`}
                  className="text-sm text-slate-300 hover:text-white transition-colors"
                >
                  {t("allProducts")}
                </Link>
              </li>
              <li>
                <Link
                  href={`${basePath}/collections`}
                  className="text-sm text-slate-300 hover:text-white transition-colors"
                >
                  {t("collections")}
                </Link>
              </li>
              {marketplaceEnabled && (
                <li>
                  <Link
                    href={`${basePath}/sellers`}
                    className="text-sm text-slate-300 hover:text-white transition-colors"
                  >
                    {t("sellers")}
                  </Link>
                </li>
              )}
              {categoryLinks}
            </ul>
          </div>

          {/* B2B Platform & Account */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              {t("account")}
            </h3>
            <ul className="mt-4 space-y-3">
              <li>
                <Link
                  href={`${basePath}/for-buyers`}
                  className="text-sm text-slate-300 hover:text-white transition-colors"
                >
                  {t("forBuyers")}
                </Link>
              </li>
              <li>
                <Link
                  href={`${basePath}/for-sellers`}
                  className="text-sm text-slate-300 hover:text-white transition-colors"
                >
                  {t("forSellers")}
                </Link>
              </li>
              <li>
                <Link
                  href={`${basePath}/about`}
                  className="text-sm text-slate-300 hover:text-white transition-colors"
                >
                  {t("about")}
                </Link>
              </li>
              <li>
                <Link
                  href={`${basePath}/account`}
                  className="text-sm text-slate-300 hover:text-white transition-colors"
                >
                  {t("myAccount")}
                </Link>
              </li>
              <li>
                <Link
                  href={`${basePath}/account/orders`}
                  className="text-sm text-slate-300 hover:text-white transition-colors"
                >
                  {t("orderHistory")}
                </Link>
              </li>
              <li>
                <Link
                  href={`${basePath}/cart`}
                  className="text-sm text-slate-300 hover:text-white transition-colors"
                >
                  {t("cart")}
                </Link>
              </li>
              {wholesaleEnabled && (
                <li>
                  <Link
                    href={`${basePath}/wholesale`}
                    className="text-sm text-slate-300 hover:text-white transition-colors"
                  >
                    {t("wholesale")}
                  </Link>
                </li>
              )}
            </ul>
          </div>

          {/* Policies */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              {t("policies")}
            </h3>
            <ul className="mt-4 space-y-3">
              {POLICY_LINKS.map((policy) => (
                <li key={policy.slug}>
                  <Link
                    href={`${basePath}/policies/${policy.slug}`}
                    className="text-sm text-slate-300 hover:text-white transition-colors"
                  >
                    {tp(policy.nameKey)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-8 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-300">
          <p>
            &copy; <CurrentYear /> {storeName}. {t("ethiopiaTagline")}
          </p>
          <p className="text-slate-400">{t("b2bNotice")}</p>
        </div>
      </div>
    </footer>
  );
}
