import { Text, View } from "react-native";

interface EmptyStateProps {
  title: string;
  description?: string;
  /** Optional decorative glyph shown above the title. */
  icon?: string;
  compact?: boolean;
}

/** Consistent dashed-border empty state with helpful copy. */
export function EmptyState({
  title,
  description,
  icon,
  compact = false,
}: EmptyStateProps) {
  return (
    <View
      accessibilityRole="text"
      className={`items-center justify-center rounded-card border border-dashed border-line bg-surface-sunken px-6 ${
        compact ? "py-8" : "py-12"
      }`}
    >
      {icon ? <Text className="mb-2 text-2xl">{icon}</Text> : null}
      <Text className="text-body font-semibold text-content-secondary text-center">
        {title}
      </Text>
      {description ? (
        <Text className="mt-1 text-caption text-content-muted text-center">
          {description}
        </Text>
      ) : null}
    </View>
  );
}
