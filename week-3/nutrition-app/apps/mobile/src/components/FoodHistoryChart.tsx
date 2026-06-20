import { memo, useMemo, useState } from "react";
import { Text, View } from "react-native";
import {
  buildHistorySeries,
  historyStats,
  HISTORY_METRICS,
  lastNDays,
  metricValue,
  monthDayLabel,
  shortLabel,
  type DayMacroTotal,
  type HistoryMetric,
} from "@calorie/core";
import { SegmentedControl, Skeleton } from "@/components/ui";
import { useThemeColors } from "@/theme";

interface FoodHistoryChartProps {
  /** Per-day macro totals (sparse is fine; gaps are zero-filled). */
  series: DayMacroTotal[];
  loading?: boolean;
}

const CHART_HEIGHT = 120;
const RANGE_DAYS = 30;
/** Label only every Nth bar so the axis stays legible at 30 days. */
const LABEL_EVERY = 5;

/** Round a metric value for display (calories whole; macros to 0.1 g). */
function fmt(value: number, metric: HistoryMetric): string {
  return metric === "calories"
    ? String(Math.round(value))
    : String(Math.round(value * 10) / 10);
}

/**
 * View-based 30-day food-history trends chart. A segmented control switches the
 * charted metric (calories / protein / carbs / fat); each bar is a `<View>`
 * scaled to the busiest day and colored by the active metric. A stat row shows
 * the average, days logged, and total. No charting dependency.
 */
function FoodHistoryChartImpl({ series, loading = false }: FoodHistoryChartProps) {
  const themeColors = useThemeColors();
  const [metric, setMetric] = useState<HistoryMetric>("calories");

  // Bar fill color for the active metric.
  const METRIC_COLOR: Record<HistoryMetric, string> = {
    calories: themeColors.brand,
    protein: themeColors.protein,
    carbs: themeColors.carbs,
    fat: themeColors.fat,
  };

  const data = useMemo(
    () => buildHistorySeries(lastNDays(RANGE_DAYS), series),
    [series]
  );
  const stats = useMemo(() => historyStats(data, metric), [data, metric]);

  const active = HISTORY_METRICS.find((m) => m.key === metric);
  const unit = active?.unit ?? "";
  const color = METRIC_COLOR[metric];

  if (loading) {
    return (
      <View accessibilityLabel="Loading food history">
        <Skeleton className="h-8 w-full" />
        <View className="mt-4">
          <Skeleton className="h-32 w-full" />
        </View>
        <Skeleton className="mt-4 h-12 w-full" />
      </View>
    );
  }

  return (
    <View>
      <View className="flex-row items-center justify-between">
        <Text className="text-caption font-bold uppercase tracking-wide text-content-muted">
          Last 30 days
        </Text>
        <Text className="text-caption font-semibold text-content-secondary">
          {stats.daysLogged} {stats.daysLogged === 1 ? "day" : "days"} logged
        </Text>
      </View>

      <View className="mt-3">
        <SegmentedControl
          size="sm"
          value={metric}
          onChange={setMetric}
          accessibilityLabel="Choose which nutrient to chart"
          segments={HISTORY_METRICS.map((m) => ({
            key: m.key,
            label: m.label,
          }))}
        />
      </View>

      {stats.daysLogged === 0 ? (
        <View
          className="mt-5 items-center justify-center rounded-card bg-surface-subtle px-4 py-10"
          accessibilityLabel="No history yet — log some food to see trends"
        >
          <Text className="text-body font-semibold text-content">
            No history yet
          </Text>
          <Text className="mt-1 text-center text-caption text-content-secondary">
            Log some food to see your trends.
          </Text>
        </View>
      ) : (
        <>
          {/* Bars */}
          <View
            className="mt-4 flex-row items-end justify-between"
            style={{ height: CHART_HEIGHT }}
            accessibilityLabel={`${active?.label ?? "Calories"} over the last 30 days`}
          >
            {data.map((d) => {
              const value = metricValue(d, metric);
              const ratio = stats.max > 0 ? value / stats.max : 0;
              const barHeight = Math.max(value > 0 ? 3 : 1, ratio * CHART_HEIGHT);
              return (
                <View key={d.date} className="flex-1 items-center justify-end px-px">
                  <View
                    accessibilityLabel={`${shortLabel(d.date)}: ${fmt(
                      value,
                      metric
                    )} ${unit}`}
                    testID={`food-history-bar-${d.date}`}
                    className="w-full rounded-sm"
                    style={{
                      height: barHeight,
                      backgroundColor: value > 0 ? color : themeColors.line,
                    }}
                  />
                </View>
              );
            })}
          </View>

          {/* Thin axis labels (every ~5th day) */}
          <View className="mt-2 flex-row justify-between">
            {data.map((d, i) => (
              <View key={d.date} className="flex-1 items-center">
                <Text
                  className="text-micro font-medium text-content-muted"
                  numberOfLines={1}
                >
                  {i % LABEL_EVERY === 0 ? monthDayLabel(d.date) : ""}
                </Text>
              </View>
            ))}
          </View>

          {/* Stat row */}
          <View className="mt-4 flex-row rounded-card bg-surface-subtle">
            <View className="flex-1 items-center py-3">
              <Text className="text-bodyLg font-extrabold text-content">
                {fmt(stats.average, metric)}
              </Text>
              <Text className="mt-0.5 text-micro font-semibold uppercase tracking-wide text-content-muted">
                Avg / day
              </Text>
            </View>
            <View className="w-px self-stretch bg-line-subtle" />
            <View className="flex-1 items-center py-3">
              <Text className="text-bodyLg font-extrabold text-content">
                {stats.daysLogged}
              </Text>
              <Text className="mt-0.5 text-micro font-semibold uppercase tracking-wide text-content-muted">
                Days
              </Text>
            </View>
            <View className="w-px self-stretch bg-line-subtle" />
            <View className="flex-1 items-center py-3">
              <Text className="text-bodyLg font-extrabold text-content">
                {fmt(stats.total, metric)}
              </Text>
              <Text className="mt-0.5 text-micro font-semibold uppercase tracking-wide text-content-muted">
                Total {unit}
              </Text>
            </View>
          </View>
        </>
      )}
    </View>
  );
}

export const FoodHistoryChart = memo(FoodHistoryChartImpl);
