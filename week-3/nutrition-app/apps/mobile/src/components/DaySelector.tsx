import { memo, useMemo } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import {
  isToday,
  last7Days,
  roundCalories,
  shortLabel,
  type DayTotal,
} from "@calorie/core";

interface DaySelectorProps {
  activeDate: string;
  summary: DayTotal[];
  onSelect: (date: string) => void;
}

interface DayChipProps {
  date: string;
  calories: number;
  active: boolean;
  onSelect: (date: string) => void;
}

const DayChip = memo(function DayChip({
  date,
  calories,
  active,
  onSelect,
}: DayChipProps) {
  const label = isToday(date) ? "Today" : shortLabel(date);
  return (
    <Pressable
      onPress={() => onSelect(date)}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${label}, ${calories} kilocalories`}
      style={({ pressed }) => ({ opacity: pressed && !active ? 0.6 : 1 })}
      className={`min-h-[60px] w-16 items-center justify-center rounded-card border px-2 py-2.5 ${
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
      <View
        className={`mt-1 h-1 w-4 rounded-pill ${
          active ? "bg-brand-muted" : "bg-transparent"
        }`}
      />
    </Pressable>
  );
});

/** Horizontal strip of the last 7 days with per-day calories; highlights active. */
function DaySelectorImpl({ activeDate, summary, onSelect }: DaySelectorProps) {
  const days = useMemo(() => last7Days(), []);
  const caloriesByDate = useMemo(
    () => new Map(summary.map((d) => [d.date, d.calories])),
    [summary]
  );

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
      className="py-1"
      accessibilityLabel="Select a day from the last 7 days"
    >
      {days.map((date) => (
        <DayChip
          key={date}
          date={date}
          calories={roundCalories(caloriesByDate.get(date) ?? 0)}
          active={date === activeDate}
          onSelect={onSelect}
        />
      ))}
    </ScrollView>
  );
}

export const DaySelector = memo(DaySelectorImpl);
