"use client";

import type { Product } from "@spree/sdk";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { memo } from "react";
import { HiddenPricePrompt } from "@/components/products/HiddenPricePrompt";
import { ProductImage } from "@/components/ui/product-image";
import { useHiddenPricing } from "@/contexts/HiddenPricingContext";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { trackSelectItem } from "@/lib/analytics/gtm";
import { strikethroughAmount } from "@/lib/utils/price";
import {
  formatPurchaseUnit,
  getVariantQuantityRules,
} from "@/lib/utils/quantity-rules";

interface ProductCardProps {
  product: Product;
  basePath?: string;
  categoryId?: string;
  index?: number;
  listId?: string;
  listName?: string;
  fetchPriority?: "high" | "low" | "auto";
  /** Optional currency used for analytics; omit to skip the select_item event. */
  currency?: string;
}

export const ProductCard = memo(function ProductCard({
  product,
  basePath = "",
  categoryId,
  index,
  listId,
  listName,
  fetchPriority,
  currency,
}: ProductCardProps) {
  const t = useTranslations("products");
  const hiddenPricing = useHiddenPricing();
  const imageUrl = product.thumbnail_url || null;

  const formatMoney = useFormatMoney();
  const price = product.price;
  const displayPrice =
    !hiddenPricing && price
      ? formatMoney(price.amount, price.currency, { unitPrice: true })
      : null;
  const struckAmount = !hiddenPricing
    ? strikethroughAmount(price, product.original_price)
    : null;
  const onSale = struckAmount !== null;
  const strikethroughPrice =
    !hiddenPricing && price && struckAmount
      ? formatMoney(struckAmount, price.currency, { unitPrice: true })
      : null;

  const rules = getVariantQuantityRules(
    product.default_variant,
    product.custom_fields,
  );
  const unitLabel = formatPurchaseUnit(rules.purchaseUnit, rules.minQty);

  const handleClick = () => {
    if (index != null && listId && listName && currency) {
      trackSelectItem(product, listId, listName, index, currency);
    }
  };

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white transition-shadow hover:shadow-md">
      {/* Image */}
      <div className="relative aspect-square bg-slate-50 overflow-hidden">
        <ProductImage
          src={imageUrl}
          alt={product.name}
          fill
          className="object-cover group-hover:scale-105 transition-transform duration-300"
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 300px"
          iconClassName="w-16 h-16"
          fetchPriority={fetchPriority}
        />
        {onSale && (
          <span className="absolute top-2.5 left-2.5 rounded bg-[#FF8C00] px-2 py-0.5 text-xs font-semibold text-white">
            {t("sale")}
          </span>
        )}
        {rules.isBatchControlled && (
          <span className="absolute bottom-2.5 left-2.5 rounded-md bg-[#0B2D6B]/95 px-2.5 py-1 text-[11px] font-semibold tracking-tight text-white shadow-sm">
            {t("minOrderBadge", {
              min: rules.minQty,
              unit: unitLabel,
            })}
          </span>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-4">
        {product.seller?.name && (
          <span className="mb-1 truncate text-xs font-medium text-gray-500">
            {product.seller.name}
          </span>
        )}

        <h3 className="text-sm font-semibold text-gray-900 group-hover:text-[#0B2D6B] transition-colors line-clamp-2">
          {/* Stretched link: the ::after overlay keeps the whole card clickable
              without wrapping the content in an <a> — HiddenPricePrompt renders
              its own link, and anchors can't nest. */}
          <Link
            href={`${basePath}/products/${product.slug}${categoryId ? `?category_id=${categoryId}` : ""}`}
            className="after:absolute after:inset-0"
            onClick={handleClick}
          >
            {product.name}
          </Link>
        </h3>

        <div className="mt-2 flex flex-wrap items-baseline gap-1.5">
          {displayPrice ? (
            <>
              <span className="text-lg font-bold text-[#0B2D6B]">
                {displayPrice}
              </span>
              {rules.purchaseUnit !== "unit" && (
                <span className="text-xs font-medium text-gray-500">
                  / {rules.purchaseUnit}
                </span>
              )}
            </>
          ) : (
            // Null or gated price inside HiddenPricingProvider renders the
            // B2B sign-in prompt; outside it stays silent.
            <HiddenPricePrompt />
          )}
          {onSale && strikethroughPrice && (
            <span className="text-sm text-gray-500 line-through">
              {strikethroughPrice}
            </span>
          )}
        </div>

        {rules.isBatchControlled && rules.step > 1 && (
          <p className="mt-1.5 text-xs text-gray-500">
            {t("batchStepHint", {
              step: rules.step,
              unit: formatPurchaseUnit(rules.purchaseUnit, rules.step),
            })}
          </p>
        )}

        {!product.purchasable && (
          <span className="mt-2 text-xs font-medium text-red-600">
            {t("outOfStock")}
          </span>
        )}
      </div>
    </div>
  );
});
