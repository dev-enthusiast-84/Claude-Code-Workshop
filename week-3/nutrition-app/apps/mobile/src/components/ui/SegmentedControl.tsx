import { useCallback } from "react";
import { Pressable, Text, View } from "react-native";

export interface Segment<T extends string> {
  key: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  segments: ReadonlyArray<Segment<T>>;
  value: T;
  onChange: (key: T) => void;
  /** Visual size: "lg" for the top-level tabs, "sm" for inline toggles. */
  size?: "sm" | "md" | "lg";
  accessibilityLabel?: string;
}

const TRACK: Record<NonNullable<SegmentedControlProps<string>["size"]>, string> =
  {
    sm: "p-0.5 rounded-field",
    md: "p-1 rounded-field",
    lg: "p-1 rounded-card",
  };

const THUMB: Record<NonNullable<SegmentedControlProps<string>["size"]>, string> =
  {
    sm: "py-1.5 px-3 rounded-md",
    md: "py-2 rounded-field",
    lg: "py-2.5 rounded-field",
  };

const TEXT: Record<NonNullable<SegmentedControlProps<string>["size"]>, string> =
  {
    sm: "text-caption",
    md: "text-body",
    lg: "text-body",
  };

/**
 * Reusable segmented control with a "thumb" highlight, pressed feedback, and
 * accessible tab semantics. Drives the Log/Meal-Prep switch, add-mode tabs, and
 * the serving/gram unit toggle.
 */
function SegmentedControlInner<T extends string>({
  segments,
  value,
  onChange,
  size = "md",
  accessibilityLabel,
}: SegmentedControlProps<T>) {
  const handle = useCallback((k: T) => () => onChange(k), [onChange]);

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      className={`flex-row bg-surface-subtle border border-line-subtle ${TRACK[size]}`}
    >
      {segments.map((seg) => {
        const active = seg.key === value;
        return (
          <Pressable
            key={seg.key}
            onPress={handle(seg.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={seg.label}
            style={({ pressed }) => ({
              opacity: pressed && !active ? 0.6 : 1,
            })}
            className={`flex-1 items-center justify-center ${THUMB[size]} ${
              active ? "bg-brand" : "bg-transparent"
            }`}
          >
            <Text
              className={`${TEXT[size]} font-semibold ${
                active ? "text-brand-on" : "text-content-secondary"
              }`}
            >
              {seg.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const SegmentedControl = SegmentedControlInner;
