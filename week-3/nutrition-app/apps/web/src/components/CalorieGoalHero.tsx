"use client";

import { memo, useEffect, useState } from "react";
import {
  caloriesRemaining,
  energyUnitLabel,
  energyValue,
  goalColorToken,
  goalProgress,
  goalStatus,
  normalizeGoal,
  roundCalories,
  type EnergyUnit,
  type MacroTargets,
  type Totals,
} from "@calorie/core";
import MacroBar from "./MacroBar";
import {
  Button,
  Card,
  CheckIcon,
  CloseIcon,
  LockIcon,
  MinusIcon,
  PencilIcon,
  PlusIcon,
  cn,
} from "@/components/ui";

const RADIUS = 72;
const STROKE = 12;
const CIRC = 2 * Math.PI * RADIUS;

const STATUS_STROKE: Record<string, string> = {
  success: "stroke-success",
  warning: "stroke-warning",
  danger: "stroke-danger",
};
const STATUS_TEXT: Record<string, string> = {
  success: "text-success-fg",
  warning: "text-warning-fg",
  danger: "text-danger-fg",
};
const STATUS_BAR: Record<string, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

function ProgressRing({
  consumed,
  goal,
  energyUnit,
}: {
  consumed: number;
  goal: number;
  energyUnit: EnergyUnit;
}) {
  const status = goalStatus(consumed, goal);
  const token = goalColorToken(status);
  const progress = goalProgress(consumed, goal);
  const remaining = caloriesRemaining(consumed, goal);
  const over = remaining < 0;
  const unitLabel = energyUnitLabel(energyUnit);

  return (
    <div className="relative h-44 w-44 shrink-0">
      <svg
        viewBox="0 0 168 168"
        className="h-full w-full -rotate-90"
        role="img"
        aria-label={`${energyValue(consumed, energyUnit)} of ${energyValue(goal, energyUnit)} ${unitLabel} consumed`}
      >
        <circle
          cx="84"
          cy="84"
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE}
          className="stroke-surface-hover"
        />
        <circle
          cx="84"
          cy="84"
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={CIRC}
          strokeDashoffset={CIRC * (1 - progress)}
          className={cn(
            "transition-[stroke-dashoffset] duration-700 ease-out",
            STATUS_STROKE[token]
          )}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className={cn(
            "font-display text-4xl font-extrabold leading-none tabular-nums",
            STATUS_TEXT[token]
          )}
        >
          {energyValue(Math.abs(remaining), energyUnit)}
        </span>
        <span className="mt-1 text-2xs font-medium uppercase tracking-wide text-subtle">
          {over ? `${unitLabel} over` : `${unitLabel} left`}
        </span>
      </div>
    </div>
  );
}

function GoalEditor({
  goal,
  onSave,
  onCancel,
}: {
  goal: number;
  onSave: (goal: number) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(goal);
  const step = (delta: number) => setValue((v) => normalizeGoal(v + delta));

  return (
    <div className="flex items-center gap-2">
      <Button
        size="icon"
        variant="secondary"
        aria-label="Decrease goal"
        onClick={() => step(-50)}
      >
        <MinusIcon className="h-4 w-4" />
      </Button>
      <input
        type="number"
        inputMode="numeric"
        aria-label="Daily calorie goal"
        value={Number.isFinite(value) ? value : ""}
        onChange={(e) =>
          setValue(e.target.value === "" ? 0 : Number(e.target.value))
        }
        className="h-9 w-24 rounded-xl border border-border bg-surface-2 px-2 text-center font-display text-base font-semibold tabular-nums text-foreground focus:border-brand focus:bg-surface"
      />
      <Button
        size="icon"
        variant="secondary"
        aria-label="Increase goal"
        onClick={() => step(50)}
      >
        <PlusIcon className="h-4 w-4" />
      </Button>
      <Button
        size="icon"
        aria-label="Save goal"
        onClick={() => onSave(normalizeGoal(value))}
      >
        <CheckIcon className="h-4 w-4" />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        aria-label="Cancel"
        onClick={onCancel}
      >
        <CloseIcon className="h-4 w-4" />
      </Button>
    </div>
  );
}

function CalorieGoalHero({
  totals,
  goal,
  canEditGoal,
  onSaveGoal,
  macroTargets,
  energyUnit = "kcal",
}: {
  totals: Totals;
  goal: number;
  canEditGoal: boolean;
  onSaveGoal: (goal: number) => Promise<void> | void;
  macroTargets?: MacroTargets;
  energyUnit?: EnergyUnit;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Close the editor if the goal is refreshed from elsewhere.
  useEffect(() => {
    setEditing(false);
  }, [goal]);

  const consumed = roundCalories(totals.calories);
  const status = goalStatus(consumed, goal);
  const token = goalColorToken(status);
  const progress = goalProgress(consumed, goal);

  async function handleSave(next: number) {
    setSaving(true);
    try {
      await onSaveGoal(next);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="overflow-hidden p-5 sm:p-6">
      <div className="grid gap-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
        <div className="flex justify-center">
          <ProgressRing consumed={consumed} goal={goal} energyUnit={energyUnit} />
        </div>

        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-2xs font-medium uppercase tracking-wide text-subtle">
                Today
              </p>
              <p className="font-display text-2xl font-bold tabular-nums text-foreground">
                {energyValue(consumed, energyUnit)}
                <span className="ml-1 text-sm font-medium text-muted">
                  / {energyValue(goal, energyUnit)} {energyUnitLabel(energyUnit)}
                </span>
              </p>
            </div>

            {editing ? (
              <GoalEditor
                goal={goal}
                onSave={handleSave}
                onCancel={() => setEditing(false)}
              />
            ) : canEditGoal ? (
              <Button
                size="sm"
                variant="secondary"
                loading={saving}
                onClick={() => setEditing(true)}
              >
                <PencilIcon className="h-3.5 w-3.5" />
                Edit goal
              </Button>
            ) : (
              <span
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-2xs font-medium text-subtle"
                title="Sign up to set a personal calorie goal"
              >
                <LockIcon className="h-3.5 w-3.5" />
                Goal locked
              </span>
            )}
          </div>

          {/* Thin linear progress. */}
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-surface-hover"
            role="progressbar"
            aria-valuenow={Math.round(progress * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-700 ease-out",
                STATUS_BAR[token]
              )}
              style={{ width: `${Math.max(progress * 100, consumed > 0 ? 3 : 0)}%` }}
            />
          </div>

          <MacroBar totals={totals} targets={macroTargets} />
        </div>
      </div>
    </Card>
  );
}

export default memo(CalorieGoalHero);
