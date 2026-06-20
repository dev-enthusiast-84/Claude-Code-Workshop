import { memo } from "react";
import { Text, View } from "react-native";
import {
  goalColorToken,
  goalStatus,
  last7Days,
  roundCalories,
  shortLabel,
  type DayTotal,
} from "@calorie/core";
import { useThemeColors } from "@/theme";

interface HistoryChartProps {
  /** Per-day calorie totals (any days; only the last 7 are charted). */
  summary: DayTotal[];
  goal: number;
}

const CHART_HEIGHT = 120;

/**
 * View-based 7-day calorie bar chart. Each bar's height is scaled to the busiest
 * day (or the goal, whichever is larger) and colored by how it compares to the
 * goal (green under, amber near, red over). No charting dependency.
 */
function HistoryChartImpl({ summary, goal }: HistoryChartProps) {
  const colors = useThemeColors();
  const statusColor: Record<"success" | "warning" | "danger", string> = {
    success: colors.success,
    warning: colors.warning,
    danger: colors.danger,
  };
  const days = last7Days();
  const byDate = new Map(summary.map((d) => [d.date, d.calories]));
  const data = days.map((date) => ({
    date,
    calories: Math.max(0, byDate.get(date) ?? 0),
  }));

  const peak = Math.max(goal, ...data.map((d) => d.calories), 1);

  return (
    <View>
      <View className="flex-row items-center justify-between">
        <Text className="text-caption font-bold uppercase tracking-wide text-content-muted">
          Last 7 days
        </Text>
        <Text className="text-caption font-semibold text-content-secondary">
          Goal {goal} kcal
        </Text>
      </View>

      <View
        className="mt-3 flex-row items-end justify-between"
        style={{ height: CHART_HEIGHT }}
        accessibilityLabel={`Calorie history for the last 7 days, goal ${goal} kilocalories`}
      >
        {data.map((d) => {
          const ratio = d.calories / peak;
          const barHeight = Math.max(d.calories > 0 ? 4 : 2, ratio * CHART_HEIGHT);
          const color =
            d.calories > 0
              ? statusColor[goalColorToken(goalStatus(d.calories, goal))]
              : undefined;
          return (
            <View key={d.date} className="flex-1 items-center justify-end">
              <Text className="mb-1 text-micro font-semibold text-content-muted">
                {d.calories > 0 ? roundCalories(d.calories) : ""}
              </Text>
              <View
                accessibilityLabel={`${shortLabel(d.date)}: ${roundCalories(
                  d.calories
                )} kilocalories`}
                testID={`history-bar-${d.date}`}
                className="w-5 rounded-pill"
                style={{
                  height: barHeight,
                  backgroundColor: color ?? colors.line,
                }}
              />
            </View>
          );
        })}
      </View>

      {/* Day labels */}
      <View className="mt-2 flex-row justify-between">
        {data.map((d) => (
          <Text
            key={d.date}
            className="flex-1 text-center text-micro font-medium text-content-muted"
            numberOfLines={1}
          >
            {shortLabel(d.date).split(" ")[0]}
          </Text>
        ))}
      </View>
    </View>
  );
}

export const HistoryChart = memo(HistoryChartImpl);
