import { Image, Text, View } from "react-native";
import { AUTH_HERO } from "@/lib/imagery";

interface AuthHeaderProps {
  title: string;
  subtitle?: string;
  /** Show a tasteful food hero photo above the mark. */
  hero?: boolean;
}

/** Branded mark + heading reused across the auth screens. */
export function AuthHeader({ title, subtitle, hero = false }: AuthHeaderProps) {
  return (
    <View className="items-center gap-3">
      {hero ? (
        <View className="mb-1 w-full overflow-hidden rounded-card border border-line-subtle">
          <Image
            source={{ uri: AUTH_HERO }}
            accessibilityLabel="Fresh market vegetables"
            resizeMode="cover"
            style={{ width: "100%", height: 120 }}
          />
        </View>
      ) : null}
      <View className="h-14 w-14 items-center justify-center rounded-card bg-brand">
        <Text className="text-display font-extrabold text-brand-on">N</Text>
      </View>
      <View className="items-center gap-1">
        <Text className="text-title font-extrabold text-content">{title}</Text>
        {subtitle ? (
          <Text className="text-center text-body text-content-secondary">
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
