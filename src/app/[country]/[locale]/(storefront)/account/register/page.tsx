"use client";

import { Building2, CircleAlert, Eye, EyeOff, Factory } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { SupplierOnboardingForm } from "@/components/b2b/SupplierOnboardingForm";
import { PolicyConsent } from "@/components/policy/PolicyConsent";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { extractBasePath } from "@/lib/utils/path";

export default function RegisterPage() {
  const router = useRouter();
  const pathname = usePathname();
  const basePath = extractBasePath(pathname);
  const t = useTranslations("register");
  const ta = useTranslations("account");
  const { register, isAuthenticated, loading: authLoading } = useAuth();

  const [accountType, setAccountType] = useState<"buyer" | "supplier">("buyer");
  const [companyName, setCompanyName] = useState("");
  const [phone, setPhone] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [showPasswordConfirmation, setShowPasswordConfirmation] =
    useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [policyConsent, setPolicyConsent] = useState(false);
  const [policyError, setPolicyError] = useState(false);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.push(`${basePath}/account`);
    }
  }, [authLoading, isAuthenticated, router, basePath]);

  if (authLoading || isAuthenticated) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== passwordConfirmation) {
      setError(t("passwordsDontMatch"));
      return;
    }

    if (password.length < 6) {
      setError(t("passwordTooShort"));
      return;
    }

    if (!policyConsent) {
      setPolicyError(true);
      setError(ta("policyConsentRequired"));
      document
        .getElementById("policy-consent")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      document.getElementById("policy-consent")?.focus();
      return;
    }

    setSubmitting(true);

    try {
      const result = await register({
        email,
        password,
        password_confirmation: passwordConfirmation,
        ...(firstName && { first_name: firstName }),
        ...(lastName && { last_name: lastName }),
        ...(phone && { phone }),
        ...(companyName.trim() && { company_name: companyName.trim() }),
        terms_of_service: policyConsent,
        ...(companyName.trim() && {
          metadata: {
            company_name: companyName.trim(),
            account_role: "buyer",
            ...(phone.trim() && { contact_phone: phone.trim() }),
          },
        }),
      });
      if (result.success) {
        router.push(`${basePath}/account`);
      } else {
        setError(result.error || t("registrationFailed"));
      }
    } catch {
      setError(t("unexpectedError"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <div className="mb-6 text-center">
        <h1 className="text-3xl font-bold text-[#0B2D6B]">
          {t("createAccount")}
        </h1>
        <p className="mt-2 text-sm text-gray-600">{t("signUpDescription")}</p>

        {/* B2B Account Role Switcher: Buyer Company vs Supplier Company */}
        <div
          role="tablist"
          aria-label={t("accountRoleLabel")}
          className="mt-6 grid grid-cols-2 rounded-xl border border-[#E5E7EB] bg-slate-100 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={accountType === "buyer"}
            onClick={() => setAccountType("buyer")}
            className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-all ${
              accountType === "buyer"
                ? "bg-[#0B2D6B] text-white shadow-xs"
                : "text-gray-600 hover:text-[#0B2D6B]"
            }`}
          >
            <Building2 className="h-4 w-4" />
            {t("buyerTab")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={accountType === "supplier"}
            onClick={() => setAccountType("supplier")}
            className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-all ${
              accountType === "supplier"
                ? "bg-[#FF8C00] text-white shadow-xs"
                : "text-gray-600 hover:text-[#0B2D6B]"
            }`}
          >
            <Factory className="h-4 w-4" />
            {t("supplierTab")}
          </button>
        </div>
      </div>

      {accountType === "supplier" ? (
        <SupplierOnboardingForm basePath={basePath} />
      ) : (
        <Card className="border-[#E5E7EB]">
          <CardHeader className="text-center">
            <CardTitle className="text-[#0B2D6B]">
              {t("buyerCardTitle")}
            </CardTitle>
            <CardDescription>{t("buyerCardSubtitle")}</CardDescription>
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
                  <FieldLabel htmlFor="companyName">
                    {t("companyName")}
                  </FieldLabel>
                  <Input
                    type="text"
                    id="companyName"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    required
                    placeholder={t("companyNamePlaceholder")}
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="phone">{t("phone")}</FieldLabel>
                  <Input
                    type="tel"
                    id="phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    placeholder="+251 911 000 000"
                  />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Field>
                  <FieldLabel htmlFor="firstName">{t("firstName")}</FieldLabel>
                  <Input
                    type="text"
                    id="firstName"
                    autoComplete="given-name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    required
                    placeholder={t("firstNamePlaceholder")}
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="lastName">{t("lastName")}</FieldLabel>
                  <Input
                    type="text"
                    id="lastName"
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    required
                    placeholder={t("lastNamePlaceholder")}
                  />
                </Field>
              </div>

              <Field>
                <FieldLabel htmlFor="email">{ta("email")}</FieldLabel>
                <Input
                  type="email"
                  autoComplete="email"
                  spellCheck={false}
                  id="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder={t("emailPlaceholder")}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="password">{ta("password")}</FieldLabel>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    id="password"
                    autoComplete="new-password"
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
                        <EyeOff className="w-5 h-5" />
                      ) : (
                        <Eye className="w-5 h-5" />
                      )}
                    </Button>
                  </div>
                </div>
              </Field>

              <Field>
                <FieldLabel htmlFor="passwordConfirmation">
                  {t("confirmPassword")}
                </FieldLabel>
                <div className="relative">
                  <Input
                    type={showPasswordConfirmation ? "text" : "password"}
                    id="passwordConfirmation"
                    autoComplete="new-password"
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
                      onClick={() =>
                        setShowPasswordConfirmation(!showPasswordConfirmation)
                      }
                      aria-label={
                        showPasswordConfirmation
                          ? ta("hidePassword")
                          : ta("showPassword")
                      }
                    >
                      {showPasswordConfirmation ? (
                        <EyeOff className="w-5 h-5" />
                      ) : (
                        <Eye className="w-5 h-5" />
                      )}
                    </Button>
                  </div>
                </div>
              </Field>

              <PolicyConsent
                checked={policyConsent}
                onCheckedChange={(checked) => {
                  setPolicyConsent(checked);
                  if (checked) setPolicyError(false);
                }}
                error={policyError}
              />

              <div className="w-full">
                <Button
                  type="submit"
                  disabled={submitting}
                  size="lg"
                  className="w-full bg-[#0B2D6B] text-white hover:bg-[#092457]"
                >
                  {submitting ? t("creatingAccount") : t("createAccount")}
                </Button>
              </div>
            </form>
          </CardContent>

          <CardFooter className="justify-center">
            <p className="text-sm text-muted-foreground">
              {t("alreadyHaveAccount")}{" "}
              <Link
                href={`${basePath}/account`}
                className="text-[#0B2D6B] hover:text-[#FF8C00] font-semibold"
              >
                {t("signIn")}
              </Link>
            </p>
          </CardFooter>
        </Card>
      )}
    </div>
  );
}
