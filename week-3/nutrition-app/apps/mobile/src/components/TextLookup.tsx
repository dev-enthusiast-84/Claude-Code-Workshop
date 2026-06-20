import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import {
  lookupNutritionByText,
  nutritionItemToFood,
  roundCalories,
  type Food,
  type NutritionItem,
  type NutritionResult,
} from "@calorie/core";
import { getGeminiKey, hasGeminiKey } from "@/lib/aiKey";
import { Button, Card, Field } from "@/components/ui";

interface TextLookupProps {
  /** Persists a single AI-identified item to the active day's log. */
  onAdd: (food: Food) => Promise<void> | void;
}

/** Describe-a-meal mode: free text -> Gemini -> per-item "Add" buttons. */
export function TextLookup({ onAdd }: TextLookupProps) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<NutritionResult | null>(null);
  const [added, setAdded] = useState<Record<number, boolean>>({});
  // False after unmount; guards post-await setState in async handlers.
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  async function lookup() {
    if (loading) return;
    if (!hasGeminiKey()) {
      setError("Gemini API key is not configured (EXPO_PUBLIC_GEMINI_API_KEY).");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    setAdded({});
    try {
      const res = await lookupNutritionByText(getGeminiKey(), text);
      if (!isMountedRef.current) return;
      setResult(res);
    } catch (e) {
      if (!isMountedRef.current) return;
      setError((e as Error).message || "Something went wrong. Please try again.");
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }

  async function add(item: NutritionItem, index: number) {
    await onAdd(nutritionItemToFood(item));
    if (!isMountedRef.current) return;
    setAdded((prev) => ({ ...prev, [index]: true }));
  }

  const disabled = loading || text.trim().length === 0;

  return (
    <View className="gap-3 px-gutter">
      <Field
        value={text}
        onChangeText={setText}
        placeholder="Describe what you ate, e.g. 'two eggs, toast with butter, and a banana'"
        multiline
        textAlignVertical="top"
        className="min-h-[88px]"
        accessibilityLabel="Describe your meal"
      />

      <Button
        label="Look up"
        size="lg"
        loading={loading}
        disabled={disabled}
        onPress={lookup}
        accessibilityLabel="Look up nutrition for your description"
      />

      {error ? (
        <Text className="text-body text-danger-ink" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}

      {result ? (
        <View className="gap-2">
          {result.note ? (
            <Text className="text-caption italic text-content-secondary">
              {result.note}
            </Text>
          ) : null}
          {result.items.map((item, index) => (
            <Card
              key={`${item.name}-${index}`}
              variant="row"
              className="flex-row items-center"
            >
              <View className="flex-1 pr-2">
                <Text
                  className="text-body font-semibold text-content"
                  numberOfLines={1}
                >
                  {item.name}
                </Text>
                <Text className="mt-0.5 text-caption text-content-muted">
                  {item.servingSize} · {roundCalories(item.calories)} kcal
                </Text>
              </View>
              <Button
                label={added[index] ? "Added ✓" : "Add"}
                size="sm"
                variant={added[index] ? "secondary" : "primary"}
                disabled={added[index]}
                onPress={() => add(item, index)}
                accessibilityLabel={`Add ${item.name} to log`}
              />
            </Card>
          ))}
        </View>
      ) : null}
    </View>
  );
}
