import type { DayMacroTotal } from "./types";

/**
 * Food-history trends: helpers shared by the web + mobile history charts.
 *
 * The storage layer returns sparse per-day macro rows (only days with logged
 * food). `buildHistorySeries` fills the gaps so the chart has a continuous,
 * evenly-spaced series, and `historyStats` summarizes a chosen metric.
 */

/** The metric a history chart is currently displaying. */
export type HistoryMetric = "calories" | "protein" | "carbs" | "fat";

/** Selectable metrics in display order, with labels + units. */
export const HISTORY_METRICS: {
  key: HistoryMetric;
  label: string;
  unit: string;
}[] = [
  { key: "calories", label: "Calories", unit: "kcal" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbs", label: "Carbs", unit: "g" },
  { key: "fat", label: "Fat", unit: "g" },
];

const EMPTY = (date: string): DayMacroTotal => ({
  date,
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
});

/**
 * Build a continuous, zero-filled day series for the ordered `days` (e.g. from
 * `lastNDays(30)`), merging in any sparse `rows` returned by the store.
 */
export function buildHistorySeries(
  days: string[],
  rows: DayMacroTotal[]
): DayMacroTotal[] {
  const byDate = new Map(rows.map((r) => [r.date, r]));
  return days.map((date) => byDate.get(date) ?? EMPTY(date));
}

/** A single day's value for the chosen metric. */
export function metricValue(day: DayMacroTotal, metric: HistoryMetric): number {
  return day[metric];
}

export interface HistoryStats {
  /** Average over days that have any logged food (calories > 0). */
  average: number;
  /** Largest single-day value in the series. */
  max: number;
  /** Sum across the whole series. */
  total: number;
  /** Number of days with any logged food. */
  daysLogged: number;
}

/** Summary statistics for one metric across a (zero-filled) history series. */
export function historyStats(
  series: DayMacroTotal[],
  metric: HistoryMetric
): HistoryStats {
  const logged = series.filter((d) => d.calories > 0);
  const total = series.reduce((sum, d) => sum + d[metric], 0);
  const max = series.reduce((m, d) => Math.max(m, d[metric]), 0);
  const loggedSum = logged.reduce((sum, d) => sum + d[metric], 0);
  const average = logged.length ? loggedSum / logged.length : 0;
  return {
    average: Math.round(average),
    max: Math.round(max),
    total: Math.round(total),
    daysLogged: logged.length,
  };
}
