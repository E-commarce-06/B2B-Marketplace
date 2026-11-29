"use client";

import type { Media, Product, Seller, Variant } from "@spree/sdk";
import {
  Boxes,
  CircleCheckBig,
  CircleX,
  Loader2,
  PackageCheck,
  ShoppingBag,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { QuantityPickerField } from "@/components/cart/QuantityPickerField";
import { HiddenPricePrompt } from "@/components/products/HiddenPricePrompt";
import { MediaGallery } from "@/components/products/MediaGallery";
import { ProductCustomFields } from "@/components/products/ProductCustomFields";
import { VariantPicker } from "@/components/products/VariantPicker";
import { Button } from "@/components/ui/button";
import { useCart } from "@/contexts/CartContext";
import { useHiddenPricing } from "@/contexts/HiddenPricingContext";
import { useStore } from "@/contexts/StoreContext";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { trackAddToCart, trackViewItem } from "@/lib/analytics/gtm";
import { strikethroughAmount } from "@/lib/utils/price";
import {
  formatPurchaseUnit,
  getVariantQuantityRules,
} from "@/lib/utils/quantity-rules";

interface ProductDetailsProps {
  product: Product;
  basePath: string;
  /** Marketplace seller to credit under the title; omit to hide the line. */
  seller?: Pick<Seller, "name" | "slug"> | null;
}

export function ProductDetails({
  product,
  basePath,
  seller,
}: ProductDetailsProps) {
  const { addItem } = useCart();
  const { currency } = useStore();
  const t = useTranslations("products");
  const ts = useTranslations("sellers");
  const tw = useTranslations("wholesale");
  const tb = useTranslations("b2b");
  const formatMoney = useFormatMoney();
  // Non-null inside a HiddenPricingProvider (gated B2B guest view):
  // prices and ordering remain masked behind B2B sign-in.
  const hiddenPricing = useHiddenPricing();
  const pricesHidden = hiddenPricing !== null;

  const variants = useMemo(() => {
    return (product.variants || []).filter(Boolean);
  }, [product.variants]);

  const hasVariants = variants.length > 0;
  const optionTypes = product.option_types || [];

  // Initialize with default variant or first available variant
  const [selectedVariant, setSelectedVariant] = useState<Variant | null>(() => {
    if (product.default_variant) {
      return product.default_variant;
    }
    if (hasVariants) {
      return variants.find((v) => v.purchasable) || variants[0];
    }
    return product.default_variant || null;
  });

  const quantityRules = useMemo(
    () =>
      getVariantQuantityRules(
        selectedVariant ?? product.default_variant,
        product.custom_fields,
      ),
    [selectedVariant, product.default_variant, product.custom_fields],
  );

  const [quantity, setQuantity] = useState(() => quantityRules.minQty);
  const [loading, setLoading] = useState(false);

  const handleVariantChange = (variant: Variant | null) => {
    setSelectedVariant(variant);
    const nextRules = getVariantQuantityRules(variant, product.custom_fields);
    setQuantity(nextRules.minQty);
  };

  // Track product view (analytics - client-only side effect)
  useEffect(() => {
    trackViewItem(product, currency);
  }, [product, currency]);

  const galleryImages = useMemo((): Media[] => {
    return product.media || [];
  }, [product.media]);

  const variantImageIndex = useMemo((): number | null => {
    if (!selectedVariant) return null;
    const index = galleryImages.findIndex((m) =>
      m.variant_ids.includes(selectedVariant.id),
    );
    return index >= 0 ? index : null;
  }, [selectedVariant, galleryImages]);

  const price = selectedVariant?.price ?? product.price;
  const originalPrice =
    selectedVariant?.original_price ?? product.original_price;
  const displayPrice =
    !pricesHidden && price
      ? formatMoney(price.amount, price.currency, { unitPrice: true })
      : null;
  const struckAmount = !pricesHidden
    ? strikethroughAmount(price, originalPrice)
    : null;
  const onSale = struckAmount !== null;
  const strikethroughPrice =
    !pricesHidden && price && struckAmount
      ? formatMoney(struckAmount, price.currency, { unitPrice: true })
      : null;

  const estimatedBatchTotal =
    !pricesHidden && price?.amount
      ? formatMoney(
          String(Number.parseFloat(price.amount) * quantity),
          price.currency,
        )
      : null;

  const sku = selectedVariant?.sku ?? product.default_variant?.sku;

  // Purchasability
  const isPurchasable = hasVariants
    ? (selectedVariant?.purchasable ?? false)
    : (product.purchasable ?? false);

  const inStock = hasVariants
    ? (selectedVariant?.in_stock ?? false)
    : (product.in_stock ?? false);

  const minUnitLabel = formatPurchaseUnit(
    quantityRules.purchaseUnit,
    quantityRules.minQty,
  );
  const stepUnitLabel = formatPurchaseUnit(
    quantityRules.purchaseUnit,
    quantityRules.step,
  );
  const selectedUnitLabel = formatPurchaseUnit(
    quantityRules.purchaseUnit,
    quantity,
  );

  const handleAddToCart = async () => {
    const variantId =
      selectedVariant?.id ||
      product.default_variant?.id ||
      product.default_variant_id;
    if (!variantId) {
      throw new Error("No variant selected");
    }

    setLoading(true);
    await addItem(variantId, quantity);
    setLoading(false);
    trackAddToCart(product, selectedVariant, quantity, currency);
  };

  return (
    <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        {/* Media Gallery */}
        <div>
          <MediaGallery
            images={galleryImages}
            productName={product.name}
            activeIndex={variantImageIndex}
          />
        </div>

        {/* Product Info */}
        <div>
          <h1 className="text-3xl font-bold text-[#0B2D6B]">{product.name}</h1>
          {seller && (
            <p className="mt-1.5 text-sm text-gray-600">
              {ts.rich("soldBy", {
                name: seller.name,
                link: (chunks) => (
                  <Link
                    href={`${basePath}/sellers/${seller.slug}`}
                    className="font-semibold text-[#0B2D6B] underline-offset-4 hover:text-[#FF8C00] hover:underline"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </p>
          )}

          {/* Price */}
          <div className="mt-4 flex flex-wrap items-baseline gap-3">
            {displayPrice ? (
              <>
                <span className="text-3xl font-bold text-gray-900">
                  {displayPrice}
                </span>
                {quantityRules.purchaseUnit !== "unit" && (
                  <span className="text-sm font-medium text-gray-500">
                    / {quantityRules.purchaseUnit}
                  </span>
                )}
              </>
            ) : (
              <HiddenPricePrompt className="inline-flex items-center gap-1.5 text-base font-semibold text-[#0B2D6B] underline underline-offset-4 hover:text-[#FF8C00]" />
            )}
            {onSale && strikethroughPrice && (
              <>
                <span className="text-xl text-gray-500 line-through">
                  {strikethroughPrice}
                </span>
                <span className="bg-[#FF8C00]/15 text-[#B45309] text-xs font-semibold px-2.5 py-0.5 rounded">
                  {t("sale")}
                </span>
              </>
            )}
          </div>

          {/* Stock Status */}
          <div className="mt-4">
            {inStock && (isPurchasable || pricesHidden) ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-green-700">
                <CircleCheckBig className="w-4 h-4" />
                {t("inStock")}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-red-600">
                <CircleX className="w-4 h-4" />
                {t("outOfStock")}
              </span>
            )}
          </div>

          {/* B2B Minimum Order & Batch Packaging Panel */}
          {quantityRules.isBatchControlled && (
            <div className="mt-6 rounded-xl border border-[#E5E7EB] bg-slate-50 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0B2D6B]">
                <Boxes className="h-4 w-4 text-[#FF8C00]" />
                {tb("batchSpecHeading")}
              </div>
              <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-gray-500">{tb("moqLabel")}</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-gray-900">
                    {quantityRules.minQty} {minUnitLabel}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-gray-500">
                    {tb("orderStepLabel")}
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-gray-900">
                    +{quantityRules.step} {stepUnitLabel}
                  </dd>
                </div>
                {quantityRules.unitsPerCarton && (
                  <div>
                    <dt className="text-xs text-gray-500">
                      {tb("packagingLabel")}
                    </dt>
                    <dd className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-gray-900">
                      <PackageCheck className="h-3.5 w-3.5 text-[#0B2D6B]" />
                      {tb("unitsPerUnit", {
                        count: quantityRules.unitsPerCarton,
                        unit: quantityRules.purchaseUnit,
                      })}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )}

          {/* Variant Picker */}
          {hasVariants && optionTypes.length > 0 && (
            <div className="mt-6">
              <VariantPicker
                variants={variants}
                optionTypes={optionTypes}
                selectedVariant={selectedVariant}
                onVariantChange={handleVariantChange}
              />
            </div>
          )}

          {/* Quantity & Add to Cart */}
          <div className="mt-8">
            {pricesHidden ? (
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  asChild
                  size="lg"
                  className="bg-[#0B2D6B] text-white hover:bg-[#092457]"
                >
                  <Link href={hiddenPricing.signInHref}>
                    {tw("hiddenPrice.signInToOrder")}
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="border-[#FF8C00] text-[#FF8C00] hover:bg-[#FF8C00] hover:text-white"
                >
                  <Link href={`${basePath}/account/register`}>
                    {tb("registerBusiness")}
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2.5">
                    <QuantityPickerField
                      quantity={quantity}
                      min={quantityRules.minQty}
                      step={quantityRules.step}
                      onQuantityChange={setQuantity}
                      size="lg"
                    />
                    {quantityRules.purchaseUnit !== "unit" && (
                      <span className="text-sm font-medium text-gray-700">
                        {selectedUnitLabel}
                      </span>
                    )}
                  </div>

                  {/* Add to Cart Button */}
                  <Button
                    size="lg"
                    onClick={handleAddToCart}
                    disabled={loading || !isPurchasable}
                    className="bg-[#0B2D6B] text-white hover:bg-[#092457]"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="animate-spin h-5 w-5" />
                        {t("adding")}
                      </>
                    ) : isPurchasable ? (
                      <>
                        <ShoppingBag className="w-5 h-5" />
                        {t("addToCart")}
                      </>
                    ) : (
                      t("outOfStock")
                    )}
                  </Button>
                </div>

                {estimatedBatchTotal && quantity > 1 && (
                  <p className="text-sm text-gray-600">
                    {tb("estimatedLineTotal", {
                      quantity,
                      unit: selectedUnitLabel,
                      total: estimatedBatchTotal,
                    })}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Description */}
          {product.description_html && (
            <div className="mt-10 border-t border-[#E5E7EB] pt-8">
              <h2 className="text-lg font-medium text-gray-900 mb-4">
                {t("description")}
              </h2>
              {/* Description is admin-authored HTML from the Spree CMS backend (trusted source) */}
              <div
                className="text-gray-600 prose prose-sm max-w-none"
                dangerouslySetInnerHTML={{
                  __html: product.description_html,
                }}
              />
            </div>
          )}

          {/* Custom Fields */}
          <ProductCustomFields customFields={product.custom_fields} />

          {/* Product Details */}
          <div className="mt-8 border-t border-[#E5E7EB] pt-8">
            <h2 className="text-lg font-medium text-gray-900 mb-4">
              {t("details")}
            </h2>
            <dl className="space-y-3">
              {sku && (
                <div className="flex">
                  <dt className="w-32 text-gray-500 text-sm">{t("sku")}</dt>
                  <dd className="text-gray-900 text-sm font-mono">{sku}</dd>
                </div>
              )}
              {selectedVariant?.options_text && (
                <div className="flex">
                  <dt className="w-32 text-gray-500 text-sm">{t("options")}</dt>
                  <dd className="text-gray-900 text-sm">
                    {selectedVariant.options_text}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
