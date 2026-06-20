import { describe, it, expect } from "vitest";
import { computeTotals, entryTotals, EMPTY_TOTALS } from "../totals";
import { offProductToItem } from "../barcode";
import { normalizeFood } from "../validation";
import { recipeTotals } from "../recipes";
import type { Food, LogEntry } from "../types";

const food = (over: Partial<Food> = {}): Food => ({
  id: "f1",
  name: "Test",
  servingSize: "1 serving",
  baseGrams: 100,
  calories: 200,
  protein: 10,
  carbs: 20,
  fat: 5,
  fiber: 3,
  sugar: 8,
  sodium: 150,
  isCustom: false,
  ...over,
});

const entry = (over: Partial<LogEntry> = {}): LogEntry => ({
  entryId: "e1",
  logDate: "2026-06-20",
  food: food(),
  unit: "serving",
  amount: 1,
  category: "snack",
  addedAt: "2026-06-20T00:00:00Z",
  ...over,
});

describe("EMPTY_TOTALS", () => {
  it("zeroes macros + micronutrients", () => {
    expect(EMPTY_TOTALS).toEqual({
      calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0,
    });
  });
});

describe("entryTotals / computeTotals — micronutrients", () => {
  it("scales fiber/sugar/sodium by amount", () => {
    const t = entryTotals(entry({ unit: "serving", amount: 2 }));
    expect(t.fiber).toBe(6);
    expect(t.sugar).toBe(16);
    expect(t.sodium).toBe(300);
  });
  it("treats missing micros as 0", () => {
    const t = entryTotals(entry({ food: food({ fiber: undefined, sugar: undefined, sodium: undefined }) }));
    expect(t.fiber).toBe(0);
    expect(t.sugar).toBe(0);
    expect(t.sodium).toBe(0);
  });
  it("sums micros across entries", () => {
    const totals = computeTotals([entry({ entryId: "a" }), entry({ entryId: "b" })]);
    expect(totals.fiber).toBe(6);
    expect(totals.sodium).toBe(300);
  });
});

describe("recipeTotals — micronutrients", () => {
  it("aggregates micros across items", () => {
    const t = recipeTotals([
      { food: food(), servings: 1 },
      { food: food({ fiber: 2, sugar: 0, sodium: 50 }), servings: 2 },
    ]);
    expect(t.fiber).toBe(3 + 4);
    expect(t.sodium).toBe(150 + 100);
  });
});

describe("barcode offProductToItem — micronutrients (OFF sodium g → mg)", () => {
  it("maps per-100g fiber/sugars/sodium", () => {
    const item = offProductToItem("123", {
      product_name: "Cereal",
      nutriments: {
        "energy-kcal_100g": 380,
        fiber_100g: 7,
        sugars_100g: 22,
        sodium_100g: 0.5, // grams → 500 mg
      },
    });
    expect(item).not.toBeNull();
    expect(item!.fiber).toBe(7);
    expect(item!.sugar).toBe(22);
    expect(item!.sodium).toBe(500);
  });
  it("leaves micros undefined when OFF omits them", () => {
    const item = offProductToItem("123", {
      product_name: "Mystery",
      nutriments: { "energy-kcal_100g": 100 },
    });
    expect(item!.fiber).toBeUndefined();
    expect(item!.sodium).toBeUndefined();
  });
});

describe("normalizeFood — micronutrients", () => {
  it("carries valid micros and drops blanks", () => {
    const n = normalizeFood({
      name: "X", servingSize: "1", baseGrams: 100, calories: 1, protein: 0, carbs: 0, fat: 0,
      fiber: 4, sugar: "", sodium: 120,
    } as Partial<Food>);
    expect(n.fiber).toBe(4);
    expect(n.sugar).toBeUndefined();
    expect(n.sodium).toBe(120);
  });
});
