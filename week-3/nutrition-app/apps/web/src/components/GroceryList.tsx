"use client";

import { memo, useMemo } from "react";
import {
  buildGroceryList,
  roundCalories,
  type MealPlanEntry,
} from "@calorie/core";
import {
  Button,
  CartIcon,
  EmptyState,
} from "@/components/ui";

function GroceryList({
  entries,
  onClearWeek,
}: {
  entries: MealPlanEntry[];
  onClearWeek: () => void;
}) {
  const items = useMemo(() => buildGroceryList(entries), [entries]);
  const totalCalories = useMemo(
    () => items.reduce((sum, item) => sum + item.calories, 0),
    [items]
  );

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted">
          <CartIcon className="h-4 w-4" />
          Grocery list
        </h2>
        {items.length > 0 && (
          <Button variant="ghost" size="sm" onClick={onClearWeek}>
            Clear week
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<CartIcon />}
          title="No groceries yet"
          description="Plan some meals for the week and your shopping list will build itself."
        />
      ) : (
        <>
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
            {items.map((item) => (
              <li
                key={item.name}
                className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-surface-2/60"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {item.name}
                  </p>
                  <p className="mt-0.5 text-xs text-subtle">
                    {item.totalGrams} g · ~{item.totalServings} serving
                    {item.totalServings === 1 ? "" : "s"}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-semibold tabular-nums text-brand-fg">
                  {item.calories} kcal
                </span>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-between rounded-2xl border border-brand/30 bg-brand/5 px-4 py-3">
            <span className="text-xs font-medium text-muted">
              {items.length} item{items.length === 1 ? "" : "s"}
            </span>
            <span className="text-sm font-semibold tabular-nums text-brand-fg">
              {roundCalories(totalCalories)} kcal total
            </span>
          </div>
        </>
      )}
    </section>
  );
}

export default memo(GroceryList);
