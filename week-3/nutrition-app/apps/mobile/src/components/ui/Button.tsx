import { memo } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  type PressableProps,
} from "react-native";
import { useThemeColors } from "@/theme";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends Omit<PressableProps, "children" | "style"> {
  label: string;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  fullWidth?: boolean;
  /** Optional leading glyph (text), e.g. "+". */
  leading?: string;
}

const CONTAINER: Record<Variant, string> = {
  // Primary CTA: solid brand green, high contrast on the light canvas.
  // Red is reserved strictly for the `danger` variant (destructive actions).
  primary: "bg-brand",
  secondary: "bg-surface border border-line-strong",
  ghost: "bg-transparent",
  danger: "bg-danger-soft border border-danger",
};

const TEXT: Record<Variant, string> = {
  primary: "text-content-inverse",
  secondary: "text-content-secondary",
  ghost: "text-brand-ink",
  danger: "text-danger-ink",
};

const SIZE: Record<Size, string> = {
  sm: "px-3 py-2 rounded-field",
  md: "px-4 py-3 rounded-field",
  lg: "px-5 py-3.5 rounded-card",
};

const TEXT_SIZE: Record<Size, string> = {
  sm: "text-body",
  md: "text-body",
  lg: "text-bodyLg",
};

/**
 * Primary action primitive with consistent variants, sizes, pressed/disabled
 * feedback, a loading spinner, and accessible defaults (44px min height via
 * padding, role=button).
 */
function ButtonImpl({
  label,
  variant = "primary",
  size = "md",
  loading = false,
  fullWidth = false,
  leading,
  disabled,
  accessibilityLabel,
  ...rest
}: ButtonProps) {
  const colors = useThemeColors();
  const isDisabled = disabled || loading;
  const spinnerColor = variant === "primary" ? colors.brandOn : colors.brand;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      hitSlop={4}
      style={({ pressed }) => ({
        opacity: isDisabled ? 0.55 : pressed ? 0.82 : 1,
        transform: [{ scale: pressed && !isDisabled ? 0.98 : 1 }],
      })}
      className={`flex-row items-center justify-center ${SIZE[size]} ${CONTAINER[variant]} ${
        fullWidth ? "w-full" : ""
      }`}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={spinnerColor} />
      ) : (
        <View className="flex-row items-center">
          {leading ? (
            <Text className={`${TEXT[variant]} ${TEXT_SIZE[size]} font-bold mr-1.5`}>
              {leading}
            </Text>
          ) : null}
          <Text className={`${TEXT[variant]} ${TEXT_SIZE[size]} font-semibold`}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

export const Button = memo(ButtonImpl);
