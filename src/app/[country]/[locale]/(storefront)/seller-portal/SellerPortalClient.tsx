"use client";

import {
  Boxes,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  Factory,
  LogOut,
  Plus,
  Send,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
  createSellerProduct,
  type SellerOnboardingStatus,
  type SellerPortalOrg,
  type SellerPortalProduct,
  type SellerPortalUser,
  type SellerStockLocation,
  selectSellerOrg,
  sellerLogin,
  sellerLogout,
  submitSellerOnboardingForReview,
  submitSellerProduct,
} from "@/lib/data/seller-portal";
import {
  formatPurchaseUnit,
  getVariantQuantityRules,
} from "@/lib/utils/quantity-rules";

interface SellerPortalClientProps {
  basePath: string;
  currency: string;
  authenticated: boolean;
  user?: SellerPortalUser;
  sellers?: SellerPortalOrg[];
  activeSellerId?: string;
  stockLocations?: SellerStockLocation[];
  products?: SellerPortalProduct[];
  onboarding?: SellerOnboardingStatus | null;
}

export function SellerPortalClient({
  basePath,
  currency,
  authenticated,
  user,
  sellers = [],
  activeSellerId = "",
  stockLocations = [],
  products = [],
  onboarding = null,
}: SellerPortalClientProps) {
  const t = useTranslations("sellerPortal");
  const router = useRouter();

  // Sign-in state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Create product form state
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [minQty, setMinQty] = useState("100");
  const [orderStep, setOrderStep] = useState("10");
  const [purchaseUnit, setPurchaseUnit] = useState<"unit" | "carton">("carton");
  const [unitsPerCarton, setUnitsPerCarton] = useState("5");
  const [customUnitLabel, setCustomUnitLabel] = useState("box");
  const [stockCount, setStockCount] = useState("500");
  const [stockLocationId, setStockLocationId] = useState(
    stockLocations[0]?.id ?? "",
  );
  const [submitForReview, setSubmitForReview] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewMessage, setReviewMessage] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    const res = await sellerLogin(email, password);
    setAuthLoading(false);
    if (res.success) {
      router.refresh();
    } else {
      setAuthError(res.error);
    }
  };

  const handleLogout = async () => {
    await sellerLogout();
    router.refresh();
  };

  const handleSelectOrg = async (sellerId: string) => {
    await selectSellerOrg(sellerId);
    router.refresh();
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreateSuccess(null);
    setCreating(true);

    const res = await createSellerProduct({
      name,
      sku,
      description,
      price,
      currency,
      minimumOrderQuantity: Number.parseInt(minQty, 10) || 1,
      orderMultiple: Number.parseInt(orderStep, 10) || 1,
      purchaseUnit,
      unitsPerCarton: unitsPerCarton
        ? Number.parseInt(unitsPerCarton, 10)
        : undefined,
      customUnitLabel,
      stockLocationId: stockLocationId || undefined,
      stockCount: stockCount ? Number.parseInt(stockCount, 10) : undefined,
      submitForReview,
    });

    setCreating(false);
    if (res.success) {
      setCreateSuccess(
        res.submitted
          ? t("createdAndSubmitted", { name: res.product.name })
          : t("createdDraft", { name: res.product.name }),
      );
      setName("");
      setSku("");
      setDescription("");
      setPrice("");
      router.refresh();
    } else {
      setCreateError(res.error);
    }
  };

  const handleSubmitDraft = async (productId: string) => {
    await submitSellerProduct(productId);
    router.refresh();
  };

  const handleSubmitOnboarding = async () => {
    setReviewError(null);
    setReviewMessage(null);
    setReviewSubmitting(true);
    const res = await submitSellerOnboardingForReview();
    setReviewSubmitting(false);
    if (res.success) {
      setReviewMessage(t("onboardingSubmitted"));
      router.refresh();
    } else {
      setReviewError(res.error);
    }
  };

  if (!authenticated) {
    return (
      <div className="container mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-[#0B2D6B] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white">
              <Factory className="h-3.5 w-3.5 text-[#FF8C00]" />
              {t("badge")}
            </span>
            <h1 className="mt-4 text-3xl font-bold text-[#0B2D6B]">
              {t("signInTitle")}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-gray-600">
              {t("signInDescription")}
            </p>
            <div className="mt-6 rounded-xl border border-[#E5E7EB] bg-slate-50 p-4 text-xs text-gray-600 space-y-2">
              <p className="font-semibold text-[#0B2D6B]">
                {t("newSupplierPrompt")}
              </p>
              <p>{t("separateAccountNotice")}</p>
              <Link
                href={`${basePath}/for-sellers`}
                className="inline-block font-bold text-[#FF8C00] hover:underline"
              >
                {t("applyAsSupplier")} &rarr;
              </Link>
            </div>
          </div>

          <Card className="border-[#E5E7EB]">
            <CardHeader>
              <CardTitle className="text-[#0B2D6B]">{t("loginCard")}</CardTitle>
              <CardDescription>{t("loginCardSubtitle")}</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLogin} className="space-y-4">
                {authError && (
                  <Alert variant="destructive">
                    <CircleAlert />
                    <AlertDescription>{authError}</AlertDescription>
                  </Alert>
                )}
                <Field>
                  <FieldLabel htmlFor="seller-portal-email">
                    {t("emailLabel")}
                  </FieldLabel>
                  <Input
                    id="seller-portal-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="supplier@company.et"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="seller-portal-password">
                    {t("passwordLabel")}
                  </FieldLabel>
                  <Input
                    id="seller-portal-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                </Field>
                <Button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-[#0B2D6B] text-white hover:bg-[#092457]"
                >
                  {authLoading ? t("signingIn") : t("signInButton")}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E7EB] pb-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B2D6B] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white">
            <Factory className="h-3.5 w-3.5 text-[#FF8C00]" />
            {t("badge")}
          </span>
          <h1 className="mt-3 text-3xl font-bold text-[#0B2D6B]">
            {t("dashboardTitle")}
          </h1>
          <p className="mt-1 text-sm text-gray-600">{user?.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {sellers.length > 1 && (
            <select
              aria-label={t("selectSeller")}
              value={activeSellerId}
              onChange={(e) => handleSelectOrg(e.target.value)}
              className="h-9 rounded-md border border-[#E5E7EB] bg-white px-3 text-sm text-[#0B2D6B]"
            >
              {sellers.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          )}
          <Button variant="outline" onClick={handleLogout}>
            <LogOut className="h-4 w-4" />
            {t("signOut")}
          </Button>
        </div>
      </div>

      {onboarding && onboarding.status !== "approved" && (
        <Card className="mb-8 border-[#E5E7EB] bg-slate-50/70">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base text-[#0B2D6B]">
                  <ClipboardCheck className="h-5 w-5 text-[#FF8C00]" />
                  {t("onboardingTitle")}
                </CardTitle>
                <CardDescription>
                  {t("onboardingProgress", {
                    done: onboarding.progress.done,
                    total: onboarding.progress.total,
                  })}
                </CardDescription>
              </div>
              <Badge variant="outline" className="capitalize bg-white">
                {onboarding.status.replaceAll("_", " ")}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {reviewError && (
              <Alert variant="destructive">
                <CircleAlert />
                <AlertDescription>{reviewError}</AlertDescription>
              </Alert>
            )}
            {reviewMessage && (
              <Alert>
                <CheckCircle2 className="text-green-600" />
                <AlertDescription>{reviewMessage}</AlertDescription>
              </Alert>
            )}
            {onboarding.requirements.length > 0 && (
              <div className="grid gap-2 sm:grid-cols-2">
                {onboarding.requirements.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-gray-800">
                      {req.title || req.name || req.kind || req.id}
                    </span>
                    <Badge variant="outline" className="capitalize">
                      {req.status.replaceAll("_", " ")}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
            {onboarding.status !== "ready_for_review" &&
              onboarding.status !== "in_review" && (
                <Button
                  type="button"
                  size="sm"
                  disabled={reviewSubmitting}
                  onClick={handleSubmitOnboarding}
                  className="bg-[#0B2D6B] text-white hover:bg-[#092457]"
                >
                  {reviewSubmitting
                    ? t("submittingOnboarding")
                    : t("submitOnboardingReview")}
                </Button>
              )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Create B2B Product with custom MOQ & Batch Units */}
        <div className="lg:col-span-5">
          <Card className="border-[#E5E7EB]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-[#0B2D6B]">
                <Plus className="h-5 w-5 text-[#FF8C00]" />
                {t("newProductTitle")}
              </CardTitle>
              <CardDescription>{t("newProductDescription")}</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateProduct} className="space-y-4">
                {createError && (
                  <Alert variant="destructive">
                    <CircleAlert />
                    <AlertDescription>{createError}</AlertDescription>
                  </Alert>
                )}
                {createSuccess && (
                  <Alert>
                    <CheckCircle2 className="text-green-600" />
                    <AlertDescription>{createSuccess}</AlertDescription>
                  </Alert>
                )}

                <Field>
                  <FieldLabel htmlFor="prod-name">
                    {t("productNameLabel")}
                  </FieldLabel>
                  <Input
                    id="prod-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="A4 Printing Paper 80gsm"
                  />
                </Field>

                <div className="grid grid-cols-2 gap-3">
                  <Field>
                    <FieldLabel htmlFor="prod-sku">{t("skuLabel")}</FieldLabel>
                    <Input
                      id="prod-sku"
                      required
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      placeholder="HLM-A4-80G"
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="prod-price">
                      {t("unitPriceLabel", { currency })}
                    </FieldLabel>
                    <Input
                      id="prod-price"
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="450.00"
                    />
                  </Field>
                </div>

                {/* B2B Minimum Order & Batch Packaging Controls */}
                <div className="rounded-xl border border-[#E5E7EB] bg-slate-50 p-4 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0B2D6B]">
                    <Boxes className="h-4 w-4 text-[#FF8C00]" />
                    {t("batchRulesHeading")}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Field>
                      <FieldLabel htmlFor="prod-moq">
                        {t("moqLabel")}
                      </FieldLabel>
                      <Input
                        id="prod-moq"
                        type="number"
                        min={1}
                        required
                        value={minQty}
                        onChange={(e) => setMinQty(e.target.value)}
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="prod-step">
                        {t("stepLabel")}
                      </FieldLabel>
                      <Input
                        id="prod-step"
                        type="number"
                        min={1}
                        required
                        value={orderStep}
                        onChange={(e) => setOrderStep(e.target.value)}
                      />
                    </Field>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Field>
                      <FieldLabel htmlFor="prod-purchase-unit">
                        {t("purchaseUnitLabel")}
                      </FieldLabel>
                      <select
                        id="prod-purchase-unit"
                        value={purchaseUnit}
                        onChange={(e) =>
                          setPurchaseUnit(e.target.value as "unit" | "carton")
                        }
                        className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                      >
                        <option value="carton">Carton / Box</option>
                        <option value="unit">Unit</option>
                      </select>
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="prod-custom-unit">
                        {t("sellingUnitLabel")}
                      </FieldLabel>
                      <Input
                        id="prod-custom-unit"
                        value={customUnitLabel}
                        onChange={(e) => setCustomUnitLabel(e.target.value)}
                        placeholder="box, sack, ream, pallet"
                      />
                    </Field>
                  </div>

                  {purchaseUnit === "carton" && (
                    <Field>
                      <FieldLabel htmlFor="prod-units-per-carton">
                        {t("unitsPerCartonLabel")}
                      </FieldLabel>
                      <Input
                        id="prod-units-per-carton"
                        type="number"
                        min={1}
                        required
                        value={unitsPerCarton}
                        onChange={(e) => setUnitsPerCarton(e.target.value)}
                      />
                    </Field>
                  )}
                </div>

                {stockLocations.length > 0 && (
                  <div className="grid grid-cols-2 gap-3">
                    <Field>
                      <FieldLabel htmlFor="prod-location">
                        {t("warehouseLabel")}
                      </FieldLabel>
                      <select
                        id="prod-location"
                        value={stockLocationId}
                        onChange={(e) => setStockLocationId(e.target.value)}
                        className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                      >
                        {stockLocations.map((loc) => (
                          <option key={loc.id} value={loc.id}>
                            {loc.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="prod-stock">
                        {t("initialStockLabel")}
                      </FieldLabel>
                      <Input
                        id="prod-stock"
                        type="number"
                        min={0}
                        value={stockCount}
                        onChange={(e) => setStockCount(e.target.value)}
                      />
                    </Field>
                  </div>
                )}

                <Field>
                  <FieldLabel htmlFor="prod-description">
                    {t("descriptionLabel")}
                  </FieldLabel>
                  <Input
                    id="prod-description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="80gsm virgin wood pulp A4 copy paper, packed in 5-ream boxes."
                  />
                </Field>

                <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={submitForReview}
                    onChange={(e) => setSubmitForReview(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300"
                  />
                  {t("submitImmediately")}
                </label>

                <Button
                  type="submit"
                  disabled={creating}
                  className="w-full bg-[#FF8C00] text-white font-semibold hover:bg-[#E07B00]"
                >
                  {creating ? t("creating") : t("publishProduct")}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Supplier Product Catalog Table */}
        <div className="lg:col-span-7">
          <Card className="border-[#E5E7EB]">
            <CardHeader>
              <CardTitle className="text-[#0B2D6B]">
                {t("catalogTitle", { count: products.length })}
              </CardTitle>
              <CardDescription>{t("catalogSubtitle")}</CardDescription>
            </CardHeader>
            <CardContent>
              {products.length === 0 ? (
                <p className="py-8 text-center text-sm text-gray-500">
                  {t("emptyCatalog")}
                </p>
              ) : (
                <div className="divide-y divide-[#E5E7EB]">
                  {products.map((product) => {
                    const rules = getVariantQuantityRules(
                      product.default_variant,
                      product.metadata,
                    );
                    const unitLabel = formatPurchaseUnit(
                      rules.purchaseUnit,
                      rules.minQty,
                    );
                    return (
                      <div
                        key={product.id}
                        className="flex flex-wrap items-center justify-between gap-4 py-4"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-[#0B2D6B] truncate">
                              {product.name}
                            </p>
                            {product.status && (
                              <Badge variant="outline" className="capitalize">
                                {product.status}
                              </Badge>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-gray-500 font-mono">
                            {product.default_variant?.sku || product.slug} · Min{" "}
                            {rules.minQty} {unitLabel}
                            {rules.step > 1 ? ` · Step ${rules.step}` : ""}
                          </p>
                        </div>

                        <div className="flex items-center gap-3">
                          {product.price?.amount && (
                            <span className="text-sm font-bold text-gray-900">
                              {product.price.currency} {product.price.amount} /{" "}
                              {rules.purchaseUnit}
                            </span>
                          )}
                          {product.status === "draft" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleSubmitDraft(product.id)}
                            >
                              <Send className="h-3.5 w-3.5" />
                              {t("submitReview")}
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
