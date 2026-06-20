import { describe, it, expect } from "vitest";
import {
  KJ_PER_KCAL,
  energyValue,
  formatEnergy,
  kcalToKj,
  normalizeEnergyUnit,
} from "../energy";
import {
  DEFAULT_WATER_GOAL_ML,
  formatWater,
  normalizeWaterGoal,
  normalizeWaterMl,
  resolveWaterGoal,
  waterProgress,
} from "../water";
import {
  normalizeRecipe,
  normalizeServings,
  recipeTotals,
  validateRecipe,
} from "../recipes";
import type { Food, RecipeItem } from "../types";

const food = (over: Partial<Food> = {}): Food => ({
  id: "f1",
  name: "Test",
  servingSize: "1 serving",
  baseGrams: 100,
  calories: 200,
  protein: 10,
  carbs: 20,
  fat: 5,
  isCustom: false,
  ...over,
});

describe("energy", () => {
  it("normalizes the unit", () => {
    expect(normalizeEnergyUnit("kJ")).toBe("kJ");
    expect(normalizeEnergyUnit("kcal")).toBe("kcal");
    expect(normalizeEnergyUnit("junk")).toBe("kcal");
  });
  it("converts kcal → kJ", () => {
    expect(kcalToKj(100)).toBeCloseTo(418.4);
    expect(energyValue(100, "kJ")).toBe(Math.round(100 * KJ_PER_KCAL));
    expect(energyValue(100, "kcal")).toBe(100);
  });
  it("formats with the unit label", () => {
    expect(formatEnergy(450, "kcal")).toBe("450 kcal");
    expect(formatEnergy(1000, "kJ")).toBe("4,184 kJ");
  });
});

describe("water", () => {
  it("normalizes ml + goal with clamping", () => {
    expect(normalizeWaterMl(250)).toBe(250);
    expect(normalizeWaterMl(-5)).toBe(0);
    expect(normalizeWaterMl(99999)).toBe(5000);
    expect(normalizeWaterGoal(0)).toBe(DEFAULT_WATER_GOAL_ML);
    expect(normalizeWaterGoal(50)).toBe(250);
  });
  it("resolves goal + progress", () => {
    expect(resolveWaterGoal(undefined)).toBe(DEFAULT_WATER_GOAL_ML);
    expect(resolveWaterGoal(3000)).toBe(3000);
    expect(waterProgress(1000, 2000)).toBeCloseTo(0.5);
    expect(waterProgress(3000, 2000)).toBe(1);
  });
  it("formats ml ↔ liters", () => {
    expect(formatWater(750)).toBe("750 ml");
    expect(formatWater(1500)).toBe("1.5 L");
  });
});

describe("recipes", () => {
  const items: RecipeItem[] = [
    { food: food(), servings: 2 }, // 400 kcal, 20p, 40c, 10f
    { food: food({ calories: 100, protein: 0, carbs: 25, fat: 0 }), servings: 1 },
  ];

  it("sums totals across items × servings", () => {
    const t = recipeTotals(items);
    expect(t.calories).toBe(500);
    expect(t.protein).toBe(20);
    expect(t.carbs).toBe(65);
    expect(t.fat).toBe(10);
  });

  it("normalizes servings (clamped, rounded)", () => {
    expect(normalizeServings(0)).toBe(1);
    expect(normalizeServings(2.567)).toBe(2.57);
    expect(normalizeServings(500)).toBe(99);
  });

  it("validates name + at least one item", () => {
    expect(validateRecipe({ name: "", items }).ok).toBe(false);
    expect(validateRecipe({ name: "Bowl", items: [] }).ok).toBe(false);
    expect(validateRecipe({ name: "Bowl", items }).ok).toBe(true);
  });

  it("normalizes a recipe (trim + clamp)", () => {
    const out = normalizeRecipe({ name: "  Bowl  ", items: [{ food: food(), servings: 0 }] });
    expect(out.name).toBe("Bowl");
    expect(out.items[0].servings).toBe(1);
  });
});
