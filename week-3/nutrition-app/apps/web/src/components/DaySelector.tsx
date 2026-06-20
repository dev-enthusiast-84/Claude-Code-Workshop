"use client";

import { memo, useMemo } from "react";
import {
  isToday,
  last7Days,
  roundCalories,
  shortLabel,
  type DayTotal,
} from "@calorie/core";
import { cn } from "@/components/ui";

function DaySelector({
  activeDate,
  summary,
  onSelect,
}: {
  activeDate: string;
  summary: DayTotal[];
  onSelect: (date: string) => void;
}) {
  const days = useMemo(() => last7Days(), []);
  const caloriesByDate = useMemo(
    () => new Map(summary.map((d) => [d.date, d.calories])),
    [summary]
  );

  return (
    <div
      className="flex gap-2 overflow-x-auto pb-1"
      role="group"
      aria-label="Select day"
    >
      {days.map((date) => {
        const active = date === activeDate;
        const calories = roundCalories(caloriesByDate.get(date) ?? 0);
        const today = isToday(date);
        return (
          <button
            key={date}
            type="button"
            aria-pressed={active}
            aria-label={`${today ? "Today" : shortLabel(date)}, ${calories} kcal`}
            onClick={() => onSelect(date)}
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
  );
}

export default memo(DaySelector);
