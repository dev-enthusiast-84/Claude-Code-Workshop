import { toMealCategory } from "./meals";
import type { MealCategory, Totals, User } from "./types";

/**
 * User preferences: custom macro targets + default meal category.
 *
 * Macro targets are stored in grams/day. When a user hasn't set explicit
 * targets, we derive them from the daily calorie goal using a balanced default
 * split, so the macro UI always has something sensible to compare against.
 */

/** Calories per gram for each macro (Atwater factors). */
export const MACRO_KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 } as const;

/** Default share of daily calories per macro (protein 30 / carbs 40 / fat 30). */
export const DEFAULT_MACRO_SPLIT = { protein: 0.3, carbs: 0.4, fat: 0.3 } as const;

export interface MacroTargets {
  protein: number;
  carbs: number;
  fat: number;
}

/** Clamp a single macro-target gram value to a sane, rounded range (0–1000 g). */
export function normalizeMacroTarget(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(Math.max(0, Math.min(1000, n)));
}

/** Derive default macro targets (grams) from a daily calorie goal. */
export function defaultMacroTargets(calorieGoal: number): MacroTargets {
  const goal = Number.isFinite(calorieGoal) && calorieGoal > 0 ? calorieGoal : 0;
  return {
    protein: Math.round((goal * DEFAULT_MACRO_SPLIT.protein) / MACRO_KCAL_PER_G.protein),
    carbs: Math.round((goal * DEFAULT_MACRO_SPLIT.carbs) / MACRO_KCAL_PER_G.carbs),
    fat: Math.round((goal * DEFAULT_MACRO_SPLIT.fat) / MACRO_KCAL_PER_G.fat),
  };
}

/**
 * The macro targets to show for a user: each macro uses the user's explicit
 * target when set (> 0), otherwise the default derived from their calorie goal.
 */
export function resolveMacroTargets(user: Pick<
  User,
  "dailyCalorieGoal" | "proteinTargetG" | "carbsTargetG" | "fatTargetG"
> | null | undefined): MacroTargets {
  const goal = user?.dailyCalorieGoal ?? 0;
  const fallback = defaultMacroTargets(goal);
  const pick = (explicit: number | undefined, def: number) =>
    explicit && explicit > 0 ? Math.round(explicit) : def;
  return {
    protein: pick(user?.proteinTargetG, fallback.protein),
    carbs: pick(user?.carbsTargetG, fallback.carbs),
    fat: pick(user?.fatTargetG, fallback.fat),
  };
}

/** True when the user has set at least one explicit (custom) macro target. */
export function hasCustomMacroTargets(
  user: Pick<User, "proteinTargetG" | "carbsTargetG" | "fatTargetG"> | null | undefined
): boolean {
  return Boolean(
    (user?.proteinTargetG ?? 0) > 0 ||
      (user?.carbsTargetG ?? 0) > 0 ||
      (user?.fatTargetG ?? 0) > 0
  );
}

/** Fraction 0..1 of a macro target met by `consumed` grams (clamped). */
export function macroProgress(consumed: number, target: number): number {
  if (target <= 0) return 0;
  return Math.max(0, Math.min(1, consumed / target));
}

/** Per-macro progress fractions for a day's totals against resolved targets. */
export function macroProgressForTotals(totals: Totals, targets: MacroTargets) {
  return {
    protein: macroProgress(totals.protein, targets.protein),
    carbs: macroProgress(totals.carbs, targets.carbs),
    fat: macroProgress(totals.fat, targets.fat),
  };
}

/**
 * Resolve the meal category to preselect when adding food: the user's saved
 * default when valid, else the caller-provided time-of-day guess.
 */
export function resolveDefaultMealCategory(
  saved: MealCategory | undefined,
  timeOfDayGuess: MealCategory
): MealCategory {
  return saved ? toMealCategory(saved) : timeOfDayGuess;
}
