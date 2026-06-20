import { forwardRef } from "react";
import { Text, TextInput, View, type TextInputProps } from "react-native";
import { useThemeColors } from "@/theme";

interface FieldProps extends TextInputProps {
  /** Inline validation message shown below the input. */
  error?: string;
  /** Optional visible label rendered above the input. */
  label?: string;
  containerClassName?: string;
}

/**
 * Themed text input with consistent border, radius, sizing, placeholder color,
 * an error state, and an optional label. Forwards the ref so callers can manage
 * focus.
 */
export const Field = forwardRef<TextInput, FieldProps>(function Field(
  {
    error,
    label,
    containerClassName = "",
    className = "",
    multiline,
    accessibilityLabel,
    placeholder,
    ...rest
  },
  ref
) {
  const colors = useThemeColors();
  return (
    <View className={containerClassName}>
      {label ? (
        <Text className="mb-1.5 text-caption font-semibold text-content-secondary">
          {label}
        </Text>
      ) : null}
      <TextInput
        ref={ref}
        placeholder={placeholder}
        placeholderTextColor={colors.contentMuted}
        selectionColor={colors.brand}
        accessibilityLabel={accessibilityLabel ?? label ?? placeholder}
        className={`rounded-field border bg-surface px-4 text-bodyLg text-content ${
          multiline ? "py-3" : "py-3"
        } ${error ? "border-danger" : "border-line"} ${className}`}
        multiline={multiline}
        {...rest}
      />
      {error ? (
        <Text className="mt-1 text-caption text-danger-ink">{error}</Text>
      ) : null}
    </View>
  );
});
