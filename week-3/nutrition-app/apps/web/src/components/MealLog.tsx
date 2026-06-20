"use client";

import { memo, useCallback } from "react";
import {
  computeTotals,
  energyUnitLabel,
  energyValue,
  entryTotals,
  groupByCategory,
  roundMacro,
  type EnergyUnit,
  type LogEntry,
  type MealCategory,
  type Unit,
} from "@calorie/core";
import QuantityControl from "./QuantityControl";
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CloseIcon,
  ListIcon,
  PlusIcon,
} from "@/components/ui";

const EntryCard = memo(function EntryCard({
  entry,
  onUpdate,
  onRemove,
  energyUnit,
}: {
  entry: LogEntry;
  onUpdate: (entryId: string, unit: Unit, amount: number) => void;
  onRemove: (entryId: string) => void;
  energyUnit: EnergyUnit;
}) {
  const t = entryTotals(entry);
  const handleChange = useCallback(
    (unit: Unit, amount: number) => onUpdate(entry.entryId, unit, amount),
    [entry.entryId, onUpdate]
  );
  const handleRemove = useCallback(
    () => onRemove(entry.entryId),
    [entry.entryId, onRemove]
  );

  return (
    <li className="animate-fade-in rounded-xl border border-border bg-surface-2/40 p-3 transition-colors hover:border-border-strong hover:bg-surface-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {entry.food.name}
          </p>
          <p className="truncate text-2xs text-subtle">{entry.food.servingSize}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded-lg bg-brand/15 px-2 py-1 font-display text-xs font-bold tabular-nums text-brand-fg">
            {energyValue(t.calories, energyUnit)}
            <span className="ml-0.5 text-[0.6rem] font-medium">
              {energyUnitLabel(energyUnit)}
            </span>
          </span>
          <button
            type="button"
            aria-label={`Remove ${entry.food.name}`}
            onClick={handleRemove}
            className="rounded-lg p-1.5 text-subtle transition-colors hover:bg-danger/15 hover:text-danger-fg"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-2xs text-muted">
          <span>
            <span className="text-subtle">P</span>{" "}
            <span className="tabular-nums">{roundMacro(t.protein)}g</span>
          </span>
          <span>
            <span className="text-subtle">C</span>{" "}
            <span className="tabular-nums">{roundMacro(t.carbs)}g</span>
          </span>
          <span>
            <span className="text-subtle">F</span>{" "}
            <span className="tabular-nums">{roundMacro(t.fat)}g</span>
          </span>
        </div>
        <QuantityControl
          unit={entry.unit}
          amount={entry.amount}
          onChange={handleChange}
        />
      </div>
    </li>
  );
});

function MealLog({
  entries,
  onUpdate,
  onRemove,
  onClearDay,
  onAddTo,
  title = "Today's log",
  energyUnit = "kcal",
}: {
  entries: LogEntry[];
  onUpdate: (entryId: string, unit: Unit, amount: number) => void;
  onRemove: (entryId: string) => void;
  onClearDay: () => void;
  /** Jump the add panel to a category (per-section "add" affordance). */
  onAddTo?: (category: MealCategory) => void;
  title?: string;
  energyUnit?: EnergyUnit;
}) {
  const groups = groupByCategory(entries);
  const isEmpty = entries.length === 0;

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {!isEmpty && (
          <Button variant="ghost" size="sm" onClick={onClearDay}>
            Clear day
          </Button>
        )}
      </CardHeader>

      {isEmpty ? (
        <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover text-muted">
            <ListIcon className="h-5 w-5" />
          </span>
          <p className="text-sm font-medium text-foreground">Nothing logged yet</p>
          <p className="max-w-xs text-xs text-muted">
            Add a food to start tracking your calories and macros for the day.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {groups.map((group) => {
            const subtotal = energyValue(
              computeTotals(group.entries).calories,
              energyUnit
            );
            const has = group.entries.length > 0;
            return (
              <section key={group.category} className="px-4 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-base" aria-hidden="true">
                      {group.emoji}
                    </span>
                    <h3 className="text-sm font-semibold text-foreground">
                      {group.label}
                    </h3>
                    {has && (
                      <span className="font-display text-2xs font-semibold tabular-nums text-subtle">
                        {subtotal} {energyUnitLabel(energyUnit)}
                      </span>
                    )}
                  </div>
                  {onAddTo && (
                    <button
                      type="button"
                      onClick={() => onAddTo(group.category)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-2xs font-semibold text-brand-fg transition-colors hover:bg-brand/10"
                    >
                      <PlusIcon className="h-3.5 w-3.5" />
                      Add
                    </button>
                  )}
                </div>

                {has ? (
                  <ul className="mt-2.5 space-y-2">
                    {group.entries.map((entry) => (
                      <EntryCard
                        key={entry.entryId}
                        entry={entry}
                        onUpdate={onUpdate}
                        onRemove={onRemove}
                        energyUnit={energyUnit}
                      />
                    ))}
                  </ul>
                ) : (
                  <button
                    type="button"
                    onClick={() => onAddTo?.(group.category)}
                    className="mt-2 w-full rounded-xl border border-dashed border-border px-3 py-2.5 text-left text-2xs text-subtle transition-colors hover:border-border-strong hover:text-muted"
                  >
                    No {group.label.toLowerCase()} logged — add something
                  </button>
                )}
              </section>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export default memo(MealLog);
