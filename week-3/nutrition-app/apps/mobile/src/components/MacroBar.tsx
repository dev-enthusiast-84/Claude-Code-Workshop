import { memo } from "react";
import { Text, View } from "react-native";
import { macroProgress, roundMacro, type MacroTargets, type Totals } from "@calorie/core";
import { useThemeColors } from "@/theme";

interface MacroBarProps {
  totals: Totals;
  /** When provided, the legend shows progress toward each daily macro goal. */
  targets?: MacroTargets;
}

interface Slice {
  key: "protein" | "carbs" | "fat";
  label: string;
  grams: number;
  color: string;
}

/**
 * Stacked horizontal bar visualizing the protein/carbs/fat split by gram mass,
 * with a grams + percentage legend. Falls back to an even placeholder when the
 * day is empty.
 */
function MacroBarImpl({ totals, targets }: MacroBarProps) {
  const colors = useThemeColors();
  const slices: Slice[] = [
    { key: "protein", label: "Protein", grams: totals.protein, color: colors.protein },
    { key: "carbs", label: "Carbs", grams: totals.carbs, color: colors.carbs },
    { key: "fat", label: "Fat", grams: totals.fat, color: colors.fat },
  ];
  const total = slices.reduce((sum, s) => sum + Math.max(0, s.grams), 0);
  const hasData = total > 0;

  const pct = (g: number) => (hasData ? Math.round((Math.max(0, g) / total) * 100) : 0);

  return (
    <View>
      <View className="mb-2 flex-row items-center justify-between">
        <Text className="text-caption font-bold uppercase tracking-wide text-content-muted">
          Macros
        </Text>
        <Text className="text-caption font-semibold text-content-secondary">
          {roundMacro(total)} g total
        </Text>
      </View>

      {/* Stacked bar */}
      <View
        className="h-3 flex-row overflow-hidden rounded-pill bg-surface-subtle"
        accessibilityLabel={`Macros: protein ${pct(totals.protein)}%, carbs ${pct(
          totals.carbs
        )}%, fat ${pct(totals.fat)}%`}
      >
        {hasData ? (
          slices.map((s) => (
            <View
              key={s.key}
              style={{
                width: `${pct(s.grams)}%`,
                backgroundColor: s.color,
              }}
            />
          ))
        ) : null}
      </View>

      {/* Legend */}
      <View className="mt-3 flex-row justify-between">
        {slices.map((s) => (
          <View key={s.key} className="flex-1 flex-row items-center gap-1.5">
            <View
              className="h-2.5 w-2.5 rounded-pill"
              style={{ backgroundColor: s.color }}
            />
            <View className="flex-1">
              <Text className="text-caption font-bold text-content">
                {roundMacro(s.grams)}
                {targets ? (
                  <Text className="font-medium text-content-muted">
                    {" "}
                    / {targets[s.key]}g
                  </Text>
                ) : (
                  "g"
                )}
              </Text>
              {targets ? (
                <>
                  <View className="mt-1 h-1 overflow-hidden rounded-pill bg-surface-subtle">
                    <View
                      className="h-full rounded-pill"
                      style={{
                        width: `${macroProgress(s.grams, targets[s.key]) * 100}%`,
                        backgroundColor: s.color,
                      }}
                    />
                  </View>
                  <Text className="mt-0.5 text-micro font-medium text-content-muted">
                    {s.label}
                  </Text>
                </>
              ) : (
                <Text className="text-micro font-medium text-content-muted">
                  {s.label} · {pct(s.grams)}%
                </Text>
              )}
            </View>
          </View>
        ))}
      </View>

      {/* Micronutrients (fiber / sugar / sodium) */}
      <View
        className="mt-3 border-t border-line-subtle pt-2"
        accessibilityLabel={`Micronutrients: fiber ${roundMacro(
          totals.fiber
        )} grams, sugar ${roundMacro(totals.sugar)} grams, sodium ${Math.round(
          totals.sodium
        )} milligrams`}
      >
        <Text className="text-micro font-medium text-content-muted">
          <Text className="font-bold text-content-secondary">Fiber</Text>{" "}
          {roundMacro(totals.fiber)} g{"  ·  "}
          <Text className="font-bold text-content-secondary">Sugar</Text>{" "}
          {roundMacro(totals.sugar)} g{"  ·  "}
          <Text className="font-bold text-content-secondary">Sodium</Text>{" "}
          {Math.round(totals.sodium)} mg
        </Text>
      </View>
    </View>
  );
}

export const MacroBar = memo(MacroBarImpl);
