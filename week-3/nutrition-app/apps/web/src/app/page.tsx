"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  canUse,
  computeTotals,
  EMPTY_TOTALS,
  defaultCategoryForNow,
  resolveDefaultMealCategory,
  resolveMacroTargets,
  isGuest as isGuestUser,
  isToday,
  last7Days,
  today,
  nutritionItemToFood,
  type DayTotal,
  type Food,
  type LogEntry,
  type MealCategory,
  type NewFoodInput,
  type NutritionItem,
  type Totals,
  type Unit,
} from "@calorie/core";
import { webStorage } from "@/lib/webStorage";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import CalorieGoalHero from "@/components/CalorieGoalHero";
import DaySelector from "@/components/DaySelector";
import AddFoodPanel from "@/components/AddFoodPanel";
import MealLog from "@/components/MealLog";
import WaterCard from "@/components/WaterCard";
import RecipesPanel from "@/components/RecipesPanel";
import MealPlanner from "@/components/MealPlanner";
import MealPrepLocked from "@/components/MealPrepLocked";
import WeeklyChart from "@/components/WeeklyChart";
import HealthView from "@/components/HealthView";
import Header from "@/components/Header";
import ReminderBanner from "@/components/ReminderBanner";
import {
  CalendarIcon,
  LeafIcon,
  ListIcon,
  Tabs,
  ToastProvider,
  useToast,
  type TabItem,
} from "@/components/ui";
import { AuthProvider, useAuth } from "@/components/auth/AuthProvider";
import AuthScreen from "@/components/auth/AuthScreen";

type View = "log" | "mealPrep" | "health";

const VIEW_TABS: TabItem<View>[] = [
  { key: "log", label: "Log", icon: <ListIcon className="h-4 w-4" /> },
  {
    key: "mealPrep",
    label: "Meal Prep",
    icon: <CalendarIcon className="h-4 w-4" />,
  },
  { key: "health", label: "Health", icon: <LeafIcon className="h-4 w-4" /> },
];

function HomePageInner() {
  const { user, refresh } = useAuth();
  const { notify } = useToast();
  const guest = isGuestUser(user);
  const canEditGoal = canUse(user, "calorie-goal");
  const canPlan = canUse(user, "meal-planner");
  const canRecipes = canUse(user, "custom-foods");
  const energyUnit = user?.energyUnit ?? "kcal";

  const [view, setView] = useState<View>("log");
  const [activeDate, setActiveDate] = useState<string>(() => today());
  const [foods, setFoods] = useState<Food[]>([]);
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [summary, setSummary] = useState<DayTotal[]>([]);
  const [goal, setGoal] = useState<number>(user?.dailyCalorieGoal ?? 2000);
  const [searchText, setSearchText] = useState("");
  const [category, setCategory] = useState<MealCategory>(() =>
    resolveDefaultMealCategory(user?.defaultMealCategory, defaultCategoryForNow())
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const debouncedSearch = useDebouncedValue(searchText, 200);

  const upgrade = useCallback(() => {
    notify(
      "Creating an account unlocks AI lookup, meal planning, goals & history.",
      "info"
    );
  }, [notify]);

  const refreshFoods = useCallback(async () => {
    setFoods(await webStorage.listFoods());
  }, []);

  const refreshLog = useCallback(async (date: string) => {
    setEntries(await webStorage.getLog(date));
  }, []);

  const refreshSummary = useCallback(async () => {
    const days = last7Days();
    setSummary(await webStorage.getSummary(days[0], today()));
  }, []);

  // Initial load.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [foodList, log, sum, g] = await Promise.all([
          webStorage.listFoods(),
          webStorage.getLog(activeDate),
          webStorage.getSummary(last7Days()[0], today()),
          webStorage.getCalorieGoal(),
        ]);
        if (cancelled) return;
        setFoods(foodList);
        setEntries(log);
        setSummary(sum);
        setGoal(g);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to load data.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Re-run whenever the active day changes.
  }, [activeDate]);

  const totals = useMemo<Totals>(
    () => (entries.length ? computeTotals(entries) : EMPTY_TOTALS),
    [entries]
  );

  // Meal categories already logged today — drives the reminder banner so we
  // don't nag for meals the user has already logged.
  const loggedToday = useMemo<MealCategory[]>(
    () =>
      isToday(activeDate)
        ? Array.from(new Set(entries.map((e) => e.category)))
        : [],
    [activeDate, entries]
  );

  const filteredFoods = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return foods;
    return foods.filter((f) => f.name.toLowerCase().includes(q));
  }, [foods, debouncedSearch]);

  const searching = debouncedSearch.trim().length > 0;

  // --- Mutations ----------------------------------------------------------

  const handleAdd = useCallback(
    async (food: Food) => {
      await webStorage.addEntry({
        food,
        unit: "serving",
        amount: 1,
        date: activeDate,
        category,
      });
      await Promise.all([refreshLog(activeDate), refreshSummary()]);
      notify(`Added ${food.name}`);
    },
    [activeDate, category, refreshLog, refreshSummary, notify]
  );

  const handleUpdate = useCallback(
    async (entryId: string, unit: Unit, amount: number) => {
      await webStorage.updateEntry(entryId, { unit, amount });
      await Promise.all([refreshLog(activeDate), refreshSummary()]);
    },
    [activeDate, refreshLog, refreshSummary]
  );

  const handleRemove = useCallback(
    async (entryId: string) => {
      await webStorage.removeEntry(entryId);
      await Promise.all([refreshLog(activeDate), refreshSummary()]);
      notify("Removed entry", "info");
    },
    [activeDate, refreshLog, refreshSummary, notify]
  );

  const handleClearDay = useCallback(async () => {
    await webStorage.clearDay(activeDate);
    await Promise.all([refreshLog(activeDate), refreshSummary()]);
    notify("Cleared the day", "info");
  }, [activeDate, refreshLog, refreshSummary, notify]);

  const handleSaveGoal = useCallback(
    async (next: number) => {
      const saved = await webStorage.setCalorieGoal(next);
      setGoal(saved);
      void refresh();
      notify(`Goal set to ${saved} kcal`);
    },
    [refresh, notify]
  );

  const handleCreateFood = useCallback(
    async (input: NewFoodInput) => {
      await webStorage.createFood(input);
      await refreshFoods();
      notify(`Created ${input.name}`);
    },
    [refreshFoods, notify]
  );

  const handleDeleteFood = useCallback(
    async (id: string) => {
      await webStorage.deleteFood(id);
      await refreshFoods();
      notify("Deleted food", "info");
    },
    [refreshFoods, notify]
  );

  // Add a single AI-identified item to the log (text lookup).
  const handleAddItem = useCallback(
    async (item: NutritionItem) => {
      await webStorage.addEntry({
        food: nutritionItemToFood(item),
        unit: "serving",
        amount: 1,
        date: activeDate,
        category,
      });
      await Promise.all([refreshLog(activeDate), refreshSummary()]);
      notify(`Added ${item.name}`);
    },
    [activeDate, category, refreshLog, refreshSummary, notify]
  );

  // Add several confirmed AI items at once (photo lookup).
  const handleAddItems = useCallback(
    async (items: NutritionItem[]) => {
      for (const item of items) {
        await webStorage.addEntry({
          food: nutritionItemToFood(item),
          unit: "serving",
          amount: 1,
          date: activeDate,
          category,
        });
      }
      await Promise.all([refreshLog(activeDate), refreshSummary()]);
      notify(`Added ${items.length} item${items.length === 1 ? "" : "s"}`);
    },
    [activeDate, category, refreshLog, refreshSummary, notify]
  );

  // Refresh log + summary after a recipe is logged.
  const handleRecipeLogged = useCallback(() => {
    void Promise.all([refreshLog(activeDate), refreshSummary()]);
  }, [activeDate, refreshLog, refreshSummary]);

  // Per-section "add" affordance: focus that category in the add panel.
  const handleAddTo = useCallback((c: MealCategory) => {
    setCategory(c);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  return (
    <div className="min-h-screen">
      <Header onUpgrade={upgrade} />

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-6 lg:px-8">
        <div className="mx-auto max-w-md">
          <Tabs
            aria-label="Section"
            items={VIEW_TABS}
            value={view}
            onChange={setView}
          />
        </div>

        <div className="mt-6">
          {view === "log" ? (
            <div className="space-y-6">
              <header className="space-y-1">
                <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
                  {isToday(activeDate) ? "Today" : "Day log"}
                </h1>
                <p className="text-sm text-muted">
                  {isToday(activeDate)
                    ? "Your calories, macros & goal at a glance"
                    : `Logging for ${activeDate}`}
                </p>
              </header>

              <ReminderBanner
                settings={user?.reminderSettings}
                loggedToday={loggedToday}
                onLogIt={handleAddTo}
              />

              <CalorieGoalHero
                totals={totals}
                goal={goal}
                canEditGoal={canEditGoal}
                onSaveGoal={handleSaveGoal}
                macroTargets={resolveMacroTargets(user)}
                energyUnit={energyUnit}
              />

              <WaterCard date={activeDate} goalMl={user?.waterGoalMl} />

              <DaySelector
                activeDate={activeDate}
                summary={summary}
                onSelect={setActiveDate}
              />

              <WeeklyChart summary={summary} goal={goal} />

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger-fg"
                >
                  {error}
                </p>
              )}

              {/* Add panel + meal-grouped log side by side on wide screens. */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:items-start">
                <AddFoodPanel
                  foods={filteredFoods}
                  loading={loading}
                  searchText={searchText}
                  searching={searching}
                  category={category}
                  isGuest={guest}
                  onSearchChange={setSearchText}
                  onCategoryChange={setCategory}
                  onAdd={handleAdd}
                  onDeleteFood={handleDeleteFood}
                  onCreateFood={handleCreateFood}
                  onAddItem={handleAddItem}
                  onAddItems={handleAddItems}
                  onUpgrade={upgrade}
                />

                <div className="space-y-6 lg:sticky lg:top-24">
                  <MealLog
                    entries={entries}
                    onUpdate={handleUpdate}
                    onRemove={handleRemove}
                    onClearDay={handleClearDay}
                    onAddTo={handleAddTo}
                    title={isToday(activeDate) ? "Today's log" : "Day log"}
                    energyUnit={energyUnit}
                  />

                  <RecipesPanel
                    foods={foods}
                    category={category}
                    logDate={activeDate}
                    canCreate={canRecipes}
                    onLogged={handleRecipeLogged}
                  />
                </div>
              </div>
            </div>
          ) : view === "mealPrep" ? (
            canPlan ? (
              <MealPlanner foods={foods} />
            ) : (
              <MealPrepLocked onUpgrade={upgrade} />
            )
          ) : (
            <HealthView />
          )}
        </div>
      </main>
    </div>
  );
}

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured: "Google sign-in isn't configured on this server yet.",
  apple_not_configured: "Apple sign-in isn't configured on this server yet.",
  google_failed: "Google sign-in failed. Please try again.",
  apple_failed: "Apple sign-in failed. Please try again.",
};

function AuthSplash() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <span
        className="h-8 w-8 animate-spin rounded-full border-2 border-brand border-t-transparent"
        aria-label="Loading"
      />
    </div>
  );
}

/** Decides between splash, the auth screen, and the app based on session. */
function AuthGate() {
  const { user, loading } = useAuth();
  const { notify } = useToast();

  // Surface OAuth-not-configured / failure feedback from the ?authError param,
  // then strip it from the URL so it doesn't re-fire.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("authError");
    if (code) {
      notify(
        AUTH_ERROR_MESSAGES[code] ?? "Sign-in failed. Please try again.",
        "error"
      );
      params.delete("authError");
      const qs = params.toString();
      window.history.replaceState(
        {},
        "",
        window.location.pathname + (qs ? `?${qs}` : "")
      );
    }
  }, [notify]);

  if (loading) return <AuthSplash />;
  if (!user) return <AuthScreen />;
  return <HomePageInner />;
}

export default function HomePage() {
  return (
    <AuthProvider>
      <ToastProvider>
        <AuthGate />
      </ToastProvider>
    </AuthProvider>
  );
}
