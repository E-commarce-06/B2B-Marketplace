"use client";

import { CheckCircle2, CircleAlert, Factory } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  acceptSellerInvitation,
  type SellerInvitationLookup,
} from "@/lib/data/seller-portal";

interface AcceptInvitationClientProps {
  basePath: string;
  invitationId: string;
  token: string;
  invitation?: SellerInvitationLookup;
  lookupError?: string;
}

export function AcceptInvitationClient({
  basePath,
  invitationId,
  token,
  invitation,
  lookupError,
}: AcceptInvitationClientProps) {
  const t = useTranslations("sellerPortal");
  const tr = useTranslations("register");
  const router = useRouter();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);

  if (lookupError || !invitation) {
    return (
      <div className="container mx-auto max-w-lg px-4 py-14 sm:px-6 lg:px-8">
        <Card className="border-[#E5E7EB]">
          <CardHeader>
            <CardTitle className="text-[#0B2D6B]">
              {t("inviteInvalidTitle")}
            </CardTitle>
            <CardDescription>{t("inviteInvalidSubtitle")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert variant="destructive">
              <CircleAlert />
              <AlertDescription>
                {lookupError || t("inviteInvalidSubtitle")}
              </AlertDescription>
            </Alert>
            <div className="flex flex-wrap gap-3">
              <Button
                asChild
                className="bg-[#0B2D6B] text-white hover:bg-[#092457]"
              >
                <Link href={`${basePath}/seller-portal`}>
                  {t("signInButton")}
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href={`${basePath}/for-sellers`}>
                  {t("applyAsSupplier")}
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (accepted) {
    return (
      <div className="container mx-auto max-w-lg px-4 py-14 sm:px-6 lg:px-8">
        <Card className="border-[#E5E7EB]">
          <CardContent className="p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-700">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h1 className="mt-4 text-2xl font-bold text-[#0B2D6B]">
              {t("inviteAcceptedTitle")}
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              {t("inviteAcceptedDescription", {
                seller: invitation.seller.name,
              })}
            </p>
            <Button
              asChild
              className="mt-6 bg-[#0B2D6B] text-white hover:bg-[#092457]"
            >
              <Link href={`${basePath}/seller-portal`}>
                {t("openPortalDashboard")}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isExistingUser = Boolean(invitation.invitee_exists);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isExistingUser && password !== passwordConfirmation) {
      setError(tr("passwordsDontMatch"));
      return;
    }

    setSubmitting(true);
    try {
      const res = await acceptSellerInvitation({
        invitationId,
        token,
        password,
        ...(!isExistingUser && {
          passwordConfirmation,
          firstName,
          lastName,
        }),
      });

      if (res.success) {
        setAccepted(true);
        router.push(`${basePath}/seller-portal`);
        router.refresh();
      } else {
        setError(res.error);
      }
    } catch {
      setError(tr("unexpectedError"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container mx-auto max-w-lg px-4 py-14 sm:px-6 lg:px-8">
      <Card className="border-[#E5E7EB]">
        <CardHeader>
          <div className="mb-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-[#0B2D6B]/10 px-3 py-1 text-xs font-semibold text-[#0B2D6B]">
            <Factory className="h-3.5 w-3.5 text-[#FF8C00]" />
            {t("badge")}
          </div>
          <CardTitle className="text-xl text-[#0B2D6B]">
            {t("inviteHeading", { seller: invitation.seller.name })}
          </CardTitle>
          <CardDescription>
            {isExistingUser
              ? t("inviteExistingUserHint", { email: invitation.email })
              : t("inviteNewUserHint", { email: invitation.email })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <CircleAlert />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Field>
              <FieldLabel htmlFor="invite-email">{t("emailLabel")}</FieldLabel>
              <Input
                id="invite-email"
                type="email"
                value={invitation.email}
                readOnly
                disabled
              />
            </Field>

            {!isExistingUser && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="invite-first-name">
                    {tr("firstName")}
                  </FieldLabel>
                  <Input
                    id="invite-first-name"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder={tr("firstNamePlaceholder")}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="invite-last-name">
                    {tr("lastName")}
                  </FieldLabel>
                  <Input
                    id="invite-last-name"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder={tr("lastNamePlaceholder")}
                  />
                </Field>
              </div>
            )}

            <Field>
              <FieldLabel htmlFor="invite-password">
                {t("passwordLabel")}
              </FieldLabel>
              <Input
                id="invite-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </Field>

            {!isExistingUser && (
              <Field>
                <FieldLabel htmlFor="invite-password-confirm">
                  {tr("confirmPassword")}
                </FieldLabel>
                <Input
                  id="invite-password-confirm"
                  type="password"
                  required
                  minLength={6}
                  value={passwordConfirmation}
                  onChange={(e) => setPasswordConfirmation(e.target.value)}
                  placeholder="••••••••"
                />
              </Field>
            )}

            <Button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#FF8C00] text-white font-semibold hover:bg-[#E07B00]"
            >
              {submitting ? t("inviteAccepting") : t("inviteAcceptButton")}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
