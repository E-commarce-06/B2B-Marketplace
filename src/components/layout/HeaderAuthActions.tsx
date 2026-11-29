"use client";

import { Building2, User } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";

interface HeaderAuthActionsProps {
  basePath: string;
}

/**
 * Client-side auth actions in the sticky header so Header stays statically
 * prerenderable under `cacheComponents: true` while reflecting live session state.
 */
export function HeaderAuthActions({ basePath }: HeaderAuthActionsProps) {
  const t = useTranslations("header");
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return (
      <div className="hidden lg:flex items-center gap-2">
        <div className="h-9 w-16 rounded-md bg-gray-100 animate-pulse" />
        <div className="h-9 w-24 rounded-md bg-gray-100 animate-pulse" />
      </div>
    );
  }

  if (isAuthenticated) {
    return (
      <div className="hidden md:flex items-center gap-2">
        <Link
          href={`${basePath}/seller-portal`}
          className="hidden lg:inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] px-3 py-1.5 text-xs font-semibold text-[#0B2D6B] transition-colors hover:border-[#0B2D6B] hover:bg-slate-50 whitespace-nowrap"
        >
          <Building2 className="h-3.5 w-3.5 text-[#FF8C00]" />
          {t("sellerPortal")}
        </Link>
        <Button variant="ghost" size="sm" asChild className="text-[#0B2D6B]">
          <Link href={`${basePath}/account`} aria-label={t("account")}>
            <User className="size-4" />
            <span className="hidden xl:inline font-semibold">
              {user?.first_name || t("myAccount")}
            </span>
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <>
      {/* Desktop Login & Register CTAs matching HULUM Brand Board */}
      <div className="hidden lg:flex items-center gap-2">
        <Link
          href={`${basePath}/account`}
          className="px-3 py-1.5 text-sm font-semibold text-[#0B2D6B] hover:text-[#FF8C00] transition-colors whitespace-nowrap"
        >
          {t("login")}
        </Link>
        <Link
          href={`${basePath}/account/register`}
          className="inline-flex h-9 items-center justify-center rounded-md bg-[#FF8C00] px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#E07B00] whitespace-nowrap"
        >
          {t("register")}
        </Link>
      </div>

      {/* Tablet fallback account icon */}
      <div className="hidden md:block lg:hidden">
        <Button variant="ghost" size="icon-lg" asChild>
          <Link href={`${basePath}/account`} aria-label={t("account")}>
            <User className="size-5 text-[#0B2D6B]" />
          </Link>
        </Button>
      </div>
    </>
  );
}
