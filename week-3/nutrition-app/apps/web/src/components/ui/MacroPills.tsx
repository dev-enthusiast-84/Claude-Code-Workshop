import { roundCalories, roundMacro } from "@calorie/core";
import { cn } from "./cn";

/**
 * Compact macro readout (kcal · P/C/F) shared by food cards and lookup
 * results so nutrition is presented identically everywhere.
 */
export function MacroPills({
  calories,
  protein,
  carbs,
  fat,
  className,
}: {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-0.5 text-2xs text-muted",
        className
      )}
    >
      <span className="font-semibold text-brand-fg">
        {roundCalories(calories)} kcal
      </span>
      <span>
        <span className="text-subtle">P</span> {roundMacro(protein)}g
      </span>
      <span>
        <span className="text-subtle">C</span> {roundMacro(carbs)}g
      </span>
      <span>
        <span className="text-subtle">F</span> {roundMacro(fat)}g
      </span>
    </div>
  );
}
