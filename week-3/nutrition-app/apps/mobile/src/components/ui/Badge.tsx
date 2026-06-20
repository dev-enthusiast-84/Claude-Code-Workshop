import { Text, View } from "react-native";

type Tone = "brand" | "amber" | "neutral";

interface BadgeProps {
  label: string;
  tone?: Tone;
}

const TONE: Record<Tone, { bg: string; text: string }> = {
  brand: { bg: "bg-brand-softer", text: "text-brand-ink" },
  amber: { bg: "bg-accent-amberSoft", text: "text-warning-ink" },
  neutral: { bg: "bg-surface-subtle", text: "text-content-secondary" },
};

/** Small pill label, e.g. the "Custom" food tag. */
export function Badge({ label, tone = "neutral" }: BadgeProps) {
  const t = TONE[tone];
  return (
    <View className={`rounded-pill px-2 py-0.5 ${t.bg}`}>
      <Text className={`text-micro font-bold uppercase tracking-wide ${t.text}`}>
        {label}
      </Text>
    </View>
  );
}
