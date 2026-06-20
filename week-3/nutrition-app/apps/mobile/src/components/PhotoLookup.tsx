import { useEffect, useRef, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import {
  lookupNutritionByImage,
  nutritionItemToFood,
  roundCalories,
  type Food,
  type NutritionResult,
} from "@calorie/core";
import { getGeminiKey, hasGeminiKey } from "@/lib/aiKey";
import { Button } from "@/components/ui";

interface PhotoLookupProps {
  /** Persists a single AI-identified item to the active day's log. */
  onAdd: (food: Food) => Promise<void> | void;
}

interface PickedImage {
  uri: string;
  /** Dropped once analyze() succeeds; only `uri` is kept for the thumbnail. */
  base64: string | null;
}

/** Photo mode: pick/take a meal photo -> Gemini -> confirm items before adding. */
export function PhotoLookup({ onAdd }: PhotoLookupProps) {
  const [image, setImage] = useState<PickedImage | null>(null);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<NutritionResult | null>(null);
  const [selected, setSelected] = useState<Record<number, boolean>>({});
  // False after unmount; guards post-await setState in async handlers.
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  function reset() {
    setResult(null);
    setSelected({});
    setError(null);
  }

  async function pick(fromCamera: boolean) {
    setError(null);
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError(
          fromCamera
            ? "Camera permission is required to take a photo."
            : "Photo library permission is required to pick a photo."
        );
        return;
      }

      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        base64: true,
        quality: 0.5,
        allowsEditing: false,
      };
      const res = fromCamera
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);

      if (res.canceled) return;
      const asset = res.assets[0];
      if (!asset?.base64) {
        setError("Could not read the selected image.");
        return;
      }
      reset();
      setImage({ uri: asset.uri, base64: asset.base64 });
    } catch (e) {
      setError((e as Error).message || "Could not open the image picker.");
    }
  }

  async function analyze() {
    if (loading || !image || !image.base64) return;
    if (!hasGeminiKey()) {
      setError("Gemini API key is not configured (EXPO_PUBLIC_GEMINI_API_KEY).");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    setSelected({});
    try {
      const res = await lookupNutritionByImage(
        getGeminiKey(),
        image.base64,
        "image/jpeg"
      );
      if (!isMountedRef.current) return;
      setResult(res);
      // Default every identified item to selected.
      const initial: Record<number, boolean> = {};
      res.items.forEach((_, i) => {
        initial[i] = true;
      });
      setSelected(initial);
      // Drop the now-unneeded base64; keep only the uri for the thumbnail.
      setImage((prev) => (prev ? { uri: prev.uri, base64: null } : prev));
    } catch (e) {
      if (!isMountedRef.current) return;
      setError((e as Error).message || "Something went wrong. Please try again.");
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }

  function toggle(index: number) {
    setSelected((prev) => ({ ...prev, [index]: !prev[index] }));
  }

  async function addSelected() {
    if (adding || !result) return;
    setAdding(true);
    setError(null);
    try {
      for (let i = 0; i < result.items.length; i++) {
        if (selected[i]) {
          await onAdd(nutritionItemToFood(result.items[i]));
        }
      }
      if (!isMountedRef.current) return;
      // Clear after a successful confirm so the user sees a fresh state.
      reset();
      setImage(null);
    } catch (e) {
      if (!isMountedRef.current) return;
      setError((e as Error).message || "Could not add the selected items.");
    } finally {
      if (isMountedRef.current) setAdding(false);
    }
  }

  const selectedCount = result
    ? result.items.filter((_, i) => selected[i]).length
    : 0;

  return (
    <View className="gap-3 px-gutter">
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Button
            label="Choose photo"
            variant="secondary"
            fullWidth
            onPress={() => pick(false)}
          />
        </View>
        <View className="flex-1">
          <Button
            label="Take photo"
            variant="secondary"
            fullWidth
            onPress={() => pick(true)}
          />
        </View>
      </View>

      {image ? (
        <Image
          source={{ uri: image.uri }}
          accessibilityLabel="Selected meal photo"
          className="h-56 w-full rounded-card bg-surface-subtle"
          resizeMode="cover"
        />
      ) : null}

      {image?.base64 ? (
        <Button
          label="Analyze"
          size="lg"
          loading={loading}
          onPress={analyze}
          accessibilityLabel="Analyze the photo for nutrition"
        />
      ) : null}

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
          {result.items.map((item, index) => {
            const checked = !!selected[index];
            return (
              <Pressable
                key={`${item.name}-${index}`}
                onPress={() => toggle(index)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                accessibilityLabel={item.name}
                style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
                className={`flex-row items-center rounded-card border bg-surface p-3 ${
                  checked ? "border-brand" : "border-line-subtle"
                }`}
              >
                <View
                  className={`mr-3 h-6 w-6 items-center justify-center rounded-md border ${
                    checked
                      ? "border-brand bg-brand"
                      : "border-line-strong bg-surface"
                  }`}
                >
                  {checked ? (
                    <Text className="text-caption font-bold text-brand-on">
                      ✓
                    </Text>
                  ) : null}
                </View>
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
              </Pressable>
            );
          })}

          <Button
            label={
              selectedCount > 0
                ? `Add selected (${selectedCount})`
                : "Add selected"
            }
            size="lg"
            loading={adding}
            disabled={selectedCount === 0}
            onPress={addSelected}
            accessibilityLabel={`Add ${selectedCount} selected items to log`}
          />
        </View>
      ) : null}
    </View>
  );
}
