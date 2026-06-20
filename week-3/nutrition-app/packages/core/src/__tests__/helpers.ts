import type { Food, LogEntry, MealCategory, MealPlanEntry, Unit } from "../types";

export function makeFood(overrides: Partial<Food> = {}): Food {
  return {
    id: "f1",
    name: "Test Food",
    servingSize: "100 g",
    baseGrams: 100,
    calories: 200,
    protein: 10,
    carbs: 20,
    fat: 5,
    isCustom: false,
    ...overrides,
  };
}

export function makeEntry(overrides: Partial<LogEntry> = {}): LogEntry {
  const { food, ...rest } = overrides;
  return {
    entryId: "e1",
    logDate: "2026-06-20",
    food: makeFood(food),
    unit: "serving" as Unit,
    amount: 1,
    category: "snack" as MealCategory,
    addedAt: "2026-06-20T12:00:00.000Z",
    ...rest,
  };
}

export function makePlanEntry(overrides: Partial<MealPlanEntry> = {}): MealPlanEntry {
  const { food, ...rest } = overrides;
  return {
    planId: "p1",
    planDate: "2026-06-20",
    food: makeFood(food),
    unit: "serving" as Unit,
    amount: 1,
    ...rest,
  };
}
