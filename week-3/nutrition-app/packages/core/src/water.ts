/** Hydration tracking helpers (water is logged in milliliters). */

/** Default daily hydration goal (ml) when a user hasn't set one. */
export const DEFAULT_WATER_GOAL_ML = 2000;

/** Quick-add increments offered in the UI (ml). */
export const WATER_INCREMENTS_ML = [250, 500] as const;

/** Clamp a single water entry to a sane, rounded range (0–5000 ml). */
export function normalizeWaterMl(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(Math.max(0, Math.min(5000, n)));
}

/** Clamp/round a daily water goal (250–10000 ml). */
export function normalizeWaterGoal(
  value: unknown,
  fallback = DEFAULT_WATER_GOAL_ML
): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.round(Math.max(250, Math.min(10000, n)));
}

/** Resolve the user's effective water goal (their value, or the default). */
export function resolveWaterGoal(goalMl: number | undefined): number {
  return goalMl && goalMl > 0 ? Math.round(goalMl) : DEFAULT_WATER_GOAL_ML;
}

/** Fraction 0..1 of the daily goal met (clamped). */
export function waterProgress(consumedMl: number, goalMl: number): number {
  if (goalMl <= 0) return 0;
  return Math.max(0, Math.min(1, consumedMl / goalMl));
}

/** Format ml as a friendly liters/ml string, e.g. "1.5 L" or "750 ml". */
export function formatWater(ml: number): string {
  if (ml >= 1000) return `${Math.round(ml / 100) / 10} L`;
  return `${Math.round(ml)} ml`;
}
