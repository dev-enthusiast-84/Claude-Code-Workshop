import { Pressable, Text, View } from "react-native";

interface LockBannerProps {
  /** Headline, e.g. "AI food lookup is a member feature". */
  title: string;
  /** Supporting copy. */
  description?: string;
  /** Label for the call-to-action (defaults to "Sign up to unlock"). */
  ctaLabel?: string;
  onPress: () => void;
}

/**
 * Tasteful premium-gate banner shown to guests in place of a locked feature.
 * A lock glyph, a short pitch, and a single "Sign up to unlock" action.
 */
export function LockBanner({
  title,
  description,
  ctaLabel = "Sign up to unlock",
  onPress,
}: LockBannerProps) {
  return (
    <View
      accessibilityRole="summary"
      className="items-center gap-3 rounded-card border border-dashed border-line-strong bg-surface-sunken px-6 py-9"
    >
      <View className="h-12 w-12 items-center justify-center rounded-pill bg-brand-soft">
        <Text className="text-headline">🔒</Text>
      </View>
      <Text className="text-center text-bodyLg font-bold text-content">
        {title}
      </Text>
      {description ? (
        <Text className="text-center text-caption text-content-secondary">
          {description}
        </Text>
      ) : null}
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={ctaLabel}
        hitSlop={8}
        style={({ pressed }) => ({
          opacity: pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        })}
        className="mt-1 rounded-pill bg-brand px-6 py-3"
      >
        <Text className="text-body font-bold text-brand-on">{ctaLabel}</Text>
      </Pressable>
    </View>
  );
}
