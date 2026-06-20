import type { Food, LogEntry, Totals, Unit } from "./types";

/**
 * Scaling factor for a log entry: number of servings, or grams relative to one serving.
 */
export function entryFactor(food: Pick<Food, "baseGrams">, unit: Unit, amount: number): number {
  if (unit === "gram") {
    return food.baseGrams > 0 ? amount / food.baseGrams : 0;
  }
  return amount;
}

/** The minimal shape needed to scale an entry's macros (a logged or planned entry). */
export type ScalableEntry = Pick<LogEntry, "food" | "unit" | "amount">;

/** Macros (+ micronutrients) contributed by a single entry, scaled by unit/amount. */
export function entryTotals(entry: ScalableEntry): Totals {
  const f = entryFactor(entry.food, entry.unit, entry.amount);
  return {
    calories: entry.food.calories * f,
    protein: entry.food.protein * f,
    carbs: entry.food.carbs * f,
    fat: entry.food.fat * f,
    fiber: (entry.food.fiber ?? 0) * f,
    sugar: (entry.food.sugar ?? 0) * f,
    sodium: (entry.food.sodium ?? 0) * f,
  };
}

/** An all-zero Totals (calories + macros + micronutrients). */
export const EMPTY_TOTALS: Totals = {
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
  sugar: 0,
  sodium: 0,
};

/** Sum of macros (+ micronutrients) across a day's entries. */
export function computeTotals(entries: LogEntry[]): Totals {
  return entries.reduce<Totals>(
    (acc, entry) => {
      const t = entryTotals(entry);
      acc.calories += t.calories;
      acc.protein += t.protein;
      acc.carbs += t.carbs;
      acc.fat += t.fat;
      acc.fiber += t.fiber;
      acc.sugar += t.sugar;
      acc.sodium += t.sodium;
      return acc;
    },
    { ...EMPTY_TOTALS }
  );
}

/** Round to whole calories for display. */
export function roundCalories(n: number): number {
  return Math.round(n);
}

/** Round macros to one decimal for display. */
export function roundMacro(n: number): number {
  return Math.round(n * 10) / 10;
}
