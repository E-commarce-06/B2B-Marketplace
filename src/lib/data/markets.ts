"use server";

import type { Market } from "@spree/sdk";
import { cacheLife, cacheTag } from "next/cache";
import { DEFAULT_LOCALE, resolveSupportedLocale } from "@/i18n/locales";
import { getClient, getLocaleOptions } from "@/lib/spree";
import { getDefaultCountry, getDefaultLocale } from "@/lib/store";

async function cachedListMarkets(options: {
  locale?: string;
  country?: string;
}): Promise<{ data: Market[] } | null> {
  "use cache: remote";
  cacheTag("markets");
  try {
    const result = await getClient().markets.list(options);
    cacheLife("hours");
    return result;
  } catch {
    cacheLife("minutes");
    return null;
  }
}

async function cachedResolveMarket(
  country: string,
  options: { locale?: string; country?: string },
) {
  "use cache: remote";
  cacheLife("hours");
  cacheTag("resolved-market");
  return getClient().markets.resolve(country, options);
}

async function cachedListMarketCountries(
  marketId: string,
  options: { locale?: string; country?: string },
) {
  "use cache: remote";
  cacheLife("hours");
  cacheTag("market-countries");
  return getClient().markets.countries.list(marketId, options);
}

/**
 * List Markets through the configured default country and locale rather than
 * the request's cookies. The URL's country/locale pair may not be valid yet,
 * and keeping request data out of the lookup lets the result stay in the
 * static shell instead of blocking every page that needs it.
 */
export async function getStorefrontMarkets(): Promise<{ data: Market[] }> {
  const result = await cachedListMarkets({
    country: getDefaultCountry(),
    locale: resolveSupportedLocale(getDefaultLocale()) ?? DEFAULT_LOCALE,
  });
  if (!result) {
    throw new Error("Failed to load storefront markets");
  }
  return result;
}

export async function resolveMarket(country: string) {
  const options = await getLocaleOptions();
  return cachedResolveMarket(country, options);
}

export async function getMarketCountries(marketId: string) {
  const options = await getLocaleOptions();
  return cachedListMarketCountries(marketId, options);
}

/**
 * Resolve the currency for a given country on the server side, using the
 * cached markets list. Returns undefined if the country is not served by
 * any market.
 */
export async function resolveCurrency(
  country: string,
): Promise<string | undefined> {
  try {
    const { data: markets } = await getStorefrontMarkets();
    const iso = country.toLowerCase();
    for (const market of markets) {
      const match =
        market.countries?.some((c) => c.iso.toLowerCase() === iso) ||
        market.country_codes?.some((c) => c.toLowerCase() === iso) ||
        market.country_isos?.some((c) => c.toLowerCase() === iso);
      if (match) return market.currency;
    }
    return undefined;
  } catch {
    return undefined;
  }
}
