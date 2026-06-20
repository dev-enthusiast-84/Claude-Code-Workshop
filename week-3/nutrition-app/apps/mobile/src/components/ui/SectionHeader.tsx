import { type ReactNode } from "react";
import { Text, View } from "react-native";

interface SectionHeaderProps {
  title: string;
  /** Optional trailing element, e.g. a "Clear" action. */
  action?: ReactNode;
  /** Optional small subtitle/count under the title row. */
  subtitle?: string;
}

/** Consistent section title row with an optional trailing action. */
export function SectionHeader({ title, action, subtitle }: SectionHeaderProps) {
  return (
    <View className="flex-row items-center justify-between">
      <View className="flex-1 pr-2">
        <Text
          accessibilityRole="header"
          className="text-title font-bold text-content"
        >
          {title}
        </Text>
        {subtitle ? (
          <Text className="mt-0.5 text-caption text-content-muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {action}
    </View>
  );
}
