import type { GroceryItem, MealPlanEntry } from "./types";
import { entryFactor, entryTotals } from "./totals";

/**
 * Aggregate a week's planned meal entries into a consolidated grocery list,
 * one line per food (matched case-insensitively by name). Shared by both apps
 * so the web and mobile grocery lists are always identical.
 */
export function buildGroceryList(entries: MealPlanEntry[]): GroceryItem[] {
  const byName = new Map<string, GroceryItem>();

  for (const entry of entries) {
    const key = entry.food.name.trim().toLowerCase();
    const factor = entryFactor(entry.food, entry.unit, entry.amount); // in servings
    const grams = factor * entry.food.baseGrams;
    const { calories } = entryTotals(entry);

    const existing = byName.get(key);
    if (existing) {
      existing.totalServings += factor;
      existing.totalGrams += grams;
      existing.calories += calories;
      existing.entryCount += 1;
    } else {
      byName.set(key, {
        name: entry.food.name.trim(),
        servingSize: entry.food.servingSize,
        totalServings: factor,
        totalGrams: grams,
        calories,
        entryCount: 1,
      });
    }
  }

  return Array.from(byName.values())
    .map((item) => ({
      ...item,
      totalServings: Math.round(item.totalServings * 100) / 100,
      totalGrams: Math.round(item.totalGrams),
      calories: Math.round(item.calories),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
