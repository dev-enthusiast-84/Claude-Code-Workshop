"use client";

import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  entryTotals,
  isToday,
  roundCalories,
  shortLabel,
  upcomingWeek,
  type Food,
  type MealPlanEntry,
} from "@calorie/core";
import { webStorage } from "@/lib/webStorage";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import SearchBar from "@/components/SearchBar";
import GroceryList from "@/components/GroceryList";
import {
  Card,
  CloseIcon,
  EmptyState,
  PlusIcon,
  SearchIcon,
  cn,
  useToast,
} from "@/components/ui";

const AddFoodButton = memo(function AddFoodButton({
  food,
  onAdd,
}: {
  food: Food;
  onAdd: (food: Food) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onAdd(food)}
      className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2.5 text-left transition-all duration-150 hover:border-brand/50 hover:bg-brand/5"
    >
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-foreground">
          {food.name}
        </span>
        <span className="block text-2xs text-subtle">
          {roundCalories(food.calories)} kcal · {food.servingSize}
        </span>
      </span>
      <span className="shrink-0 text-brand-fg" aria-hidden="true">
        <PlusIcon className="h-4 w-4" />
      </span>
    </button>
  );
});

export default function MealPlanner({ foods }: { foods: Food[] }) {
  const week = useMemo(() => upcomingWeek(), []);
  const [activeDate, setActiveDate] = useState<string>(() => week[0]);
  const [entries, setEntries] = useState<MealPlanEntry[]>([]);
  const [searchText, setSearchText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const debouncedSearch = useDebouncedValue(searchText, 200);
  const { notify } = useToast();

  const refresh = useCallback(async () => {
    setEntries(await webStorage.getMealPlan(week[0], week[6]));
  }, [week]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setError(null);
      try {
        const plan = await webStorage.getMealPlan(week[0], week[6]);
        if (!cancelled) setEntries(plan);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to load meal plan.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [week]);

  // Per-day planned-calorie subtotals.
  const caloriesByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of entries) {
      const prev = map.get(entry.planDate) ?? 0;
      map.set(entry.planDate, prev + entryTotals(entry).calories);
    }
    return map;
  }, [entries]);

  const dayEntries = useMemo(
    () => entries.filter((e) => e.planDate === activeDate),
    [entries, activeDate]
  );

  const filteredFoods = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return foods;
    return foods.filter((f) => f.name.toLowerCase().includes(q));
  }, [foods, debouncedSearch]);

  const handleAdd = useCallback(
    async (food: Food) => {
      await webStorage.addMealPlanEntry({
        food,
        unit: "serving",
        amount: 1,
        date: activeDate,
      });
      await refresh();
      notify(`Added ${food.name} to the plan`);
    },
    [activeDate, refresh, notify]
  );

  const handleRemove = useCallback(
    async (planId: string) => {
      await webStorage.removeMealPlanEntry(planId);
      await refresh();
    },
    [refresh]
  );

  const handleClearWeek = useCallback(async () => {
    await webStorage.clearMealPlan(week[0], week[6]);
    await refresh();
    notify("Cleared the week's plan");
  }, [week, refresh, notify]);

  const searching = debouncedSearch.trim().length > 0;
  const dayLabel = isToday(activeDate) ? "Today" : shortLabel(activeDate);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Meal Prep
        </h1>
        <p className="text-sm text-muted">
          Plan the week ahead and build your grocery list automatically.
        </p>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error}
        </p>
      )}

      {/* Upcoming-week strip */}
      <div
        className="flex gap-2 overflow-x-auto pb-1"
        role="group"
        aria-label="Select plan day"
      >
        {week.map((date) => {
          const active = date === activeDate;
          const calories = roundCalories(caloriesByDate.get(date) ?? 0);
          const today = isToday(date);
          return (
            <button
              key={date}
              type="button"
              aria-pressed={active}
              onClick={() => setActiveDate(date)}
              className={cn(
                "flex min-w-[64px] flex-1 flex-col items-center rounded-xl border px-2 py-2 transition-all duration-150",
                active
                  ? "border-brand bg-brand/10 text-brand-fg shadow-glow-brand"
                  : "border-border bg-surface text-muted hover:border-border-strong hover:bg-surface-hover hover:text-foreground"
              )}
            >
              <span className="text-xs font-semibold">
                {today ? "Today" : shortLabel(date)}
              </span>
              <span className="mt-1 text-2xs tabular-nums text-subtle">
                {calories} kcal
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Active day's planned items + add foods */}
        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
              {dayLabel} · planned
            </h2>
            {dayEntries.length === 0 ? (
              <EmptyState
                title="Nothing planned for this day"
                description="Pick foods below to plan meals for this day."
              />
            ) : (
              <Card className="overflow-hidden">
                <ul className="divide-y divide-border">
                  {dayEntries.map((entry) => (
                    <li
                      key={entry.planId}
                      className="flex animate-fade-in items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-surface-2/60"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {entry.food.name}
                        </p>
                        <p className="mt-0.5 text-xs text-subtle">
                          {roundCalories(entryTotals(entry).calories)} kcal ·{" "}
                          {entry.food.servingSize}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${entry.food.name}`}
                        onClick={() => handleRemove(entry.planId)}
                        className="rounded-lg p-1.5 text-subtle transition-colors hover:bg-danger/15 hover:text-danger"
                      >
                        <CloseIcon className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
              Add to plan
            </h2>
            <SearchBar value={searchText} onChange={setSearchText} />
            {filteredFoods.length === 0 ? (
              <EmptyState
                icon={<SearchIcon />}
                title={searching ? "No matching foods" : "No foods available"}
                description={
                  searching ? "Try a different search term." : undefined
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {filteredFoods.map((food) => (
                  <AddFoodButton key={food.id} food={food} onAdd={handleAdd} />
                ))}
              </div>
            )}
          </section>
        </div>

        <GroceryList entries={entries} onClearWeek={handleClearWeek} />
      </div>
    </div>
  );
}
