"use client";

import { memo, useCallback } from "react";
import {
  entryTotals,
  roundCalories,
  type LogEntry,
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
} from "@/components/ui";

const LogRow = memo(function LogRow({
  entry,
  onUpdate,
  onRemove,
}: {
  entry: LogEntry;
  onUpdate: (entryId: string, unit: Unit, amount: number) => void;
  onRemove: (entryId: string) => void;
}) {
  const totals = entryTotals(entry);
  const handleChange = useCallback(
    (unit: Unit, amount: number) => onUpdate(entry.entryId, unit, amount),
    [entry.entryId, onUpdate]
  );
  const handleRemove = useCallback(
    () => onRemove(entry.entryId),
    [entry.entryId, onRemove]
  );

  return (
    <li className="flex animate-fade-in flex-col gap-2 px-4 py-3 transition-colors hover:bg-surface-2/60 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">
          {entry.food.name}
        </p>
        <p className="text-xs font-semibold tabular-nums text-brand-fg">
          {roundCalories(totals.calories)} kcal
        </p>
      </div>
      <div className="flex items-center gap-2">
        <QuantityControl
          unit={entry.unit}
          amount={entry.amount}
          onChange={handleChange}
        />
        <button
          type="button"
          aria-label={`Remove ${entry.food.name}`}
          onClick={handleRemove}
          className="rounded-lg p-1.5 text-subtle transition-colors hover:bg-danger/15 hover:text-danger"
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      </div>
    </li>
  );
});

function FoodLog({
  entries,
  onUpdate,
  onRemove,
  onClearDay,
  title = "Today's log",
}: {
  entries: LogEntry[];
  onUpdate: (entryId: string, unit: Unit, amount: number) => void;
  onRemove: (entryId: string) => void;
  onClearDay: () => void;
  title?: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {entries.length > 0 && (
          <Button variant="ghost" size="sm" onClick={onClearDay}>
            Clear day
          </Button>
        )}
      </CardHeader>

      {entries.length === 0 ? (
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
        <ul className="divide-y divide-border">
          {entries.map((entry) => (
            <LogRow
              key={entry.entryId}
              entry={entry}
              onUpdate={onUpdate}
              onRemove={onRemove}
            />
          ))}
        </ul>
      )}
    </Card>
  );
}

export default memo(FoodLog);
