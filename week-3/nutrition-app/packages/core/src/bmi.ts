import { normalizeGoal } from "./goals";

/**
 * BMI + a recommended daily calorie goal.
 *
 * Calorie recommendation uses Mifflin–St Jeor BMR with documented assumptions
 * (we don't collect age/sex/activity): age 30, sex-neutral constant (average of
 * the male +5 / female −161 offsets ⇒ −78), and a light activity factor (1.4).
 * The maintenance estimate is then nudged by BMI category toward a healthy
 * weight: a deficit if overweight/obese, a surplus if underweight.
 */

export type BmiCategory = "underweight" | "normal" | "overweight" | "obese";

export const BMI_CATEGORY_LABELS: Record<BmiCategory, string> = {
  underweight: "Underweight",
  normal: "Healthy",
  overweight: "Overweight",
  obese: "Obese",
};

/** BMI = kg / m². Returns 0 for invalid inputs. */
export function computeBMI(heightCm: number, weightKg: number): number {
  if (!(heightCm > 0) || !(weightKg > 0)) return 0;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

export function bmiCategory(bmi: number): BmiCategory {
  if (bmi < 18.5) return "underweight";
  if (bmi < 25) return "normal";
  if (bmi < 30) return "overweight";
  return "obese";
}

const ACTIVITY_FACTOR = 1.4;
const ASSUMED_AGE = 30;
const SEX_NEUTRAL_OFFSET = -78; // avg of +5 (male) and -161 (female)

/** Mifflin–St Jeor BMR with the documented sex-neutral assumption. */
export function estimateBMR(heightCm: number, weightKg: number): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * ASSUMED_AGE + SEX_NEUTRAL_OFFSET;
}

/**
 * Recommended daily calorie goal from height/weight, nudged by BMI category.
 * Clamped to a sane range via `normalizeGoal`.
 */
export function recommendedCalorieGoal(heightCm: number, weightKg: number): number {
  if (!(heightCm > 0) || !(weightKg > 0)) return normalizeGoal(undefined);
  const maintenance = estimateBMR(heightCm, weightKg) * ACTIVITY_FACTOR;
  const cat = bmiCategory(computeBMI(heightCm, weightKg));
  const adjustment =
    cat === "obese" ? -500 : cat === "overweight" ? -300 : cat === "underweight" ? 300 : 0;
  return normalizeGoal(maintenance + adjustment);
}
