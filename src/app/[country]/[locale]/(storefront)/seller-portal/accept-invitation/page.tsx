import type { Metadata } from "next";
import { Suspense } from "react";
import { lookupSellerInvitation } from "@/lib/data/seller-portal";
import { AcceptInvitationClient } from "./AcceptInvitationClient";

export const metadata: Metadata = {
  title: "Accept Supplier Invitation",
  description:
    "Activate your HULUM B2B Supplier Portal access using your supplier invitation link.",
};

interface AcceptInvitationPageProps {
  params: Promise<{ country: string; locale: string }>;
  searchParams: Promise<{
    invitation_id?: string;
    id?: string;
    token?: string;
  }>;
}

async function AcceptInvitationLoader({
  country,
  locale,
  searchParams,
}: {
  country: string;
  locale: string;
  searchParams: Promise<{
    invitation_id?: string;
    id?: string;
    token?: string;
  }>;
}) {
  const basePath = `/${country}/${locale}`;
  const resolved = await searchParams;
  const invitationId =
    resolved.invitation_id?.trim() || resolved.id?.trim() || "";
  const token = resolved.token?.trim() || "";

  if (!invitationId || !token) {
    return (
      <AcceptInvitationClient
        basePath={basePath}
        invitationId={invitationId}
        token={token}
        lookupError="This invitation link is incomplete or invalid. Please check your invitation email or request a new link."
      />
    );
  }

  const lookup = await lookupSellerInvitation(invitationId, token);
  if (!lookup.success) {
    return (
      <AcceptInvitationClient
        basePath={basePath}
        invitationId={invitationId}
        token={token}
        lookupError={lookup.error}
      />
    );
  }

  return (
    <AcceptInvitationClient
      basePath={basePath}
      invitationId={invitationId}
      token={token}
      invitation={lookup.invitation}
    />
  );
}

export default async function AcceptInvitationPage({
  params,
  searchParams,
}: AcceptInvitationPageProps) {
  const { country, locale } = await params;

  return (
    <Suspense
      fallback={
        <div className="container mx-auto max-w-lg px-4 py-14 sm:px-6 lg:px-8">
          <div className="h-64 animate-pulse rounded-xl bg-gray-100" />
        </div>
      }
    >
      <AcceptInvitationLoader
        country={country}
        locale={locale}
        searchParams={searchParams}
      />
    </Suspense>
  );
}
