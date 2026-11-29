import { describe, expect, it } from "vitest";
import {
  clampToBatchQuantity,
  formatPurchaseUnit,
  getVariantQuantityRules,
  isValidBatchQuantity,
  stepBatchQuantity,
} from "@/lib/utils/quantity-rules";

describe("quantity-rules", () => {
  it("defaults unrestricted variants to min=1, step=1, unit=unit", () => {
    const rules = getVariantQuantityRules();
    expect(rules).toEqual({
      minQty: 1,
      step: 1,
      offset: 0,
      purchaseUnit: "unit",
      unitsPerCarton: null,
      isBatchControlled: false,
    });
  });

  it("handles A4 batch example: min 100 boxes in steps of 10", () => {
    const rules = getVariantQuantityRules({
      minimum_order_quantity: 100,
      order_multiple: 10,
      purchase_unit: "box",
      units_per_carton: 5,
    });

    expect(rules.minQty).toBe(100);
    expect(rules.step).toBe(10);
    expect(rules.offset).toBe(0);
    expect(rules.purchaseUnit).toBe("box");
    expect(rules.unitsPerCarton).toBe(5);
    expect(rules.isBatchControlled).toBe(true);

    expect(isValidBatchQuantity(100, rules)).toBe(true);
    expect(isValidBatchQuantity(110, rules)).toBe(true);
    expect(isValidBatchQuantity(90, rules)).toBe(false);
    expect(isValidBatchQuantity(105, rules)).toBe(false);

    expect(clampToBatchQuantity(12, rules)).toBe(100);
    expect(clampToBatchQuantity(103, rules)).toBe(100);
    expect(clampToBatchQuantity(107, rules)).toBe(110);

    expect(stepBatchQuantity(100, 1, rules)).toBe(110);
    expect(stepBatchQuantity(110, -1, rules)).toBe(100);
    expect(stepBatchQuantity(100, -1, rules)).toBe(100);
  });

  it("aligns offset steps from declared non-multiple minimums (e.g. min 50, step 24 -> 50, 74, 98)", () => {
    const rules = getVariantQuantityRules({
      minimum_order_quantity: 50,
      order_multiple: 24,
      purchase_unit: "carton",
    });

    expect(rules.offset).toBe(2);
    expect(isValidBatchQuantity(50, rules)).toBe(true);
    expect(isValidBatchQuantity(74, rules)).toBe(true);
    expect(isValidBatchQuantity(60, rules)).toBe(false);
    expect(stepBatchQuantity(50, 1, rules)).toBe(74);
    expect(stepBatchQuantity(74, -1, rules)).toBe(50);
  });

  it("starts at the multiple when minimum_order_quantity is 1 and order_multiple > 1", () => {
    const rules = getVariantQuantityRules({
      minimum_order_quantity: 1,
      order_multiple: 5,
      purchase_unit: "pack",
    });

    expect(rules.minQty).toBe(5);
    expect(rules.offset).toBe(0);
    expect(stepBatchQuantity(5, 1, rules)).toBe(10);
    expect(clampToBatchQuantity(2, rules)).toBe(5);
  });

  it("formats singular and plural packaging units cleanly", () => {
    expect(formatPurchaseUnit("box", 1)).toBe("box");
    expect(formatPurchaseUnit("box", 100)).toBe("boxes");
    expect(formatPurchaseUnit("carton", 20)).toBe("cartons");
    expect(formatPurchaseUnit("pallet", 2)).toBe("pallets");
    expect(formatPurchaseUnit("each", 5)).toBe("each");
  });
});
