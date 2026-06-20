import { historyStats, type HistoryMetric } from "./history";
import type { DayMacroTotal } from "./types";

/**
 * Logging streaks + week-over-week insights, derived from the same zero-filled
 * day series the history charts use (oldest → newest, ending "today"). Pure and
 * platform-agnostic; the apps already fetch the series, so this adds no I/O.
 */

export interface StreakInfo {
  /** Consecutive logged days ending at (or just before) today. */
  current: number;
  /** Longest consecutive run of logged days anywhere in the series. */
  longest: number;
}

const isLogged = (d: DayMacroTotal | undefined): boolean =>
  !!d && d.calories > 0;

/**
 * Compute current + longest logging streaks. A day "counts" when it has any
 * logged calories. The current streak tolerates an unlogged final day (today
 * may simply not be logged yet) by counting the run ending at yesterday.
 */
export function loggingStreaks(series: DayMacroTotal[]): StreakInfo {
  // Longest run anywhere.
  let longest = 0;
  let run = 0;
  for (const d of series) {
    if (isLogged(d)) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 0;
    }
  }

  // Current run: start from the end, skipping a single unlogged "today".
  let i = series.length - 1;
  if (i >= 0 && !isLogged(series[i])) i -= 1; // today not logged yet — look back
  let current = 0;
  for (; i >= 0 && isLogged(series[i]); i--) current += 1;

  return { current, longest };
}

export interface WeeklyInsight {
  metric: HistoryMetric;
  /** Average over logged days in the most recent 7-day window. */
  thisWeekAvg: number;
  /** Average over logged days in the prior 7-day window. */
  lastWeekAvg: number;
  /** Percent change vs last week (rounded); null when last week had no data. */
  deltaPct: number | null;
}

const METRICS: HistoryMetric[] = ["calories", "protein", "carbs", "fat"];

/**
 * Week-over-week averages + deltas for each metric, using the last 7 days vs the
 * 7 days before that. Averages ignore unlogged days (via `historyStats`).
 */
export function weeklyInsights(series: DayMacroTotal[]): WeeklyInsight[] {
  const thisWeek = series.slice(-7);
  const lastWeek = series.slice(-14, -7);

  return METRICS.map((metric) => {
    const thisWeekAvg = historyStats(thisWeek, metric).average;
    const lastWeekAvg = historyStats(lastWeek, metric).average;
    const deltaPct =
      lastWeekAvg > 0
        ? Math.round(((thisWeekAvg - lastWeekAvg) / lastWeekAvg) * 100)
        : null;
    return { metric, thisWeekAvg, lastWeekAvg, deltaPct };
  });
}
