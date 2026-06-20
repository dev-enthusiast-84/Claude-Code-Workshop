import { memo, useMemo } from "react";
import { Text, View } from "react-native";
import {
  HISTORY_METRICS,
  loggingStreaks,
  weeklyInsights,
  type DayMacroTotal,
  type HistoryMetric,
} from "@calorie/core";

interface InsightsCardProps {
  /** Per-day macro totals (sparse is fine; the core helpers zero-fill). */
  series: DayMacroTotal[];
}

const LABEL: Record<HistoryMetric, string> = {
  calories: "Calories",
  protein: "Protein",
  carbs: "Carbs",
  fat: "Fat",
};

const UNIT: Record<HistoryMetric, string> = {
  calories: "kcal",
  protein: "g",
  carbs: "g",
  fat: "g",
};

/** Round a metric average for display (calories whole; macros to 0.1 g). */
function fmt(value: number, metric: HistoryMetric): string {
  return metric === "calories"
    ? String(Math.round(value))
    : String(Math.round(value * 10) / 10);
}

/** Directional delta string + an a11y phrasing for a percent change. */
function deltaText(deltaPct: number | null): { glyph: string; label: string } {
  if (deltaPct === null) return { glyph: "new", label: "no prior week to compare" };
  if (deltaPct === 0) return { glyph: "— 0%", label: "no change vs last week" };
  const up = deltaPct > 0;
  const pct = Math.abs(deltaPct);
  return {
    glyph: `${up ? "▲" : "▼"} ${pct}%`,
    label: `${up ? "up" : "down"} ${pct} percent vs last week`,
  };
}

/**
 * Streaks & insights: a logging-streak headline plus a this-week-vs-last-week
 * breakdown per nutrient. Deltas are shown neutrally (no good/bad coloring,
 * since direction is ambiguous across nutrients). Reads from the same 30-day
 * macro series the history chart uses, so it adds no extra I/O.
 */
function InsightsCardImpl({ series }: InsightsCardProps) {
  const streaks = useMemo(() => loggingStreaks(series), [series]);
  const insights = useMemo(() => weeklyInsights(series), [series]);

  const metricLabel = (m: HistoryMetric) =>
    HISTORY_METRICS.find((h) => h.key === m)?.label ?? LABEL[m];
  const metricUnit = (m: HistoryMetric) =>
    HISTORY_METRICS.find((h) => h.key === m)?.unit ?? UNIT[m];

  return (
    <View>
      <Text className="text-bodyLg font-bold text-content">
        Streaks &amp; insights
      </Text>

      {/* Streak headline */}
      <View
        className="mt-3 flex-row items-center justify-between rounded-card bg-surface-subtle px-4 py-3"
        accessibilityLabel={
          streaks.current > 0
            ? `Current streak ${streaks.current} ${
                streaks.current === 1 ? "day" : "days"
              }. Longest ${streaks.longest} ${
                streaks.longest === 1 ? "day" : "days"
              }.`
            : "No current streak. Log today to start a streak."
        }
      >
        {streaks.current > 0 ? (
          <>
            <View>
              <Text className="text-display font-extrabold text-content">
                🔥 {streaks.current}-day streak
              </Text>
              <Text className="mt-0.5 text-caption text-content-secondary">
                Keep it going — log something today.
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-micro font-bold uppercase tracking-wide text-content-muted">
                Longest
              </Text>
              <Text className="text-bodyLg font-extrabold text-content">
                {streaks.longest} {streaks.longest === 1 ? "day" : "days"}
              </Text>
            </View>
          </>
        ) : (
          <View>
            <Text className="text-bodyLg font-bold text-content">
              Log today to start a streak
            </Text>
            <Text className="mt-0.5 text-caption text-content-secondary">
              {streaks.longest > 0
                ? `Your best run so far is ${streaks.longest} ${
                    streaks.longest === 1 ? "day" : "days"
                  }.`
                : "A day counts whenever you log any food."}
            </Text>
          </View>
        )}
      </View>

      {/* This week vs last week */}
      <View className="mt-4">
        <Text className="text-caption font-bold uppercase tracking-wide text-content-muted">
          This week vs last week
        </Text>
        <View className="mt-2">
          {insights.map((it, i) => {
            const d = deltaText(it.deltaPct);
            const label = metricLabel(it.metric);
            const unit = metricUnit(it.metric);
            return (
              <View
                key={it.metric}
                className={`flex-row items-center justify-between py-2.5 ${
                  i < insights.length - 1 ? "border-b border-line-subtle" : ""
                }`}
                accessibilityLabel={`${label}: ${fmt(
                  it.thisWeekAvg,
                  it.metric
                )} ${unit} per day, ${d.label}.`}
              >
                <Text className="text-body text-content">{label}</Text>
                <View className="flex-row items-baseline gap-2">
                  <Text className="text-body font-bold text-content">
                    {fmt(it.thisWeekAvg, it.metric)}
                    <Text className="text-caption font-normal text-content-secondary">
                      {" "}
                      {unit}/day
                    </Text>
                  </Text>
                  <Text className="text-caption font-semibold text-content-muted">
                    {d.glyph}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export const InsightsCard = memo(InsightsCardImpl);
