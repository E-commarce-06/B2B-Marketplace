import type { CustomField } from "@spree/sdk";

export interface VariantQuantityRules {
  /** Minimum quantity required by this variant/catalog (default 1). */
  minQty: number;
  /** Required order increment step (default 1). */
  step: number;
  /** Remainder offset used when minimum is explicitly declared (> 1). */
  offset: number;
  /** Packaging / unit name returned by Spree (`box`, `case`, `carton`, `unit`, etc.). */
  purchaseUnit: string;
  /** Units contained per carton/box when configured on the variant. */
  unitsPerCarton: number | null;
  /** True when the variant carries any batch / MOQ / unit packaging constraint. */
  isBatchControlled: boolean;
}

export interface VariantRuleFields {
  minimum_order_quantity?: number | null;
  order_multiple?: number | null;
  purchase_unit?: string | null;
  units_per_carton?: number | null;
}

/**
 * Mirrors Spree 6's `Spree::QuantityRule` arithmetic so client steppers and
 * typed inputs always align with backend validation.
 * Supports optional `hulum_selling_unit` from product custom fields or metadata
 * layered on top of Spree's `'unit' | 'carton'` `purchase_unit`.
 */
export function getVariantQuantityRules(
  variant?: VariantRuleFields | null,
  extra?:
    | Record<string, unknown>
    | readonly Pick<CustomField, "key" | "value">[]
    | null,
): VariantQuantityRules {
  const rawMin = variant?.minimum_order_quantity ?? 1;
  const rawStep = variant?.order_multiple ?? 1;
  const declaredMin = Math.max(1, Math.floor(rawMin));
  const step = Math.max(1, Math.floor(rawStep));
  const hasExplicitMin = declaredMin > 1;
  const offset = hasExplicitMin ? declaredMin % step : 0;

  // When no explicit minimum is set (`1`) and a multiple > 1 is declared
  // (e.g., sold in packs of 5), the lowest valid orderable quantity is `step`.
  const minQty = hasExplicitMin ? declaredMin : step;
  let customUnit = "";
  if (Array.isArray(extra)) {
    const field = extra.find((f) => f.key === "hulum_selling_unit");
    if (typeof field?.value === "string") customUnit = field.value.trim();
  } else if (
    extra &&
    typeof (extra as Record<string, unknown>).hulum_selling_unit === "string"
  ) {
    customUnit = (
      (extra as Record<string, unknown>).hulum_selling_unit as string
    ).trim();
  }
  const purchaseUnit = customUnit || variant?.purchase_unit?.trim() || "unit";
  const unitsPerCarton =
    variant?.units_per_carton != null && variant.units_per_carton > 0
      ? variant.units_per_carton
      : null;

  return {
    minQty,
    step,
    offset,
    purchaseUnit,
    unitsPerCarton,
    isBatchControlled:
      minQty > 1 ||
      step > 1 ||
      purchaseUnit !== "unit" ||
      unitsPerCarton !== null,
  };
}

export function isValidBatchQuantity(
  quantity: number,
  rules: Pick<VariantQuantityRules, "minQty" | "step" | "offset">,
): boolean {
  if (!Number.isFinite(quantity)) return false;
  const qty = Math.floor(quantity);
  if (qty < rules.minQty) return false;
  return (((qty - rules.offset) % rules.step) + rules.step) % rules.step === 0;
}

export function nextValidBatchQuantity(
  quantity: number,
  rules: Pick<VariantQuantityRules, "minQty" | "step" | "offset">,
): number {
  const qty = Math.floor(quantity);
  if (qty <= rules.minQty) return rules.minQty;
  const remainder =
    (((qty - rules.offset) % rules.step) + rules.step) % rules.step;
  return remainder === 0 ? qty : qty + (rules.step - remainder);
}

export function previousValidBatchQuantity(
  quantity: number,
  rules: Pick<VariantQuantityRules, "minQty" | "step" | "offset">,
): number | null {
  const qty = Math.floor(quantity);
  if (qty < rules.minQty) return null;
  const remainder =
    (((qty - rules.offset) % rules.step) + rules.step) % rules.step;
  const candidate = qty - remainder;
  return candidate >= rules.minQty ? candidate : null;
}

/**
 * Clamp and snap any typed/custom quantity to the nearest valid quantity >= minQty.
 */
export function clampToBatchQuantity(
  rawQuantity: number,
  rules: Pick<VariantQuantityRules, "minQty" | "step" | "offset">,
): number {
  const qty = Math.floor(rawQuantity);
  if (Number.isNaN(qty) || qty <= rules.minQty) return rules.minQty;
  if (isValidBatchQuantity(qty, rules)) return qty;

  const prev = previousValidBatchQuantity(qty, rules);
  const next = nextValidBatchQuantity(qty, rules);
  if (prev === null) return next;
  return qty - prev <= next - qty ? prev : next;
}

export function stepBatchQuantity(
  currentQuantity: number,
  direction: 1 | -1,
  rules: Pick<VariantQuantityRules, "minQty" | "step" | "offset">,
): number {
  if (direction === 1) {
    return nextValidBatchQuantity(currentQuantity + rules.step, rules);
  }
  const candidate = previousValidBatchQuantity(
    currentQuantity - rules.step,
    rules,
  );
  return candidate ?? rules.minQty;
}

const IRREGULAR_PLURALS: Record<string, string> = {
  box: "boxes",
  each: "each",
  pair: "pairs",
  dozen: "dozen",
  kg: "kg",
  g: "g",
  l: "L",
  ml: "ml",
};

/**
 * Format a purchase unit label (`box` -> `boxes`, `carton` -> `cartons`, etc.).
 */
export function formatPurchaseUnit(unit: string, quantity = 2): string {
  const clean = unit.trim();
  if (!clean) return quantity === 1 ? "unit" : "units";
  if (quantity === 1) return clean;
  const lower = clean.toLowerCase();
  if (IRREGULAR_PLURALS[lower]) return IRREGULAR_PLURALS[lower];
  if (lower.endsWith("s") || lower.endsWith("x")) return `${clean}es`;
  return `${clean}s`;
}
