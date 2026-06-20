"use client";

import { memo } from "react";
import { MEAL_CATEGORIES, type MealCategory } from "@calorie/core";
import { cn } from "@/components/ui";

/** Compact meal-category picker used when adding foods. */
function CategorySelector({
  value,
  onChange,
  className,
}: {
  value: MealCategory;
  onChange: (category: MealCategory) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label="Meal category"
      className={cn(
        "grid grid-cols-4 gap-1 rounded-xl border border-border bg-surface p-1",
        className
      )}
    >
      {MEAL_CATEGORIES.map((c) => {
        const active = c.id === value;
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(c.id)}
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-2xs font-semibold transition-colors",
              active
                ? "bg-brand text-white shadow-card"
                : "text-muted hover:bg-surface-hover hover:text-foreground"
            )}
          >
            <span className="text-sm" aria-hidden="true">
              {c.emoji}
            </span>
            {c.label}
          </button>
        );
      })}
    </div>
  );
}

export default memo(CategorySelector);
