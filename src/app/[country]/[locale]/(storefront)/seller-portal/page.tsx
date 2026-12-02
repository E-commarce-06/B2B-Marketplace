import type { Metadata } from "next";
import { Suspense } from "react";
import { resolveCurrency } from "@/lib/data/markets";
import { getSellerSession } from "@/lib/data/seller-portal";
import { SellerPortalClient } from "./SellerPortalClient";

export const metadata: Metadata = {
  title: "Supplier Portal",
  description:
    "Sign in as an approved HULUM B2B supplier to manage products, batch minimum order quantities, and listings.",
};

interface SellerPortalPageProps {
  params: Promise<{ country: string; locale: string }>;
}

async function SellerPortalLoader({
  country,
  locale,
}: {
  country: string;
  locale: string;
}) {
  const basePath = `/${country}/${locale}`;
  const [session, currency] = await Promise.all([
    getSellerSession(),
    resolveCurrency(country),
  ]);

  if (!session.authenticated) {
    return (
      <SellerPortalClient
        basePath={basePath}
        currency={currency ?? "ETB"}
        authenticated={false}
      />
    );
  }

  return (
    <SellerPortalClient
      basePath={basePath}
      currency={currency ?? "ETB"}
      authenticated
      user={session.user}
      sellers={session.sellers}
      activeSellerId={session.activeSellerId}
      stockLocations={session.stockLocations}
      products={session.products}
      onboarding={session.onboarding}
    />
  );
}

export default async function SellerPortalPage({
  params,
}: SellerPortalPageProps) {
  const { country, locale } = await params;

  return (
    <Suspense
      fallback={
        <div className="container mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="h-64 animate-pulse rounded-xl bg-gray-100" />
        </div>
      }
    >
      <SellerPortalLoader country={country} locale={locale} />
    </Suspense>
  );
}
