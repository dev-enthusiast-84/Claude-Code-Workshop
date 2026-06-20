import { memo, useEffect, useState } from "react";
import { Text, TextInput, View } from "react-native";
import {
  foodAmountToGrams,
  foodAmountUnitLabel,
  gramsToFoodAmount,
  type Unit,
  type UnitSystem,
} from "@calorie/core";
import { SegmentedControl, type Segment } from "@/components/ui";
import { useThemeColors } from "@/theme";

interface QuantityControlProps {
  unit: Unit;
  /** Stored amount: servings when unit === "serving", grams when "gram". */
  amount: number;
  /** Owning food name, for accessible labels. */
  label?: string;
  /** Display units for gram-mode (g vs oz). Defaults to metric. */
  unitSystem?: UnitSystem;
  /** Reports the amount in storage units (grams for gram-mode). */
  onChange: (unit: Unit, amount: number) => void;
}

const UNITS: ReadonlyArray<Segment<Unit>> = [
  { key: "serving", label: "Serving" },
  { key: "gram", label: "Gram" },
];

/** Show the stored amount in the user's display units (gram-mode → g/oz). */
function toDisplay(unit: Unit, amount: number, system: UnitSystem): number {
  return unit === "gram" ? gramsToFoodAmount(amount, system) : amount;
}

/** Convert an entered display amount back to storage units. */
function toStorage(unit: Unit, display: number, system: UnitSystem): number {
  return unit === "gram" ? foodAmountToGrams(display, system) : display;
}

/** Unit toggle (Serving | Gram) plus a numeric amount input in the user's units. */
function QuantityControlImpl({
  unit,
  amount,
  label,
  unitSystem = "metric",
  onChange,
}: QuantityControlProps) {
  const colors = useThemeColors();
  // Local text state (display units) so the field can be edited freely.
  const [text, setText] = useState(String(toDisplay(unit, amount, unitSystem)));

  // Keep the field in sync when the unit system or stored amount changes.
  useEffect(() => {
    setText(String(toDisplay(unit, amount, unitSystem)));
  }, [unit, amount, unitSystem]);

  function commit(raw: string) {
    setText(raw);
    const parsed = Number(raw);
    if (raw.trim() !== "" && !Number.isNaN(parsed) && parsed >= 0) {
      onChange(unit, toStorage(unit, parsed, unitSystem));
    }
  }

  function selectUnit(next: Unit) {
    if (next !== unit) {
      const display = Number(text) || 0;
      onChange(next, toStorage(next, display, unitSystem));
    }
  }

  const gramLabel = foodAmountUnitLabel(unitSystem);

  return (
    <View className="flex-row items-center gap-2">
      <View className="flex-1">
        <SegmentedControl
          segments={UNITS}
          value={unit}
          onChange={selectUnit}
          size="sm"
          accessibilityLabel={
            label ? `Unit for ${label}` : "Choose serving or gram"
          }
        />
      </View>
      <TextInput
        value={text}
        onChangeText={commit}
        keyboardType="numeric"
        selectTextOnFocus
        selectionColor={colors.brand}
        accessibilityLabel={label ? `Amount for ${label}` : "Amount"}
        className="w-16 rounded-field border border-line bg-surface px-2 py-2 text-center text-body text-content"
      />
      {unit === "gram" ? (
        <Text className="w-6 text-caption font-semibold text-content-muted">
          {gramLabel}
        </Text>
      ) : null}
    </View>
  );
}

export const QuantityControl = memo(QuantityControlImpl);
