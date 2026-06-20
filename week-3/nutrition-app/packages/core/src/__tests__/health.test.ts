import { describe, it, expect } from "vitest";
import { buildHealthProfile, recommendGoalFromProfile } from "../health";
import type { Food, LogEntry, MealCategory } from "../types";

function food(p: Partial<Food> = {}): Food {
  return {
    id: "f", name: "Food", servingSize: "1", baseGrams: 100,
    calories: 200, protein: 10, carbs: 20, fat: 8, isCustom: false, ...p,
  };
}
function entry(date: string, f: Food, amount = 1): LogEntry {
  return {
    entryId: Math.random().toString(), logDate: date, food: f,
    unit: "serving", amount, category: "lunch" as MealCategory, addedAt: new Date().toISOString(),
  };
}

describe("buildHealthProfile", () => {
  it("empty → zeros + a prompt insight", () => {
    const p = buildHealthProfile([], 2000);
    expect(p.daysLogged).toBe(0);
    expect(p.avgCalories).toBe(0);
    expect(p.insights[0]).toMatch(/No meals logged/);
  });

  it("aggregates across days + computes macro split + top foods", () => {
    const chicken = food({ name: "Chicken", calories: 300, protein: 40, carbs: 0, fat: 8 });
    const rice = food({ name: "Rice", calories: 200, protein: 4, carbs: 44, fat: 1 });
    const entries = [
      entry("2026-06-18", chicken), entry("2026-06-18", rice),
      entry("2026-06-19", chicken),
    ];
    const p = buildHealthProfile(entries, 2000);
    expect(p.daysLogged).toBe(2);
    expect(p.avgCalories).toBeGreaterThan(0);
    expect(p.macroSplit.protein + p.macroSplit.carbs + p.macroSplit.fat).toBeGreaterThan(95);
    expect(p.topFoods[0].name).toBe("Chicken"); // most calories
    expect(p.topFoods.length).toBeLessThanOrEqual(5);
  });

  it("flags over-goal + low protein + few days", () => {
    const fatty = food({ name: "Fries", calories: 1500, protein: 5, carbs: 60, fat: 120 });
    const p = buildHealthProfile([entry("2026-06-18", fatty)], 1000);
    expect(p.goalDelta).toBeGreaterThan(200);
    expect(p.insights.some((i) => /over your goal/.test(i))).toBe(true);
    expect(p.insights.some((i) => /Log more days/.test(i))).toBe(true);
  });

  it("flags under-goal", () => {
    const small = food({ name: "Apple", calories: 80, protein: 0, carbs: 20, fat: 0 });
    const p = buildHealthProfile([entry("2026-06-18", small)], 2000);
    expect(p.insights.some((i) => /under your goal/.test(i))).toBe(true);
  });
});

describe("recommendGoalFromProfile", () => {
  const base = buildHealthProfile([], 2000);
  it("uses BMI rec when metrics present + no logs", () => {
    const g = recommendGoalFromProfile(base, 2000, 180, 80);
    expect(g).toBeGreaterThan(500);
  });
  it("blends with intake when metrics + logs present", () => {
    const f = { ...buildHealthProfile([], 2000), daysLogged: 5, avgCalories: 2600 };
    const g = recommendGoalFromProfile(f, 2000, 180, 80);
    expect(g).toBeGreaterThanOrEqual(500);
    expect(g).toBeLessThanOrEqual(10000);
  });
  it("moves toward intake when no metrics", () => {
    const f = { ...buildHealthProfile([], 2000), daysLogged: 5, avgCalories: 2500 };
    const g = recommendGoalFromProfile(f, 2000);
    expect(g).toBeGreaterThan(2000);
    expect(g).toBeLessThan(2500);
  });
  it("returns current goal when nothing known", () => {
    expect(recommendGoalFromProfile(base, 1800)).toBe(1800);
  });
});
