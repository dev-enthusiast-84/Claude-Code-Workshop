import { useCallback, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Stack } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  canUse,
  hasCustomMacroTargets,
  isGuest,
  MEAL_CATEGORIES,
  resolveMacroTargets,
  UPGRADE_PROMPT,
  type EnergyUnit,
  type MealCategory,
  type UnitSystem,
} from "@calorie/core";
import { nativeStorage } from "@/lib/nativeStorage";
import { useAuth } from "@/lib/AuthContext";
import { router } from "expo-router";
import {
  Button,
  Card,
  Field,
  LockBanner,
  SectionHeader,
  SegmentedControl,
  type Segment,
} from "@/components/ui";
import { BmiCalculator } from "@/components/BmiCalculator";
import { useTheme, type ThemePreference } from "@/theme";

const THEME_SEGMENTS: ReadonlyArray<Segment<ThemePreference>> = [
  { key: "light", label: "Light" },
  { key: "dark", label: "Dark" },
  { key: "system", label: "System" },
];

const UNIT_SEGMENTS: ReadonlyArray<Segment<UnitSystem>> = [
  { key: "metric", label: "Metric (kg/cm)" },
  { key: "imperial", label: "Imperial (lb/in)" },
];

const ENERGY_SEGMENTS: ReadonlyArray<Segment<EnergyUnit>> = [
  { key: "kcal", label: "kcal" },
  { key: "kJ", label: "kJ" },
];

/** A labeled account-info row. */
function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between py-1.5">
      <Text className="text-caption font-semibold text-content-muted">
        {label}
      </Text>
      <Text
        className="max-w-[60%] text-body font-medium text-content"
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { user, refreshUser } = useAuth();
  const { preference: themePreference, setPreference: setThemePreference } =
    useTheme();

  const guest = isGuest(user);
  const canUseBmi = canUse(user, "calorie-goal");
  const unitSystem: UnitSystem = user?.unitSystem ?? "metric";
  const energyUnit: EnergyUnit = user?.energyUnit ?? "kcal";

  const [savingUnits, setSavingUnits] = useState(false);
  const [savingEnergy, setSavingEnergy] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const premium = canUseBmi; // macro targets share the calorie-goal entitlement
  const resolvedTargets = resolveMacroTargets(user);
  const usingCustomTargets = hasCustomMacroTargets(user);
  const defaultMeal = user?.defaultMealCategory ?? null;

  const [protein, setProtein] = useState(
    user?.proteinTargetG ? String(user.proteinTargetG) : ""
  );
  const [carbs, setCarbs] = useState(
    user?.carbsTargetG ? String(user.carbsTargetG) : ""
  );
  const [fat, setFat] = useState(user?.fatTargetG ? String(user.fatTargetG) : "");

  const goToSignup = useCallback(() => router.push("/auth/signup"), []);

  const saveMacroTargets = useCallback(async () => {
    setSavingPrefs(true);
    try {
      await nativeStorage.updateProfile!({
        proteinTargetG: protein === "" ? 0 : Number(protein),
        carbsTargetG: carbs === "" ? 0 : Number(carbs),
        fatTargetG: fat === "" ? 0 : Number(fat),
      });
      await refreshUser();
    } finally {
      setSavingPrefs(false);
    }
  }, [protein, carbs, fat, refreshUser]);

  const resetMacroTargets = useCallback(async () => {
    setSavingPrefs(true);
    try {
      await nativeStorage.updateProfile!({
        proteinTargetG: 0,
        carbsTargetG: 0,
        fatTargetG: 0,
      });
      await refreshUser();
      setProtein("");
      setCarbs("");
      setFat("");
    } finally {
      setSavingPrefs(false);
    }
  }, [refreshUser]);

  const setDefaultMeal = useCallback(
    async (next: MealCategory) => {
      if (next === defaultMeal || savingPrefs) return;
      setSavingPrefs(true);
      try {
        await nativeStorage.updateProfile!({ defaultMealCategory: next });
        await refreshUser();
      } finally {
        setSavingPrefs(false);
      }
    },
    [defaultMeal, savingPrefs, refreshUser]
  );

  const handleChangeUnits = useCallback(
    async (next: UnitSystem) => {
      if (next === unitSystem || savingUnits) return;
      setSavingUnits(true);
      try {
        await nativeStorage.updateProfile!({ unitSystem: next });
        await refreshUser();
      } finally {
        setSavingUnits(false);
      }
    },
    [unitSystem, savingUnits, refreshUser]
  );

  const handleChangeEnergy = useCallback(
    async (next: EnergyUnit) => {
      if (next === energyUnit || savingEnergy) return;
      setSavingEnergy(true);
      try {
        await nativeStorage.updateProfile!({ energyUnit: next });
        await refreshUser();
      } finally {
        setSavingEnergy(false);
      }
    },
    [energyUnit, savingEnergy, refreshUser]
  );

  const handleSetGoalFromBmi = useCallback(
    async (input: { heightCm: number; weightKg: number; goal: number }) => {
      await nativeStorage.updateProfile!({
        heightCm: input.heightCm,
        weightKg: input.weightKg,
        dailyCalorieGoal: input.goal,
      });
      await refreshUser();
    },
    [refreshUser]
  );

  const providerLabel: Record<string, string> = {
    email: "Email",
    google: "Google",
    apple: "Apple",
    guest: "Guest",
  };

  return (
    <View className="flex-1 bg-canvas">
      <Stack.Screen options={{ title: "Settings", headerBackTitle: "Back" }} />
      <ScrollView
        className="flex-1 bg-canvas"
        contentContainerStyle={{ paddingBottom: insets.bottom + 40, gap: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="gap-4 px-gutter pt-4">
          {/* Account */}
          <View>
            <SectionHeader title="Account" />
            <Card className="mt-3">
              {user?.name ? <InfoRow label="Name" value={user.name} /> : null}
              <InfoRow label="Email" value={user?.email ?? "—"} />
              <InfoRow
                label="Account type"
                value={user ? providerLabel[user.provider] ?? user.provider : "—"}
              />
              <InfoRow
                label="Daily goal"
                value={`${user?.dailyCalorieGoal ?? 2000} kcal`}
              />
            </Card>
          </View>

          {/* Units */}
          <View>
            <SectionHeader
              title="Units"
              subtitle="Affects weights and heights across the app"
            />
            <View className="mt-3">
              <SegmentedControl
                segments={UNIT_SEGMENTS}
                value={unitSystem}
                onChange={handleChangeUnits}
                accessibilityLabel="Measurement system"
              />
            </View>
          </View>

          {/* Energy */}
          <View>
            <SectionHeader
              title="Energy"
              subtitle="How calorie figures are displayed"
            />
            <View className="mt-3">
              <SegmentedControl
                segments={ENERGY_SEGMENTS}
                value={energyUnit}
                onChange={handleChangeEnergy}
                accessibilityLabel="Energy unit"
              />
            </View>
          </View>

          {/* Theme */}
          <View>
            <SectionHeader
              title="Theme"
              subtitle="Light, dark, or follow your device"
            />
            <View className="mt-3">
              <SegmentedControl
                segments={THEME_SEGMENTS}
                value={themePreference}
                onChange={setThemePreference}
                accessibilityLabel="App theme"
              />
            </View>
          </View>

          {/* Reminders */}
          <View>
            <SectionHeader
              title="Reminders"
              subtitle="Meal, water, and summary notifications"
            />
            <View className="mt-3">
              <Button
                label="Reminder settings"
                variant="secondary"
                fullWidth
                accessibilityLabel="Open reminder settings"
                onPress={() => router.push("/reminders")}
              />
            </View>
          </View>

          {/* Default meal */}
          <View>
            <SectionHeader
              title="Default meal"
              subtitle="Preselected when you add food"
            />
            <View className="mt-3 flex-row flex-wrap gap-2">
              {MEAL_CATEGORIES.map((m) => {
                const active = defaultMeal === m.id;
                return (
                  <View key={m.id} className="min-w-[47%] flex-1">
                    <Button
                      label={`${m.emoji}  ${m.label}`}
                      variant={active ? "primary" : "secondary"}
                      size="sm"
                      fullWidth
                      disabled={savingPrefs}
                      onPress={() => void setDefaultMeal(m.id)}
                    />
                  </View>
                );
              })}
            </View>
            {!defaultMeal ? (
              <Text className="mt-2 text-caption text-content-muted">
                Using a smart guess based on the time of day.
              </Text>
            ) : null}
          </View>

          {/* Macro targets */}
          <View>
            <SectionHeader
              title="Macro targets"
              subtitle={
                usingCustomTargets
                  ? "Custom daily protein / carbs / fat (g)"
                  : "Defaults from your calorie goal"
              }
            />
            {premium ? (
              <Card className="mt-3 gap-3">
                <View className="flex-row gap-3">
                  <View className="flex-1">
                    <Field
                      label="Protein (g)"
                      value={protein}
                      onChangeText={setProtein}
                      keyboardType="numeric"
                      placeholder={String(resolvedTargets.protein)}
                      editable={!savingPrefs}
                      accessibilityLabel="Protein target in grams"
                    />
                  </View>
                  <View className="flex-1">
                    <Field
                      label="Carbs (g)"
                      value={carbs}
                      onChangeText={setCarbs}
                      keyboardType="numeric"
                      placeholder={String(resolvedTargets.carbs)}
                      editable={!savingPrefs}
                      accessibilityLabel="Carbs target in grams"
                    />
                  </View>
                  <View className="flex-1">
                    <Field
                      label="Fat (g)"
                      value={fat}
                      onChangeText={setFat}
                      keyboardType="numeric"
                      placeholder={String(resolvedTargets.fat)}
                      editable={!savingPrefs}
                      accessibilityLabel="Fat target in grams"
                    />
                  </View>
                </View>
                <View className="flex-row gap-2">
                  <View className="flex-1">
                    <Button
                      label="Save targets"
                      fullWidth
                      loading={savingPrefs}
                      onPress={() => void saveMacroTargets()}
                    />
                  </View>
                  <View className="flex-1">
                    <Button
                      label="Use defaults"
                      variant="secondary"
                      fullWidth
                      disabled={savingPrefs || !usingCustomTargets}
                      onPress={() => void resetMacroTargets()}
                    />
                  </View>
                </View>
              </Card>
            ) : (
              <View className="mt-3">
                <LockBanner
                  title="Custom macro targets are a member feature"
                  description={UPGRADE_PROMPT}
                  onPress={goToSignup}
                />
              </View>
            )}
          </View>

          {/* BMI */}
          <View>
            <SectionHeader title="Body & goal" />
            <View className="mt-3">
              {canUseBmi ? (
                <BmiCalculator
                  unitSystem={unitSystem}
                  heightCm={user?.heightCm}
                  weightKg={user?.weightKg}
                  onSetGoalFromBmi={handleSetGoalFromBmi}
                />
              ) : (
                <LockBanner
                  title="The BMI calculator is a member feature"
                  description={UPGRADE_PROMPT}
                  onPress={goToSignup}
                />
              )}
            </View>
          </View>

          {guest ? (
            <Text className="px-1 text-center text-caption text-content-muted">
              You're using a guest session. Create an account to unlock body
              metrics and goal recommendations.
            </Text>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}
