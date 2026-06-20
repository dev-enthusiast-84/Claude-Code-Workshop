import type { LogEntry } from "./types";
import { computeTotals, entryTotals } from "./totals";
import { recommendedCalorieGoal } from "./bmi";
import { normalizeGoal } from "./goals";

/** A snapshot of eating habits derived from a window of logged days. */
export interface HealthProfile {
  /** Distinct days with at least one entry. */
  daysLogged: number;
  avgCalories: number;
  avgProtein: number;
  avgCarbs: number;
  avgFat: number;
  /** Macro calorie split as percentages (protein/carbs/fat), summing ~100. */
  macroSplit: { protein: number; carbs: number; fat: number };
  /** Average daily calories vs the goal (positive = over). */
  goalDelta: number;
  /** Plain-language observations about the week. */
  insights: string[];
  /** Most-logged foods by calories contributed. */
  topFoods: { name: string; count: number; calories: number }[];
}

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/**
 * Build a health profile from a window of log entries (e.g. the last 7 days).
 * Pure + shared so web and mobile produce identical profiles.
 */
export function buildHealthProfile(entries: LogEntry[], goal: number): HealthProfile {
  const days = new Set(entries.map((e) => e.logDate));
  const daysLogged = days.size;
  const totals = computeTotals(entries);
  const denom = Math.max(1, daysLogged);

  const avgCalories = Math.round(totals.calories / denom);
  const avgProtein = Math.round(totals.protein / denom);
  const avgCarbs = Math.round(totals.carbs / denom);
  const avgFat = Math.round(totals.fat / denom);

  // Macro split by calories: protein/carbs 4 kcal/g, fat 9 kcal/g.
  const pCal = totals.protein * 4;
  const cCal = totals.carbs * 4;
  const fCal = totals.fat * 9;
  const macroCal = pCal + cCal + fCal;
  const macroSplit = {
    protein: pct(pCal, macroCal),
    carbs: pct(cCal, macroCal),
    fat: pct(fCal, macroCal),
  };

  // Top foods by calories contributed.
  const byFood = new Map<string, { name: string; count: number; calories: number }>();
  for (const e of entries) {
    const key = e.food.name.trim().toLowerCase();
    const cals = entryTotals(e).calories;
    const cur = byFood.get(key);
    if (cur) {
      cur.count += 1;
      cur.calories += cals;
    } else {
      byFood.set(key, { name: e.food.name.trim(), count: 1, calories: cals });
    }
  }
  const topFoods = Array.from(byFood.values())
    .map((f) => ({ ...f, calories: Math.round(f.calories) }))
    .sort((a, b) => b.calories - a.calories)
    .slice(0, 5);

  const goalDelta = avgCalories - goal;

  const insights: string[] = [];
  if (daysLogged === 0) {
    insights.push("No meals logged yet this week — start logging to see your profile.");
  } else {
    if (goalDelta > 200) insights.push(`Averaging ${goalDelta} kcal over your goal.`);
    else if (goalDelta < -200) insights.push(`Averaging ${-goalDelta} kcal under your goal.`);
    else insights.push("Calorie intake is close to your goal — nice consistency.");

    if (macroSplit.protein < 20) insights.push("Protein is on the low side (<20%).");
    if (macroSplit.fat > 40) insights.push("Fat makes up a large share of calories (>40%).");
    if (macroSplit.carbs > 60) insights.push("Carbs are a large share of calories (>60%).");
    if (daysLogged < 4) insights.push("Log more days for a more accurate picture.");
  }

  return {
    daysLogged,
    avgCalories,
    avgProtein,
    avgCarbs,
    avgFat,
    macroSplit,
    goalDelta,
    insights,
    topFoods,
  };
}

/**
 * Suggest a calorie goal from BMI (when height/weight are known) blended with
 * recent intake. If body metrics exist, the BMI-based recommendation leads; we
 * nudge ±10% toward the week's average intake to avoid an abrupt change. With no
 * metrics, fall back to a gentle move from the current goal toward avg intake.
 */
export function recommendGoalFromProfile(
  profile: HealthProfile,
  currentGoal: number,
  heightCm?: number,
  weightKg?: number
): number {
  if (heightCm && weightKg) {
    const bmiGoal = recommendedCalorieGoal(heightCm, weightKg);
    if (profile.daysLogged > 0) {
      const lower = bmiGoal * 0.9;
      const upper = bmiGoal * 1.1;
      const blended = Math.min(upper, Math.max(lower, profile.avgCalories));
      return normalizeGoal(Math.round((bmiGoal + blended) / 2));
    }
    return bmiGoal;
  }
  if (profile.daysLogged > 0) {
    // Move 50% of the way from current goal toward average intake.
    return normalizeGoal(Math.round(currentGoal + (profile.avgCalories - currentGoal) * 0.5));
  }
  return normalizeGoal(currentGoal);
}
