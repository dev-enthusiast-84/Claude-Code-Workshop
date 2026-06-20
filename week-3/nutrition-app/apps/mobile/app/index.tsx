import { useCallback, useEffect, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { router, Stack } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  canUse,
  computeTotals,
  DEFAULT_CALORIE_GOAL,
  isGuest,
  isToday,
  last7Days,
  resolveMacroTargets,
  shortLabel,
  today,
  UPGRADE_PROMPT,
  type DayTotal,
  type Food,
  type LogEntry,
  type MealCategory,
  type NewFoodInput,
  type Unit,
} from "@calorie/core";
import { nativeStorage } from "@/lib/nativeStorage";
import { CalorieGoalHero } from "@/components/CalorieGoalHero";
import { DaySelector } from "@/components/DaySelector";
import { AddFoodPanel } from "@/components/AddFoodPanel";
import { MealLog } from "@/components/MealLog";
import { MealPlanner } from "@/components/MealPlanner";
import { HealthView } from "@/components/HealthView";
import { WaterCard } from "@/components/WaterCard";
import { RecipesPanel } from "@/components/RecipesPanel";
import { LockBanner, SegmentedControl, type Segment } from "@/components/ui";
import { useAuth } from "@/lib/AuthContext";

type ViewMode = "log" | "mealPrep" | "health";

const MODE_SEGMENTS: ReadonlyArray<Segment<ViewMode>> = [
  { key: "log", label: "Log" },
  { key: "mealPrep", label: "Meal Prep" },
  { key: "health", label: "Health" },
];

/** Header account control: a Settings gear, an optional email, and Log out. */
function AccountControl({
  email,
  guest,
  onLogout,
  onSettings,
  onReminders,
}: {
  email: string;
  guest: boolean;
  onLogout: () => void;
  onSettings: () => void;
  onReminders: () => void;
}) {
  return (
    <View className="flex-row items-center gap-3 pr-1">
      {!guest ? (
        <Text
          numberOfLines={1}
          className="max-w-[90px] text-caption font-medium text-content-secondary"
        >
          {email}
        </Text>
      ) : null}
      <Pressable
        onPress={onReminders}
        accessibilityRole="button"
        accessibilityLabel="Open reminders"
        hitSlop={8}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        className="rounded-field border border-line px-2.5 py-1.5"
      >
        <Text className="text-body">🔔</Text>
      </Pressable>
      <Pressable
        onPress={onSettings}
        accessibilityRole="button"
        accessibilityLabel="Open settings"
        hitSlop={8}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        className="rounded-field border border-line px-2.5 py-1.5"
      >
        <Text className="text-body">⚙️</Text>
      </Pressable>
      <Pressable
        onPress={onLogout}
        accessibilityRole="button"
        accessibilityLabel={guest ? "Exit guest session" : "Log out"}
        hitSlop={8}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        className="rounded-field border border-line px-3 py-1.5"
      >
        <Text className="text-caption font-semibold text-content-secondary">
          {guest ? "Exit" : "Log out"}
        </Text>
      </Pressable>
    </View>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout, refreshUser } = useAuth();

  const handleLogout = useCallback(async () => {
    await logout();
    router.replace("/auth/login");
  }, [logout]);

  const goToSignup = useCallback(() => {
    router.push("/auth/signup");
  }, []);

  const goToSettings = useCallback(() => {
    router.push("/settings");
  }, []);

  const goToReminders = useCallback(() => {
    router.push("/reminders");
  }, []);

  const [mode, setMode] = useState<ViewMode>("log");
  const [activeDate, setActiveDate] = useState<string>(today());
  const [foods, setFoods] = useState<Food[]>([]);
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [summary, setSummary] = useState<DayTotal[]>([]);
  const [goal, setGoal] = useState<number>(
    user?.dailyCalorieGoal ?? DEFAULT_CALORIE_GOAL
  );
  const [searchText, setSearchText] = useState("");
  const [loading, setLoading] = useState(true);

  const guest = isGuest(user);
  const canEditGoal = canUse(user, "calorie-goal");

  const refreshFoods = useCallback(async () => {
    setFoods(await nativeStorage.listFoods());
  }, []);

  const refreshLog = useCallback(async (date: string) => {
    setEntries(await nativeStorage.getLog(date));
  }, []);

  const refreshSummary = useCallback(async () => {
    const days = last7Days();
    setSummary(await nativeStorage.getSummary(days[0], today()));
  }, []);

  const refreshGoal = useCallback(async () => {
    setGoal(await nativeStorage.getCalorieGoal());
  }, []);

  // Initial load (only once a user session exists so queries are scoped).
  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      await Promise.all([refreshFoods(), refreshSummary(), refreshGoal()]);
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [user, refreshFoods, refreshSummary, refreshGoal]);

  // Reload the log whenever the active day changes.
  useEffect(() => {
    if (!user) return;
    void refreshLog(activeDate);
  }, [user, activeDate, refreshLog]);

  const totals = useMemo(() => computeTotals(entries), [entries]);

  const filteredFoods = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return foods;
    return foods.filter((f) => f.name.toLowerCase().includes(q));
  }, [foods, searchText]);

  const dateLabel = useMemo(
    () => (isToday(activeDate) ? "Today" : shortLabel(activeDate)),
    [activeDate]
  );

  // --- Mutations -------------------------------------------------------------

  const handleAddFood = useCallback(
    async (food: Food, category: MealCategory) => {
      await nativeStorage.addEntry({
        food,
        unit: "serving",
        amount: 1,
        date: activeDate,
        category,
      });
      await Promise.all([refreshLog(activeDate), refreshSummary()]);
    },
    [activeDate, refreshLog, refreshSummary]
  );

  const handleCreateFood = useCallback(
    async (input: NewFoodInput) => {
      await nativeStorage.createFood(input);
      await refreshFoods();
    },
    [refreshFoods]
  );

  const handleDeleteFood = useCallback(
    async (food: Food) => {
      await nativeStorage.deleteFood(food.id);
      await refreshFoods();
    },
    [refreshFoods]
  );

  const handleUpdateEntry = useCallback(
    async (entryId: string, unit: Unit, amount: number) => {
      await nativeStorage.updateEntry(entryId, { unit, amount });
      await Promise.all([refreshLog(activeDate), refreshSummary()]);
    },
    [activeDate, refreshLog, refreshSummary]
  );

  const handleChangeCategory = useCallback(
    async (entryId: string, category: MealCategory) => {
      await nativeStorage.updateEntry(entryId, { category });
      await refreshLog(activeDate);
    },
    [activeDate, refreshLog]
  );

  const handleRemoveEntry = useCallback(
    async (entryId: string) => {
      await nativeStorage.removeEntry(entryId);
      await Promise.all([refreshLog(activeDate), refreshSummary()]);
    },
    [activeDate, refreshLog, refreshSummary]
  );

  const handleClearDay = useCallback(async () => {
    await nativeStorage.clearDay(activeDate);
    await Promise.all([refreshLog(activeDate), refreshSummary()]);
  }, [activeDate, refreshLog, refreshSummary]);

  const handleSaveGoal = useCallback(
    async (next: number) => {
      const saved = await nativeStorage.setCalorieGoal(next);
      setGoal(saved);
      await refreshUser();
    },
    [refreshUser]
  );

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-canvas"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 96 : 0}
    >
      <Stack.Screen
        options={{
          headerRight: () =>
            user ? (
              <AccountControl
                email={user.email}
                guest={guest}
                onLogout={handleLogout}
                onSettings={goToSettings}
                onReminders={goToReminders}
              />
            ) : null,
        }}
      />
      <ScrollView
        className="flex-1 bg-canvas"
        contentContainerStyle={{ paddingBottom: insets.bottom + 40, gap: 16 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {/* Branded sub-header: date + guest chip */}
        <View className="flex-row items-center justify-between px-gutter pt-4">
          <Text className="text-caption font-semibold uppercase tracking-wide text-content-muted">
            {new Date().toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </Text>
          {guest ? (
            <Pressable
              onPress={goToSignup}
              accessibilityRole="button"
              accessibilityLabel="Create an account"
              hitSlop={6}
              style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
              className="flex-row items-center gap-2 rounded-pill border border-brand-soft bg-brand-soft px-3 py-1"
            >
              <Text className="text-micro font-bold uppercase tracking-wide text-brand-dark">
                Guest
              </Text>
              <Text className="text-micro font-bold text-brand">
                Create account →
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* Top-level mode switch */}
        <View className="px-gutter">
          <SegmentedControl
            segments={MODE_SEGMENTS}
            value={mode}
            onChange={setMode}
            size="lg"
            accessibilityLabel="Switch between Log and Meal Prep"
          />
        </View>

        {mode === "log" ? (
          <>
            <CalorieGoalHero
              totals={totals}
              dateLabel={dateLabel}
              goal={goal}
              canEditGoal={canEditGoal}
              onSaveGoal={handleSaveGoal}
              onLockedEdit={goToSignup}
              macroTargets={resolveMacroTargets(user)}
              energyUnit={user?.energyUnit ?? "kcal"}
            />

            <WaterCard date={activeDate} waterGoalMl={user?.waterGoalMl} />

            <DaySelector
              activeDate={activeDate}
              summary={summary}
              onSelect={setActiveDate}
            />

            <MealLog
              entries={entries}
              loading={loading}
              dateLabel={dateLabel}
              unitSystem={user?.unitSystem ?? "metric"}
              energyUnit={user?.energyUnit ?? "kcal"}
              onUpdate={handleUpdateEntry}
              onChangeCategory={handleChangeCategory}
              onRemove={handleRemoveEntry}
              onClear={handleClearDay}
            />

            {canUse(user, "meal-planner") ? (
              <RecipesPanel foods={foods} user={user} />
            ) : null}

            <AddFoodPanel
              foods={filteredFoods}
              loading={loading}
              searchText={searchText}
              onSearchChange={setSearchText}
              onCreateFood={handleCreateFood}
              onDeleteFood={handleDeleteFood}
              onAddFood={handleAddFood}
              user={user}
              onUpsell={goToSignup}
            />
          </>
        ) : mode === "mealPrep" ? (
          canUse(user, "meal-planner") ? (
            <MealPlanner foods={foods} />
          ) : (
            <View className="px-gutter">
              <LockBanner
                title="Meal Prep is a member feature"
                description={UPGRADE_PROMPT}
                onPress={goToSignup}
              />
            </View>
          )
        ) : (
          <HealthView
            user={user}
            goal={goal}
            summary={summary}
            onSaveGoal={handleSaveGoal}
            onUpsell={goToSignup}
          />
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
