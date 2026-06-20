import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  normalizeFood,
  validateFood,
  type NewFoodInput,
} from "@calorie/core";
import { Button, Card, Field } from "@/components/ui";

interface AddFoodFormProps {
  onCreate: (input: NewFoodInput) => void;
}

type FieldKey = keyof NewFoodInput;

const EMPTY: Record<FieldKey, string> = {
  name: "",
  servingSize: "",
  baseGrams: "",
  calories: "",
  protein: "",
  carbs: "",
  fat: "",
  fiber: "",
  sugar: "",
  sodium: "",
};

const NUMERIC_FIELDS: { key: FieldKey; label: string }[] = [
  { key: "baseGrams", label: "Base grams" },
  { key: "calories", label: "Calories" },
  { key: "protein", label: "Protein (g)" },
  { key: "carbs", label: "Carbs (g)" },
  { key: "fat", label: "Fat (g)" },
];

/** Optional micronutrients — left blank means "not provided". */
const OPTIONAL_FIELDS: { key: FieldKey; label: string }[] = [
  { key: "fiber", label: "Fiber (g)" },
  { key: "sugar", label: "Sugar (g)" },
  { key: "sodium", label: "Sodium (mg)" },
];

/** Collapsible form for creating a custom food, validated via shared core rules. */
export function AddFoodForm({ onCreate }: AddFoodFormProps) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<FieldKey, string>>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});

  function set(key: FieldKey, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function submit() {
    const draft: Partial<NewFoodInput> = {
      name: values.name,
      servingSize: values.servingSize,
      baseGrams: values.baseGrams === "" ? undefined : Number(values.baseGrams),
      calories: values.calories === "" ? undefined : Number(values.calories),
      protein: values.protein === "" ? undefined : Number(values.protein),
      carbs: values.carbs === "" ? undefined : Number(values.carbs),
      fat: values.fat === "" ? undefined : Number(values.fat),
      fiber: values.fiber === "" ? undefined : Number(values.fiber),
      sugar: values.sugar === "" ? undefined : Number(values.sugar),
      sodium: values.sodium === "" ? undefined : Number(values.sodium),
    };
    const result = validateFood(draft);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    onCreate(normalizeFood(draft));
    setValues(EMPTY);
    setErrors({});
    setOpen(false);
  }

  if (!open) {
    return (
      <View className="px-gutter">
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Add a custom food"
          style={({ pressed }) => ({
            opacity: pressed ? 0.75 : 1,
            transform: [{ scale: pressed ? 0.99 : 1 }],
          })}
          className="items-center rounded-card border border-dashed border-brand-muted bg-brand-soft py-3.5"
        >
          <Text className="text-body font-semibold text-brand-dark">
            + Add custom food
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View className="mx-gutter">
      <Card className="gap-2.5">
        <Text className="text-body font-bold text-content">New custom food</Text>

        <Field
          value={values.name}
          onChangeText={(t) => set("name", t)}
          placeholder="Name"
          error={errors.name}
        />

        <Field
          value={values.servingSize}
          onChangeText={(t) => set("servingSize", t)}
          placeholder="Serving size (e.g. 1 cup (100 g))"
          error={errors.servingSize}
        />

        <View className="flex-row flex-wrap gap-2">
          {NUMERIC_FIELDS.map((f) => (
            <Field
              key={f.key}
              containerClassName="min-w-[45%] flex-1"
              value={values[f.key]}
              onChangeText={(t) => set(f.key, t)}
              placeholder={f.label}
              keyboardType="numeric"
              error={errors[f.key]}
            />
          ))}
        </View>

        <Text className="mt-1 text-micro font-bold uppercase tracking-wide text-content-muted">
          Micronutrients (optional)
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {OPTIONAL_FIELDS.map((f) => (
            <Field
              key={f.key}
              containerClassName="min-w-[45%] flex-1"
              value={values[f.key]}
              onChangeText={(t) => set(f.key, t)}
              placeholder={f.label}
              keyboardType="numeric"
              error={errors[f.key]}
            />
          ))}
        </View>

        <View className="mt-1 flex-row gap-2">
          <View className="flex-1">
            <Button
              label="Cancel"
              variant="secondary"
              fullWidth
              onPress={() => {
                setOpen(false);
                setErrors({});
              }}
            />
          </View>
          <View className="flex-1">
            <Button
              label="Save food"
              variant="primary"
              fullWidth
              onPress={submit}
            />
          </View>
        </View>
      </Card>
    </View>
  );
}
