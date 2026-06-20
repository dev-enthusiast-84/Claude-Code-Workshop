/** Default daily calorie target for a new account. */
export const DEFAULT_CALORIE_GOAL = 2000;

export type GoalStatus = "under" | "near" | "over";

/**
 * Progress toward the daily goal.
 * - under: < 85% of goal (green)
 * - near:  85%–105% of goal (amber)
 * - over:  > 105% of goal (red)
 */
export function goalStatus(consumed: number, goal: number): GoalStatus {
  if (goal <= 0) return "under";
  const ratio = consumed / goal;
  if (ratio > 1.05) return "over";
  if (ratio >= 0.85) return "near";
  return "under";
}

/** Fraction 0..1 for a progress bar (clamped). */
export function goalProgress(consumed: number, goal: number): number {
  if (goal <= 0) return 0;
  return Math.max(0, Math.min(1, consumed / goal));
}

/** Calories remaining (negative = over budget). */
export function caloriesRemaining(consumed: number, goal: number): number {
  return Math.round(goal - consumed);
}

/** Semantic color token name per status (maps to the design system). */
export function goalColorToken(status: GoalStatus): "success" | "warning" | "danger" {
  return status === "under" ? "success" : status === "near" ? "warning" : "danger";
}

/** A clamped, sane calorie goal value. */
export function normalizeGoal(value: unknown, fallback = DEFAULT_CALORIE_GOAL): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.round(Math.max(500, Math.min(10000, n)));
}
