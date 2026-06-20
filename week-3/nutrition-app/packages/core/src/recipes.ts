import { EMPTY_TOTALS, entryTotals } from "./totals";
import type { NewRecipeInput, Recipe, RecipeItem, Totals } from "./types";

/**
 * Recipes — a named bundle of foods (each with a serving count) that logs as
 * several entries at once. Pure helpers; persistence lives in each platform's
 * store. Item amounts are always in servings (gram-mode foods can still be
 * captured: their `baseGrams` snapshot makes one serving meaningful).
 */

/** Aggregate macro totals for a recipe's items (servings × per-serving macros). */
export function recipeTotals(items: RecipeItem[]): Totals {
  return items.reduce<Totals>(
    (sum, { food, servings }) => {
      const s = entryTotals({ food, unit: "serving", amount: servings });
      return {
        calories: sum.calories + s.calories,
        protein: sum.protein + s.protein,
        carbs: sum.carbs + s.carbs,
        fat: sum.fat + s.fat,
        fiber: sum.fiber + s.fiber,
        sugar: sum.sugar + s.sugar,
        sodium: sum.sodium + s.sodium,
      };
    },
    { ...EMPTY_TOTALS }
  );
}

/** A clamped, sane servings value for a recipe item. */
export function normalizeServings(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 1;
  return Math.round(Math.max(0.25, Math.min(99, n)) * 100) / 100;
}

export interface RecipeValidation {
  ok: boolean;
  error?: string;
}

/** Validate a recipe before saving: needs a name and at least one item. */
export function validateRecipe(input: NewRecipeInput): RecipeValidation {
  const name = input.name?.trim();
  if (!name) return { ok: false, error: "Give your recipe a name." };
  if (!input.items || input.items.length === 0) {
    return { ok: false, error: "Add at least one food to the recipe." };
  }
  return { ok: true };
}

/** Normalize a recipe input (trim name, clamp servings) ahead of persistence. */
export function normalizeRecipe(input: NewRecipeInput): NewRecipeInput {
  return {
    name: input.name.trim(),
    items: input.items.map((it) => ({
      food: it.food,
      servings: normalizeServings(it.servings),
    })),
  };
}

/** Total count of foods (distinct items) in a recipe. */
export function recipeItemCount(recipe: Recipe): number {
  return recipe.items.length;
}
