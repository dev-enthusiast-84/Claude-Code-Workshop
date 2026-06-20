"use client";

import { Card, LockOverlay } from "@/components/ui";

/**
 * Guest-facing placeholder for the premium Meal Prep planner. It shows an
 * enticing static preview behind a "sign up to unlock" overlay and, crucially,
 * makes no premium API calls (which would 403 for guests).
 */
export default function MealPrepLocked({
  onUpgrade,
}: {
  onUpgrade?: () => void;
}) {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          Meal Prep
        </h1>
        <p className="text-sm text-muted">
          Plan the week ahead and build your grocery list automatically.
        </p>
      </header>

      <LockOverlay
        locked
        title="Meal Prep is a premium feature"
        description="Create a free account to plan your week ahead and auto-build a grocery list."
        onUpgrade={onUpgrade}
      >
        <div className="space-y-4">
          <div className="flex gap-2 overflow-hidden">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div
                key={d}
                className="flex min-w-[64px] flex-1 flex-col items-center rounded-xl border border-border bg-surface px-2 py-2"
              >
                <span className="text-xs font-semibold text-muted">{d}</span>
                <span className="mt-1 text-2xs tabular-nums text-subtle">
                  0 kcal
                </span>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="h-48" />
            <Card className="h-48" />
          </div>
        </div>
      </LockOverlay>
    </div>
  );
}
