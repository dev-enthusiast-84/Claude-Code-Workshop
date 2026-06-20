import { memo, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  caloriesRemaining,
  energyUnitLabel,
  energyValue,
  goalColorToken,
  goalProgress,
  goalStatus,
  normalizeGoal,
  type EnergyUnit,
  type MacroTargets,
  type Totals,
} from "@calorie/core";
import { Field, ProgressRing, Button } from "@/components/ui";
import { useThemeColors } from "@/theme";
import { MacroBar } from "./MacroBar";

interface CalorieGoalHeroProps {
  totals: Totals;
  dateLabel: string;
  goal: number;
  /** Whether this user may edit the goal (premium only). */
  canEditGoal: boolean;
  /** Persist a new goal (already clamped on save). */
  onSaveGoal: (goal: number) => Promise<void> | void;
  /** Guest tapping the locked edit affordance. */
  onLockedEdit?: () => void;
  /** Optional resolved daily macro targets (drives the macro progress display). */
  macroTargets?: MacroTargets;
  /** Display unit for energy figures (defaults to kcal). */
  energyUnit?: EnergyUnit;
}

const STATUS_LABEL: Record<"under" | "near" | "over", string> = {
  under: "On track",
  near: "Almost there",
  over: "Over budget",
};

/**
 * The day's calorie hero: a radial progress ring (Views-only, colored by
 * goalStatus), centered remaining-calories readout, a linear progress bar, and
 * an editable daily goal (premium-gated for guests).
 */
function CalorieGoalHeroImpl({
  totals,
  dateLabel,
  goal,
  canEditGoal,
  onSaveGoal,
  onLockedEdit,
  macroTargets,
  energyUnit = "kcal",
}: CalorieGoalHeroProps) {
  const colors = useThemeColors();
  const statusColor: Record<"success" | "warning" | "danger", string> = {
    success: colors.success,
    warning: colors.warning,
    danger: colors.danger,
  };
  const consumed = totals.calories;
  const status = goalStatus(consumed, goal);
  const token = goalColorToken(status);
  const ringColor = statusColor[token];
  const progress = goalProgress(consumed, goal);
  const remaining = caloriesRemaining(consumed, goal);
  const over = remaining < 0;
  const unitLabel = energyUnitLabel(energyUnit);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(goal));
  const [saving, setSaving] = useState(false);

  // Keep the draft in sync if the goal changes externally.
  useEffect(() => {
    if (!editing) setDraft(String(goal));
  }, [goal, editing]);

  async function save() {
    setSaving(true);
    try {
      await onSaveGoal(normalizeGoal(draft, goal));
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <View
      className="mx-gutter overflow-hidden rounded-xl2 border border-line-subtle bg-surface p-5"
      style={{
        // Soft, green-charcoal-tinted elevation for the light canvas.
        shadowColor: "#17271E",
        shadowOpacity: 0.1,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 6 },
        elevation: 3,
      }}
    >
      {/* Header row */}
      <View className="flex-row items-center justify-between">
        <View>
          <Text className="text-micro font-bold uppercase tracking-wide text-content-muted">
            {dateLabel}
          </Text>
          <Text className="mt-0.5 text-title font-extrabold text-content">
            Daily calories
          </Text>
        </View>
        <View
          className="rounded-pill px-3 py-1"
          style={{ backgroundColor: ringColor + "22" }}
        >
          <Text
            className="text-caption font-bold"
            style={{ color: ringColor }}
          >
            {STATUS_LABEL[status]}
          </Text>
        </View>
      </View>

      {/* Ring */}
      <View className="mt-4 items-center">
        <ProgressRing progress={progress} color={ringColor} size={184} thickness={16}>
          <Text
            className="text-display font-extrabold"
            style={{ color: over ? colors.danger : colors.content }}
          >
            {energyValue(Math.abs(remaining), energyUnit).toLocaleString()}
          </Text>
          <Text className="text-caption font-semibold uppercase tracking-wide text-content-secondary">
            {over ? `${unitLabel} over` : `${unitLabel} left`}
          </Text>
        </ProgressRing>
      </View>

      {/* Consumed / goal */}
      <View className="mt-4 flex-row items-end justify-center gap-1.5">
        <Text
          className="text-headline font-extrabold"
          style={{ color: ringColor }}
        >
          {energyValue(consumed, energyUnit).toLocaleString()}
        </Text>
        <Text className="pb-0.5 text-body font-medium text-content-muted">
          / {energyValue(goal, energyUnit).toLocaleString()} {unitLabel}
        </Text>
      </View>

      {/* Linear progress bar */}
      <View className="mt-3 h-2.5 overflow-hidden rounded-pill bg-surface-subtle">
        <View
          className="h-full rounded-pill"
          style={{
            width: `${Math.round(progress * 100)}%`,
            backgroundColor: ringColor,
          }}
        />
      </View>

      {/* Macro stacked bar */}
      <View className="mt-5">
        <MacroBar totals={totals} targets={macroTargets} />
      </View>

      {/* Goal editing */}
      <View className="mt-5 border-t border-line-subtle pt-4">
        {editing ? (
          <View className="gap-3">
            <Field
              label="Daily calorie goal"
              value={draft}
              onChangeText={setDraft}
              keyboardType="numeric"
              selectTextOnFocus
              editable={!saving}
              accessibilityLabel="Daily calorie goal"
            />
            <View className="flex-row gap-2">
              <View className="flex-1">
                <Button
                  label="Cancel"
                  variant="secondary"
                  fullWidth
                  disabled={saving}
                  onPress={() => {
                    setDraft(String(goal));
                    setEditing(false);
                  }}
                />
              </View>
              <View className="flex-1">
                <Button
                  label="Save goal"
                  fullWidth
                  loading={saving}
                  onPress={save}
                />
              </View>
            </View>
          </View>
        ) : (
          <Pressable
            onPress={() => (canEditGoal ? setEditing(true) : onLockedEdit?.())}
            accessibilityRole="button"
            accessibilityLabel={
              canEditGoal ? "Edit daily calorie goal" : "Sign up to edit your goal"
            }
            hitSlop={6}
            style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
            className="flex-row items-center justify-between"
          >
            <Text className="text-body text-content-secondary">
              Goal:{" "}
              <Text className="font-bold text-content">
                {energyValue(goal, energyUnit).toLocaleString()} {unitLabel}
              </Text>
            </Text>
            <Text className="text-caption font-bold text-brand-dark">
              {canEditGoal ? "Edit" : "🔒 Members only"}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export const CalorieGoalHero = memo(CalorieGoalHeroImpl);
