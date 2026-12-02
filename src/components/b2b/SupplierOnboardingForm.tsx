"use client";

import { CheckCircle2, CircleAlert, Eye, EyeOff, Factory } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PolicyConsent } from "@/components/policy/PolicyConsent";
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
  registerSupplierCompany,
  type SupplierOnboardingMode,
} from "@/lib/data/seller-portal";

interface SupplierOnboardingFormProps {
  basePath: string;
}

interface SubmittedResult {
  mode: SupplierOnboardingMode;
  sellerId: string;
  invitationId?: string;
  invitationToken?: string;
}

export function SupplierOnboardingForm({
  basePath,
}: SupplierOnboardingFormProps) {
  const t = useTranslations("supplierOnboarding");
  const ta = useTranslations("account");
  const tr = useTranslations("register");

  const [companyName, setCompanyName] = useState("");
  const [businessCategory, setBusinessCategory] = useState("");
  const [tinNumber, setTinNumber] = useState("");
  const [typicalBatchSize, setTypicalBatchSize] = useState("");
  const [contactFirstName, setContactFirstName] = useState("");
  const [contactLastName, setContactLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);
  const [policyConsent, setPolicyConsent] = useState(false);
  const [policyError, setPolicyError] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<SubmittedResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== passwordConfirmation) {
      setError(tr("passwordsDontMatch"));
      return;
    }

    if (password.length < 6) {
      setError(tr("passwordTooShort"));
      return;
    }

    if (!policyConsent) {
      setPolicyError(true);
      setError(ta("policyConsentRequired"));
      return;
    }

    setSubmitting(true);
    try {
      const result = await registerSupplierCompany({
        companyName,
        contactFirstName,
        contactLastName,
        email,
        phone,
        tinNumber,
        businessCategory,
        typicalBatchSize,
        password,
        passwordConfirmation,
      });

      if (result.success) {
        setSubmitted({
          mode: result.mode,
          sellerId: result.sellerId,
          invitationId: result.invitationId,
          invitationToken: result.invitationToken,
        });
      } else {
        setError(result.error);
      }
    } catch {
      setError(tr("unexpectedError"));
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    const acceptInviteHref =
      submitted.invitationId && submitted.invitationToken
        ? `${basePath}/seller-portal/accept-invitation?invitation_id=${encodeURIComponent(submitted.invitationId)}&token=${encodeURIComponent(submitted.invitationToken)}`
        : null;

    const titleKey =
      submitted.mode === "onboarded"
        ? "provisionedTitle"
        : submitted.mode === "invited_existing_account"
          ? "existingAccountTitle"
          : submitted.mode === "invited"
            ? "invitedTitle"
            : "pendingInviteTitle";

    const descriptionKey =
      submitted.mode === "onboarded"
        ? "provisionedDescription"
        : submitted.mode === "invited_existing_account"
          ? "existingAccountDescription"
          : submitted.mode === "invited"
            ? "invitedDescription"
            : "pendingInviteDescription";

    return (
      <Card className="border-[#E5E7EB]">
        <CardContent className="p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-700">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-2xl font-bold text-[#0B2D6B]">
            {t(titleKey)}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-gray-600">
            {t(descriptionKey, { company: companyName, email })}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {acceptInviteHref &&
              (submitted.mode === "invited" ||
                submitted.mode === "invited_existing_account") && (
                <Button
                  asChild
                  className="bg-[#FF8C00] text-white hover:bg-[#E07B00]"
                >
                  <Link href={acceptInviteHref}>
                    {t("acceptInvitationCta")}
                  </Link>
                </Button>
              )}
            <Button
              asChild
              className="bg-[#0B2D6B] text-white hover:bg-[#092457]"
            >
              <Link href={`${basePath}/seller-portal`}>
                {t("openSellerPortal")}
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`${basePath}/products`}>{t("browseCatalog")}</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-[#E5E7EB]">
      <CardHeader>
        <div className="mb-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-[#0B2D6B]/10 px-3 py-1 text-xs font-semibold text-[#0B2D6B]">
          <Factory className="h-3.5 w-3.5 text-[#FF8C00]" />
          {t("badge")}
        </div>
        <CardTitle className="text-xl text-[#0B2D6B]">{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="supplier-company">
                {t("companyNameLabel")}
              </FieldLabel>
              <Input
                id="supplier-company"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                required
                placeholder={t("companyNamePlaceholder")}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="supplier-category">
                {t("businessCategoryLabel")}
              </FieldLabel>
              <Input
                id="supplier-category"
                value={businessCategory}
                onChange={(e) => setBusinessCategory(e.target.value)}
                required
                placeholder={t("businessCategoryPlaceholder")}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="supplier-tin">{t("tinLabel")}</FieldLabel>
              <Input
                id="supplier-tin"
                value={tinNumber}
                onChange={(e) => setTinNumber(e.target.value)}
                placeholder={t("tinPlaceholder")}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="supplier-batch">
                {t("typicalBatchLabel")}
              </FieldLabel>
              <Input
                id="supplier-batch"
                value={typicalBatchSize}
                onChange={(e) => setTypicalBatchSize(e.target.value)}
                placeholder={t("typicalBatchPlaceholder")}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="supplier-first-name">
                {tr("firstName")}
              </FieldLabel>
              <Input
                id="supplier-first-name"
                value={contactFirstName}
                onChange={(e) => setContactFirstName(e.target.value)}
                required
                placeholder={tr("firstNamePlaceholder")}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="supplier-last-name">
                {tr("lastName")}
              </FieldLabel>
              <Input
                id="supplier-last-name"
                value={contactLastName}
                onChange={(e) => setContactLastName(e.target.value)}
                required
                placeholder={tr("lastNamePlaceholder")}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="supplier-email">{ta("email")}</FieldLabel>
              <Input
                id="supplier-email"
                type="email"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="supply@company.et"
              />
              <p className="mt-1 text-xs text-gray-500">
                {t("sameEmailAllowedNote")}
              </p>
            </Field>

            <Field>
              <FieldLabel htmlFor="supplier-phone">
                {t("phoneLabel")}
              </FieldLabel>
              <Input
                id="supplier-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                placeholder="+251 911 000 000"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="supplier-password">
                {ta("password")}
              </FieldLabel>
              <div className="relative">
                <Input
                  id="supplier-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  placeholder="••••••••"
                  className="pr-10"
                />
                <div className="absolute right-1 top-1/2 -translate-y-1/2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={
                      showPassword ? ta("hidePassword") : ta("showPassword")
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </div>
            </Field>

            <Field>
              <FieldLabel htmlFor="supplier-confirm-password">
                {tr("confirmPassword")}
              </FieldLabel>
              <div className="relative">
                <Input
                  id="supplier-confirm-password"
                  type={showConfirm ? "text" : "password"}
                  value={passwordConfirmation}
                  onChange={(e) => setPasswordConfirmation(e.target.value)}
                  required
                  minLength={6}
                  placeholder="••••••••"
                  className="pr-10"
                />
                <div className="absolute right-1 top-1/2 -translate-y-1/2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setShowConfirm(!showConfirm)}
                    aria-label={
                      showConfirm ? ta("hidePassword") : ta("showPassword")
                    }
                  >
                    {showConfirm ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </div>
            </Field>
          </div>

          <PolicyConsent
            checked={policyConsent}
            onCheckedChange={(checked) => {
              setPolicyConsent(checked);
              if (checked) setPolicyError(false);
            }}
            error={policyError}
          />

          <Button
            type="submit"
            disabled={submitting}
            size="lg"
            className="w-full bg-[#FF8C00] text-white font-semibold hover:bg-[#E07B00]"
          >
            {submitting ? t("submitting") : t("submit")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
