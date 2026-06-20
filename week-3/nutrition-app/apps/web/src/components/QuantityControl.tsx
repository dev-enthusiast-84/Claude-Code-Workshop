"use client";

import { memo } from "react";
import type { Unit } from "@calorie/core";
import { cn } from "@/components/ui";

const UNITS: { value: Unit; label: string }[] = [
  { value: "serving", label: "Serving" },
  { value: "gram", label: "Gram" },
];

function QuantityControl({
  unit,
  amount,
  onChange,
}: {
  unit: Unit;
  amount: number;
  onChange: (unit: Unit, amount: number) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <div
        className="inline-flex overflow-hidden rounded-lg border border-border"
        role="group"
        aria-label="Unit"
      >
        {UNITS.map((u) => {
          const active = unit === u.value;
          return (
            <button
              key={u.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(u.value, amount)}
              className={cn(
                "px-2.5 py-1 text-xs font-medium transition-colors duration-150",
                active
                  ? "bg-brand/20 text-brand-fg"
                  : "bg-surface-2 text-muted hover:text-foreground"
              )}
            >
              {u.label}
            </button>
          );
        })}
      </div>
      <label className="sr-only" htmlFor={`qty-${unit}`}>
        Amount in {unit === "serving" ? "servings" : "grams"}
      </label>
      <input
        id={`qty-${unit}`}
        type="number"
        step="any"
        min="0"
        inputMode="decimal"
        value={Number.isFinite(amount) ? amount : ""}
        onChange={(e) => {
          const next = e.target.value === "" ? 0 : Number(e.target.value);
          onChange(unit, Number.isNaN(next) ? 0 : next);
        }}
        className="h-8 w-20 rounded-lg border border-border bg-surface-2 px-2 text-xs text-foreground transition-colors hover:border-border-strong focus:border-brand focus:bg-surface"
      />
    </div>
  );
}

export default memo(QuantityControl);
