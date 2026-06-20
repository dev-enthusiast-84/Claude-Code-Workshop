import { type ReactNode } from "react";
import { View, type ViewProps } from "react-native";

interface CardProps extends ViewProps {
  children: ReactNode;
  /** Visual emphasis. "row" tightens padding for list items. */
  variant?: "default" | "row" | "flush";
  className?: string;
}

const PADDING: Record<NonNullable<CardProps["variant"]>, string> = {
  default: "p-4",
  row: "p-3",
  flush: "",
};

/**
 * Surface container with the app's standard card radius, border, and a subtle
 * elevation. Used for log rows, food rows, panels, etc.
 */
export function Card({
  children,
  variant = "default",
  className = "",
  ...rest
}: CardProps) {
  return (
    <View
      className={`rounded-card border border-line-subtle bg-surface ${PADDING[variant]} ${className}`}
      style={{
        shadowColor: "#17271E", // palette fg (green-charcoal) for neutral elevation
        shadowOpacity: 0.05,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
        elevation: 1,
      }}
      {...rest}
    >
      {children}
    </View>
  );
}
