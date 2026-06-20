import { describe, it, expect } from "vitest";
import {
  DEFAULT_MACRO_SPLIT,
  MACRO_KCAL_PER_G,
  defaultMacroTargets,
  hasCustomMacroTargets,
  macroProgress,
  macroProgressForTotals,
  normalizeMacroTarget,
  resolveDefaultMealCategory,
  resolveMacroTargets,
} from "../preferences";
import type { Totals } from "../types";

describe("normalizeMacroTarget", () => {
  it("rounds valid values", () => {
    expect(normalizeMacroTarget(120.6)).toBe(121);
  });
  it("clamps to 0..1000", () => {
    expect(normalizeMacroTarget(5000)).toBe(1000);
    expect(normalizeMacroTarget(-10)).toBe(0);
  });
  it("returns 0 for non-numeric / empty / zero", () => {
    expect(normalizeMacroTarget("")).toBe(0);
    expect(normalizeMacroTarget("abc")).toBe(0);
    expect(normalizeMacroTarget(0)).toBe(0);
    expect(normalizeMacroTarget(undefined)).toBe(0);
  });
});

describe("defaultMacroTargets", () => {
  it("splits a calorie goal by the default macro ratio", () => {
    const t = defaultMacroTargets(2000);
    // protein/carbs: 4 kcal/g, fat: 9 kcal/g
    expect(t.protein).toBe(Math.round((2000 * DEFAULT_MACRO_SPLIT.protein) / MACRO_KCAL_PER_G.protein));
    expect(t.carbs).toBe(Math.round((2000 * DEFAULT_MACRO_SPLIT.carbs) / MACRO_KCAL_PER_G.carbs));
    expect(t.fat).toBe(Math.round((2000 * DEFAULT_MACRO_SPLIT.fat) / MACRO_KCAL_PER_G.fat));
    // 2000 kcal → 150p / 200c / 67f
    expect(t).toEqual({ protein: 150, carbs: 200, fat: 67 });
  });
  it("is all-zero for a non-positive goal", () => {
    expect(defaultMacroTargets(0)).toEqual({ protein: 0, carbs: 0, fat: 0 });
  });
});

describe("resolveMacroTargets", () => {
  it("falls back to defaults when no custom targets set", () => {
    expect(resolveMacroTargets({ dailyCalorieGoal: 2000 })).toEqual(
      defaultMacroTargets(2000)
    );
  });
  it("uses explicit targets where set, defaults elsewhere", () => {
    const r = resolveMacroTargets({
      dailyCalorieGoal: 2000,
      proteinTargetG: 180,
      // carbs/fat unset → default
    });
    expect(r.protein).toBe(180);
    expect(r.carbs).toBe(200);
    expect(r.fat).toBe(67);
  });
  it("treats null/undefined user as an empty-goal default", () => {
    expect(resolveMacroTargets(null)).toEqual({ protein: 0, carbs: 0, fat: 0 });
  });
});

describe("hasCustomMacroTargets", () => {
  it("is false when no targets set", () => {
    expect(hasCustomMacroTargets({})).toBe(false);
    expect(hasCustomMacroTargets(null)).toBe(false);
  });
  it("is true when any target is set", () => {
    expect(hasCustomMacroTargets({ carbsTargetG: 150 })).toBe(true);
  });
});

describe("macroProgress", () => {
  it("is a clamped fraction of the target", () => {
    expect(macroProgress(50, 100)).toBeCloseTo(0.5);
    expect(macroProgress(200, 100)).toBe(1);
    expect(macroProgress(10, 0)).toBe(0);
  });
});

describe("macroProgressForTotals", () => {
  it("computes per-macro progress", () => {
    const totals: Totals = { calories: 0, protein: 75, carbs: 100, fat: 33.5 };
    const p = macroProgressForTotals(totals, { protein: 150, carbs: 200, fat: 67 });
    expect(p.protein).toBeCloseTo(0.5);
    expect(p.carbs).toBeCloseTo(0.5);
    expect(p.fat).toBeCloseTo(0.5);
  });
});

describe("resolveDefaultMealCategory", () => {
  it("uses the saved category when present", () => {
    expect(resolveDefaultMealCategory("dinner", "breakfast")).toBe("dinner");
  });
  it("falls back to the time-of-day guess when unset", () => {
    expect(resolveDefaultMealCategory(undefined, "lunch")).toBe("lunch");
  });
  it("coerces an invalid saved value via toMealCategory", () => {
    // @ts-expect-error — exercising the runtime guard with a bad value
    expect(resolveDefaultMealCategory("brunch", "snack")).toBe("snack");
  });
});
