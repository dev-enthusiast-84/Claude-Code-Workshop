"use client";

import { memo } from "react";
import { macroProgress, roundMacro, type MacroTargets, type Totals } from "@calorie/core";

/**
 * Stacked horizontal macro bar (protein / carbs / fat) by gram weight, with a
 * legend showing grams for each macro. When `targets` are provided, the legend
 * shows progress toward each daily macro goal ("of Yg"); otherwise it shows each
 * macro's share of the day's total macro weight.
 */
const MACROS = [
  { key: "protein", label: "Protein", color: "bg-protein", dot: "bg-protein" },
  { key: "carbs", label: "Carbs", color: "bg-carbs", dot: "bg-carbs" },
  { key: "fat", label: "Fat", color: "bg-fat", dot: "bg-fat" },
] as const;

function MacroBar({
  totals,
  targets,
}: {
  totals: Totals;
  targets?: MacroTargets;
}) {
  const total = totals.protein + totals.carbs + totals.fat;
  const pct = (v: number) => (total > 0 ? (v / total) * 100 : 0);
  const empty = total <= 0;

  const micros = [
    { label: "Fiber", value: `${roundMacro(totals.fiber)} g` },
    { label: "Sugar", value: `${roundMacro(totals.sugar)} g` },
    { label: "Sodium", value: `${Math.round(totals.sodium)} mg` },
  ];

  return (
    <div className="space-y-3">
      <div
        className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-hover"
        role="img"
        aria-label="Macro breakdown by weight"
      >
        {empty ? (
          <div className="h-full w-full bg-surface-hover" />
        ) : (
          MACROS.map((m) => (
            <div
              key={m.key}
              className={`${m.color} h-full transition-[width] duration-500 ease-out`}
              style={{ width: `${pct(totals[m.key])}%` }}
            />
          ))
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        {MACROS.map((m) => (
          <div key={m.key} className="space-y-0.5">
            <div className="flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${m.dot}`}
                aria-hidden="true"
              />
              <span className="text-2xs uppercase tracking-wide text-subtle">
                {m.label}
              </span>
            </div>
            <p className="font-display text-base font-semibold tabular-nums text-foreground">
              {roundMacro(totals[m.key])}
              <span className="ml-0.5 text-2xs font-normal text-subtle">
                {targets ? `/ ${targets[m.key]}g` : "g"}
              </span>
            </p>
            {targets ? (
              <div
                className="mt-1 h-1 w-full overflow-hidden rounded-full bg-surface-hover"
                role="progressbar"
                aria-valuenow={Math.round(macroProgress(totals[m.key], targets[m.key]) * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${m.label} target progress`}
              >
                <div
                  className={`${m.color} h-full rounded-full transition-[width] duration-500`}
                  style={{
                    width: `${macroProgress(totals[m.key], targets[m.key]) * 100}%`,
                  }}
                />
              </div>
            ) : (
              <p className="text-2xs tabular-nums text-subtle">
                {empty ? "0" : Math.round(pct(totals[m.key]))}%
              </p>
            )}
          </div>
        ))}
      </div>

      <ul
        className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-border pt-2 text-2xs text-subtle"
        aria-label="Micronutrients"
      >
        {micros.map((m, i) => (
          <li key={m.label} className="flex items-center gap-2">
            {i > 0 && (
              <span className="text-border" aria-hidden="true">
                ·
              </span>
            )}
            <span>
              <span className="uppercase tracking-wide">{m.label}</span>{" "}
              <span className="font-semibold tabular-nums text-foreground">
                {m.value}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default memo(MacroBar);
