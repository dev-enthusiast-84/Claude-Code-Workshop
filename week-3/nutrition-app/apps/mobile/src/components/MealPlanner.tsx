import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import {
  entryTotals,
  isToday,
  roundCalories,
  shortLabel,
  upcomingWeek,
  type Food,
  type MealPlanEntry,
} from "@calorie/core";
import { nativeStorage } from "@/lib/nativeStorage";
import { GroceryList } from "./GroceryList";
import { SearchBar } from "./SearchBar";
import { Card, EmptyState, SectionHeader } from "@/components/ui";

interface MealPlannerProps {
  foods: Food[];
}

/** A planned-meal row with a remove control. */
const PlanRow = memo(function PlanRow({
  entry,
  onRemove,
}: {
  entry: MealPlanEntry;
  onRemove: (planId: string) => void;
}) {
  const cals = roundCalories(entryTotals(entry).calories);
  return (
    <Card variant="row" className="flex-row items-center justify-between">
      <View className="flex-1 pr-2">
        <Text
          className="text-body font-semibold text-content"
          numberOfLines={1}
        >
          {entry.food.name}
        </Text>
        <Text className="mt-0.5 text-caption text-content-muted">
          {cals} kcal · {entry.food.servingSize}
        </Text>
      </View>
      <Pressable
        onPress={() => onRemove(entry.planId)}
        accessibilityRole="button"
        accessibilityLabel={`Remove ${entry.food.name} from plan`}
        hitSlop={8}
        style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        className="h-9 w-9 items-center justify-center rounded-field bg-surface-subtle"
      >
        <Text className="text-bodyLg font-bold text-content-muted">×</Text>
      </Pressable>
    </Card>
  );
});

/** A selectable food row used to add an item to the active plan day. */
const AddRow = memo(function AddRow({
  food,
  onAdd,
}: {
  food: Food;
  onAdd: (food: Food) => void;
}) {
  return (
    <Pressable
      onPress={() => onAdd(food)}
      accessibilityRole="button"
      accessibilityLabel={`Add ${food.name} to plan`}
      style={({ pressed }) => ({
        opacity: pressed ? 0.85 : 1,
        transform: [{ scale: pressed ? 0.995 : 1 }],
      })}
    >
      <Card variant="row" className="flex-row items-center">
        <View className="flex-1 pr-2">
          <Text
            className="text-body font-semibold text-content"
            numberOfLines={1}
          >
            {food.name}
          </Text>
          <Text className="mt-0.5 text-caption text-content-muted">
            {food.servingSize} · {roundCalories(food.calories)} kcal
          </Text>
        </View>
        <View className="h-8 w-8 items-center justify-center rounded-field bg-brand-soft">
          <Text className="text-bodyLg font-bold text-brand-dark">+</Text>
        </View>
      </Card>
    </Pressable>
  );
});

/** A single day cell in the upcoming-week strip. */
const WeekDay = memo(function WeekDay({
  date,
  calories,
  active,
  onSelect,
}: {
  date: string;
  calories: number;
  active: boolean;
  onSelect: (date: string) => void;
}) {
  const label = isToday(date) ? "Today" : shortLabel(date);
  return (
    <Pressable
      onPress={() => onSelect(date)}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${label}, ${calories} kilocalories planned`}
      style={({ pressed }) => ({ opacity: pressed && !active ? 0.6 : 1 })}
      className={`min-h-[56px] w-16 items-center justify-center rounded-card border px-2 py-2.5 ${
        active ? "border-brand bg-brand" : "border-line bg-surface"
      }`}
    >
      <Text
        className={`text-caption font-semibold ${
          active ? "text-brand-on" : "text-content-secondary"
        }`}
      >
        {label}
      </Text>
      <Text
        className={`mt-1 text-caption font-bold ${
          active ? "text-brand-on" : "text-content"
        }`}
      >
        {calories}
      </Text>
    </Pressable>
  );
});

/** Upcoming-week meal-prep planner with a day strip + consolidated grocery list. */
export function MealPlanner({ foods }: MealPlannerProps) {
  const week = useMemo(() => upcomingWeek(), []);
  const [activeDate, setActiveDate] = useState<string>(() => week[0]);
  const [entries, setEntries] = useState<MealPlanEntry[]>([]);
  const [searchText, setSearchText] = useState("");

  const refresh = useCallback(async () => {
    setEntries(await nativeStorage.getMealPlan(week[0], week[6]));
  }, [week]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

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
    const q = searchText.trim().toLowerCase();
    if (!q) return foods;
    return foods.filter((f) => f.name.toLowerCase().includes(q));
  }, [foods, searchText]);

  const handleAdd = useCallback(
    async (food: Food) => {
      await nativeStorage.addMealPlanEntry({
        food,
        unit: "serving",
        amount: 1,
        date: activeDate,
      });
      await refresh();
    },
    [activeDate, refresh]
  );

  const handleRemove = useCallback(
    async (planId: string) => {
      await nativeStorage.removeMealPlanEntry(planId);
      await refresh();
    },
    [refresh]
  );

  const handleClearWeek = useCallback(async () => {
    await nativeStorage.clearMealPlan(week[0], week[6]);
    await refresh();
  }, [week, refresh]);

  const dayLabel = useMemo(
    () => (isToday(activeDate) ? "Today" : shortLabel(activeDate)),
    [activeDate]
  );

  return (
    <View className="gap-4">
      {/* Upcoming-week strip */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        className="py-1"
        accessibilityLabel="Select a day in the upcoming week"
      >
        {week.map((date) => (
          <WeekDay
            key={date}
            date={date}
            calories={roundCalories(caloriesByDate.get(date) ?? 0)}
            active={date === activeDate}
            onSelect={setActiveDate}
          />
        ))}
      </ScrollView>

      {/* Active day's planned items */}
      <View className="gap-2 px-gutter">
        <SectionHeader
          title={`${dayLabel} · planned`}
          subtitle={
            dayEntries.length > 0
              ? `${dayEntries.length} item${dayEntries.length === 1 ? "" : "s"}`
              : undefined
          }
        />
        {dayEntries.length === 0 ? (
          <EmptyState
            icon="🗓️"
            title="Nothing planned yet"
            description="Add foods below to plan this day's meals."
          />
        ) : (
          dayEntries.map((entry) => (
            <PlanRow key={entry.planId} entry={entry} onRemove={handleRemove} />
          ))
        )}
      </View>

      {/* Add foods to the active day */}
      <View className="gap-2">
        <View className="px-gutter">
          <SectionHeader title="Add to plan" />
        </View>
        <SearchBar value={searchText} onChangeText={setSearchText} />
        <View className="gap-2 px-gutter">
          {filteredFoods.length === 0 ? (
            <EmptyState
              compact
              icon="🔎"
              title="No foods match your search"
              description="Try a different term."
            />
          ) : (
            filteredFoods.map((food) => (
              <AddRow key={food.id} food={food} onAdd={handleAdd} />
            ))
          )}
        </View>
      </View>

      <GroceryList entries={entries} onClearWeek={handleClearWeek} />
    </View>
  );
}
