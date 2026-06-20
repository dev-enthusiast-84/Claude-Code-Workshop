import { memo, useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  formatWater,
  resolveWaterGoal,
  waterProgress,
  WATER_INCREMENTS_ML,
} from "@calorie/core";
import { nativeStorage } from "@/lib/nativeStorage";
import { Button } from "@/components/ui";
import { useThemeColors } from "@/theme";

interface WaterCardProps {
  /** Active day (YYYY-MM-DD). */
  date: string;
  /** User's saved water goal (ml), if any. */
  waterGoalMl?: number;
}

/**
 * Hydration tracker for the active day: total vs goal, a progress bar, quick-add
 * buttons (+250 / +500 ml), and a clear action. Reads/writes via nativeStorage's
 * optional water methods.
 */
function WaterCardImpl({ date, waterGoalMl }: WaterCardProps) {
  const colors = useThemeColors();
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  const goal = resolveWaterGoal(waterGoalMl);
  const progress = waterProgress(total, goal);
  const met = total >= goal;

  const refresh = useCallback(async () => {
    setTotal((await nativeStorage.getWater?.(date)) ?? 0);
  }, [date]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const add = useCallback(
    async (ml: number) => {
      if (busy) return;
      setBusy(true);
      try {
        const next = await nativeStorage.addWater?.(date, ml);
        if (typeof next === "number") setTotal(next);
        else await refresh();
      } finally {
        setBusy(false);
      }
    },
    [busy, date, refresh]
  );

  const clear = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      await nativeStorage.clearWater?.(date);
      setTotal(0);
    } finally {
      setBusy(false);
    }
  }, [busy, date]);

  return (
    <View className="mx-gutter overflow-hidden rounded-xl2 border border-line-subtle bg-surface p-5">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Text className="text-bodyLg">💧</Text>
          <Text className="text-title font-extrabold text-content">Water</Text>
        </View>
        {total > 0 ? (
          <Pressable
            onPress={() => void clear()}
            accessibilityRole="button"
            accessibilityLabel="Clear water for this day"
            hitSlop={8}
            disabled={busy}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
            className="rounded-field bg-surface-subtle px-3 py-1.5"
          >
            <Text className="text-caption font-semibold text-content-muted">
              Clear
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View className="mt-3 flex-row items-end gap-1.5">
        <Text
          className="text-headline font-extrabold"
          style={{ color: met ? colors.success : colors.content }}
        >
          {formatWater(total)}
        </Text>
        <Text className="pb-0.5 text-body font-medium text-content-muted">
          / {formatWater(goal)}
        </Text>
      </View>

      {/* Progress bar */}
      <View className="mt-3 h-2.5 overflow-hidden rounded-pill bg-surface-subtle">
        <View
          className="h-full rounded-pill"
          style={{
            width: `${Math.round(progress * 100)}%`,
            backgroundColor: met ? colors.success : colors.brand,
          }}
        />
      </View>

      {/* Quick-add */}
      <View className="mt-4 flex-row gap-2">
        {WATER_INCREMENTS_ML.map((ml) => (
          <View key={ml} className="flex-1">
            <Button
              label={`+${ml} ml`}
              variant="secondary"
              fullWidth
              disabled={busy}
              onPress={() => void add(ml)}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

export const WaterCard = memo(WaterCardImpl);
