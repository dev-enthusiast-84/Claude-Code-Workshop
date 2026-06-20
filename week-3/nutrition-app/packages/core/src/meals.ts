import type { LogEntry, MealCategory } from "./types";

/** Meal categories in display order, with labels + emoji for the UI. */
export const MEAL_CATEGORIES: { id: MealCategory; label: string; emoji: string }[] = [
  { id: "breakfast", label: "Breakfast", emoji: "🌅" },
  { id: "lunch", label: "Lunch", emoji: "🥗" },
  { id: "dinner", label: "Dinner", emoji: "🍽️" },
  { id: "snack", label: "Snack", emoji: "🍎" },
];

const VALID = new Set<MealCategory>(["breakfast", "lunch", "dinner", "snack"]);

/** Coerce an unknown value to a valid MealCategory (defaults to "snack"). */
export function toMealCategory(value: unknown): MealCategory {
  return VALID.has(value as MealCategory) ? (value as MealCategory) : "snack";
}

/** Suggest a category from the current hour (used as a smart default). */
export function defaultCategoryForNow(date: Date = new Date()): MealCategory {
  const h = date.getHours();
  if (h < 11) return "breakfast";
  if (h < 15) return "lunch";
  if (h < 21) return "dinner";
  return "snack";
}

export interface MealGroup {
  category: MealCategory;
  label: string;
  emoji: string;
  entries: LogEntry[];
}

/** Group a day's entries by meal category, in canonical order (incl. empty groups). */
export function groupByCategory(entries: LogEntry[]): MealGroup[] {
  return MEAL_CATEGORIES.map(({ id, label, emoji }) => ({
    category: id,
    label,
    emoji,
    entries: entries.filter((e) => toMealCategory(e.category) === id),
  }));
}
