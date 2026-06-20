"use client";

import { useCallback, useEffect, useState } from "react";
import {
  WATER_INCREMENTS_ML,
  formatWater,
  resolveWaterGoal,
  waterProgress,
} from "@calorie/core";
import { webStorage } from "@/lib/webStorage";
import { Button, Card, PlusIcon, cn } from "@/components/ui";

/**
 * Hydration card for the Log view: today's total vs the user's daily water
 * goal, a progress bar, +250 / +500 ml quick-add buttons, and an undo/clear.
 */
export default function WaterCard({
  date,
  goalMl,
}: {
  /** The active log day (ISO date). */
  date: string;
  /** The user's configured water goal in ml (undefined → default). */
  goalMl: number | undefined;
}) {
  const goal = resolveWaterGoal(goalMl);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setTotal(await webStorage.getWater!(date));
  }, [date]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const t = await webStorage.getWater!(date);
      if (!cancelled) setTotal(t);
    })();
    return () => {
      cancelled = true;
    };
  }, [date]);

  const add = useCallback(
    async (ml: number) => {
      setBusy(true);
      try {
        setTotal(await webStorage.addWater!(date, ml));
      } finally {
        setBusy(false);
      }
    },
    [date]
  );

  const clear = useCallback(async () => {
    setBusy(true);
    try {
      await webStorage.clearWater!(date);
      await refresh();
    } finally {
      setBusy(false);
    }
  }, [date, refresh]);

  const progress = waterProgress(total, goal);
  const met = total >= goal;

  return (
    <Card className="overflow-hidden p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-foreground">
          <span className="mr-1.5" aria-hidden="true">
            💧
          </span>
          Water
        </h2>
        {total > 0 && (
          <Button variant="ghost" size="sm" disabled={busy} onClick={clear}>
            Clear
          </Button>
        )}
      </div>

      <div className="space-y-4">
        <p className="font-display text-2xl font-bold tabular-nums text-foreground">
          {formatWater(total)}
          <span className="ml-1 text-sm font-medium text-muted">
            / {formatWater(goal)}
          </span>
          {met && (
            <span className="ml-2 align-middle text-xs font-semibold text-success-fg">
              Goal met
            </span>
          )}
        </p>

        <div
          className="h-2 w-full overflow-hidden rounded-full bg-surface-hover"
          role="progressbar"
          aria-valuenow={Math.round(progress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Hydration progress"
        >
          <div
            className={cn(
              "h-full rounded-full bg-brand transition-[width] duration-700 ease-out",
              met && "bg-success"
            )}
            style={{ width: `${Math.max(progress * 100, total > 0 ? 3 : 0)}%` }}
          />
        </div>

        <div className="flex gap-2">
          {WATER_INCREMENTS_ML.map((ml) => (
            <Button
              key={ml}
              size="sm"
              fullWidth
              variant="secondary"
              disabled={busy}
              onClick={() => void add(ml)}
            >
              <PlusIcon className="h-3.5 w-3.5" />
              {ml} ml
            </Button>
          ))}
        </div>
      </div>
    </Card>
  );
}
