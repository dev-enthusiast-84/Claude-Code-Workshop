import { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import {
  BMI_CATEGORY_LABELS,
  bmiCategory,
  cmToIn,
  computeBMI,
  inToCm,
  kgToLb,
  lbToKg,
  recommendedCalorieGoal,
  type UnitSystem,
} from "@calorie/core";
import { Button, Card, Field } from "@/components/ui";
import { useThemeColors } from "@/theme";

interface BmiCalculatorProps {
  unitSystem: UnitSystem;
  /** Seed values (stored in metric). */
  heightCm?: number;
  weightKg?: number;
  /** Persist height/weight + a recommended goal. */
  onSetGoalFromBmi: (input: {
    heightCm: number;
    weightKg: number;
    goal: number;
  }) => Promise<void> | void;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * BMI calculator: height + weight in the user's units → BMI + category, with a
 * "Set goal from BMI" action that derives a recommended daily calorie goal.
 */
export function BmiCalculator({
  unitSystem,
  heightCm,
  weightKg,
  onSetGoalFromBmi,
}: BmiCalculatorProps) {
  const colors = useThemeColors();
  // Tint per BMI category, reusing the design tokens.
  const CATEGORY_COLOR: Record<ReturnType<typeof bmiCategory>, string> = {
    underweight: colors.warning,
    normal: colors.success,
    overweight: colors.warning,
    obese: colors.danger,
  };
  const imperial = unitSystem === "imperial";

  // Drafts are kept in the user's display units.
  const toDisplayHeight = (cm?: number) =>
    cm && cm > 0 ? String(imperial ? round1(cmToIn(cm)) : Math.round(cm)) : "";
  const toDisplayWeight = (kg?: number) =>
    kg && kg > 0 ? String(imperial ? round1(kgToLb(kg)) : round1(kg)) : "";

  const [heightDraft, setHeightDraft] = useState(toDisplayHeight(heightCm));
  const [weightDraft, setWeightDraft] = useState(toDisplayWeight(weightKg));
  const [saving, setSaving] = useState(false);

  // Re-seed drafts when the unit system or stored metrics change.
  useEffect(() => {
    setHeightDraft(toDisplayHeight(heightCm));
    setWeightDraft(toDisplayWeight(weightKg));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unitSystem, heightCm, weightKg]);

  const metrics = useMemo(() => {
    const h = Number(heightDraft);
    const w = Number(weightDraft);
    const hCm = imperial ? inToCm(h) : h;
    const wKg = imperial ? lbToKg(w) : w;
    const valid = hCm > 0 && wKg > 0;
    const bmi = valid ? computeBMI(hCm, wKg) : 0;
    return { hCm, wKg, valid, bmi };
  }, [heightDraft, weightDraft, imperial]);

  const cat = metrics.bmi > 0 ? bmiCategory(metrics.bmi) : null;
  const heightUnit = imperial ? "in" : "cm";
  const weightUnit = imperial ? "lb" : "kg";

  async function handleSetGoal() {
    if (!metrics.valid) return;
    setSaving(true);
    try {
      await onSetGoalFromBmi({
        heightCm: metrics.hCm,
        weightKg: metrics.wKg,
        goal: recommendedCalorieGoal(metrics.hCm, metrics.wKg),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <Text className="text-bodyLg font-bold text-content">BMI calculator</Text>
      <Text className="mt-0.5 text-caption text-content-secondary">
        Enter your height and weight to estimate a healthy calorie goal.
      </Text>

      <View className="mt-4 flex-row gap-3">
        <Field
          containerClassName="flex-1"
          label={`Height (${heightUnit})`}
          value={heightDraft}
          onChangeText={setHeightDraft}
          keyboardType="numeric"
          placeholder={imperial ? "67" : "170"}
          accessibilityLabel="Height"
        />
        <Field
          containerClassName="flex-1"
          label={`Weight (${weightUnit})`}
          value={weightDraft}
          onChangeText={setWeightDraft}
          keyboardType="numeric"
          placeholder={imperial ? "150" : "68"}
          accessibilityLabel="Weight"
        />
      </View>

      {metrics.bmi > 0 && cat ? (
        <View
          accessibilityLabel={`BMI ${metrics.bmi}, ${BMI_CATEGORY_LABELS[cat]}`}
          className="mt-4 flex-row items-center justify-between rounded-card bg-surface-subtle px-4 py-3"
        >
          <View>
            <Text className="text-micro font-bold uppercase tracking-wide text-content-muted">
              Your BMI
            </Text>
            <Text className="text-headline font-extrabold text-content">
              {metrics.bmi}
            </Text>
          </View>
          <View
            className="rounded-pill px-3 py-1"
            style={{ backgroundColor: CATEGORY_COLOR[cat] + "22" }}
          >
            <Text
              className="text-caption font-bold"
              style={{ color: CATEGORY_COLOR[cat] }}
            >
              {BMI_CATEGORY_LABELS[cat]}
            </Text>
          </View>
        </View>
      ) : null}

      <View className="mt-4">
        <Button
          label="Set goal from BMI"
          fullWidth
          disabled={!metrics.valid}
          loading={saving}
          onPress={handleSetGoal}
        />
      </View>
    </Card>
  );
}
