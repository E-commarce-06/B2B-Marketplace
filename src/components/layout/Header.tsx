import type { Category, Collection } from "@spree/sdk";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { CartButton } from "@/components/layout/CartButton";
import { HeaderAuthActions } from "@/components/layout/HeaderAuthActions";
import { SearchToggle } from "@/components/layout/SearchToggle";
import { getStore } from "@/lib/data/store";
import { isMarketplaceEnabled, isWholesaleEnabled } from "@/lib/spree";

const LazyMobileMenu = dynamic(
  () =>
    import("@/components/layout/MobileMenu").then((mod) => ({
      default: mod.MobileMenu,
    })),
  {
    loading: () => (
      <div className="inline-flex items-center justify-center h-10 w-10" />
    ),
  },
);

const LazyRegionPreferences = dynamic(
  () =>
    import("@/components/layout/RegionPreferences").then((mod) => ({
      default: mod.RegionPreferences,
    })),
  {
    loading: () => <div className="size-11" aria-hidden="true" />,
  },
);

interface HeaderProps {
  basePath: string;
  locale: Locale;
  mobileNavigation: ReactNode;
}

interface HeaderMobileMenuProps {
  rootCategories: Category[];
  collections?: Collection[];
  basePath: string;
}

export function HeaderMobileMenu({
  rootCategories,
  collections,
  basePath,
}: HeaderMobileMenuProps) {
  return (
    <LazyMobileMenu
      rootCategories={rootCategories}
      collections={collections}
      basePath={basePath}
      wholesaleEnabled={isWholesaleEnabled()}
      marketplaceEnabled={isMarketplaceEnabled()}
    />
  );
}

export async function Header({
  basePath,
  locale,
  mobileNavigation,
}: HeaderProps) {
  const [t, store] = await Promise.all([
    getTranslations({ locale, namespace: "header" }),
    getStore(locale),
  ]);
  const wholesaleEnabled = isWholesaleEnabled();
  const marketplaceEnabled = isMarketplaceEnabled();

  return (
    <SearchToggle
      basePath={basePath}
      left={mobileNavigation}
      center={
        <Link
          href={basePath || "/"}
          className="flex items-center min-w-0 shrink-0"
          aria-label={store.name}
        >
          <Image
            src="/hulum-logo-header.svg"
            alt={store.name}
            width={168}
            height={42}
            className="h-9 sm:h-10 w-auto object-contain"
            fetchPriority="high"
            loading="eager"
          />
        </Link>
      }
      desktopNav={
        <nav
          aria-label={t("menu")}
          className="flex items-center gap-1 xl:gap-2"
        >
          <Link
            href={basePath || "/"}
            className="px-2.5 py-1.5 text-sm font-semibold text-[#0B2D6B] hover:text-[#FF8C00] transition-colors whitespace-nowrap"
          >
            {t("home")}
          </Link>
          <Link
            href={`${basePath}/products`}
            className="px-2.5 py-1.5 text-sm font-medium text-gray-700 hover:text-[#0B2D6B] transition-colors whitespace-nowrap"
          >
            {t("marketplace")}
          </Link>
          <Link
            href={`${basePath}/for-buyers`}
            className="px-2.5 py-1.5 text-sm font-medium text-gray-700 hover:text-[#0B2D6B] transition-colors whitespace-nowrap"
          >
            {t("forBuyers")}
          </Link>
          <Link
            href={`${basePath}/for-sellers`}
            className="px-2.5 py-1.5 text-sm font-medium text-gray-700 hover:text-[#0B2D6B] transition-colors whitespace-nowrap"
          >
            {t("forSellers")}
          </Link>
          {marketplaceEnabled && (
            <Link
              href={`${basePath}/sellers`}
              className="px-2.5 py-1.5 text-sm font-medium text-gray-700 hover:text-[#0B2D6B] transition-colors whitespace-nowrap"
            >
              {t("sellers")}
            </Link>
          )}
          <Link
            href={`${basePath}/about`}
            className="px-2.5 py-1.5 text-sm font-medium text-gray-700 hover:text-[#0B2D6B] transition-colors whitespace-nowrap"
          >
            {t("about")}
          </Link>
          {wholesaleEnabled && (
            <Link
              href={`${basePath}/wholesale`}
              className="px-2.5 py-1.5 text-sm font-medium text-[#0B2D6B] hover:text-[#FF8C00] transition-colors whitespace-nowrap"
            >
              {t("wholesale")}
            </Link>
          )}
        </nav>
      }
      rightStart={
        <div className="hidden lg:flex lg:items-center">
          <LazyRegionPreferences variant="header" />
        </div>
      }
      rightEnd={
        <>
          <CartButton />
          <HeaderAuthActions basePath={basePath} />
        </>
      }
    />
  );
}
