"use client";

import { memo } from "react";
import { roundCalories, roundMacro, type Totals } from "@calorie/core";

function Macro({
  label,
  value,
  unit,
  accent,
}: {
  label: string;
  value: number;
  unit: string;
  accent: string;
}) {
  return (
    <div className="flex flex-col items-center sm:items-end">
      <span className="text-base font-semibold tabular-nums text-foreground sm:text-lg">
        {roundMacro(value)}
        <span className="ml-0.5 text-2xs font-normal text-subtle">{unit}</span>
      </span>
      <span className="flex items-center gap-1 text-2xs uppercase tracking-wide text-subtle">
        <span className={`h-1.5 w-1.5 rounded-full ${accent}`} aria-hidden="true" />
        {label}
      </span>
    </div>
  );
}

function CalorieSummary({ totals }: { totals: Totals }) {
  return (
    <div className="sticky top-0 z-20 border-b border-border bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-3.5 lg:px-8">
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-bold tabular-nums text-brand-fg sm:text-4xl">
            {roundCalories(totals.calories)}
          </span>
          <span className="text-sm text-muted">kcal today</span>
        </div>
        <div className="flex gap-5 sm:gap-7">
          <Macro label="Protein" value={totals.protein} unit="g" accent="bg-protein" />
          <Macro label="Carbs" value={totals.carbs} unit="g" accent="bg-carbs" />
          <Macro label="Fat" value={totals.fat} unit="g" accent="bg-fat" />
        </div>
      </div>
    </div>
  );
}

export default memo(CalorieSummary);
