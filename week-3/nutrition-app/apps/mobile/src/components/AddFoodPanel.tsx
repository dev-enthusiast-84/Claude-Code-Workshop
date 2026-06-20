import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  canUse,
  defaultCategoryForNow,
  resolveDefaultMealCategory,
  MEAL_CATEGORIES,
  UPGRADE_PROMPT,
  type Food,
  type MealCategory,
  type NewFoodInput,
  type PublicUser,
} from "@calorie/core";
import { SearchBar } from "@/components/SearchBar";
import { FoodList } from "@/components/FoodList";
import { AddFoodForm } from "@/components/AddFoodForm";
import { TextLookup } from "@/components/TextLookup";
import { PhotoLookup } from "@/components/PhotoLookup";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import {
  LockBanner,
  SectionHeader,
  SegmentedControl,
  type Segment,
} from "@/components/ui";

type Mode = "quick" | "text" | "photo" | "barcode";

const MODES: ReadonlyArray<Segment<Mode>> = [
  { key: "quick", label: "Quick add" },
  { key: "text", label: "Describe" },
  { key: "photo", label: "Photo" },
  { key: "barcode", label: "Scan" },
];

interface AddFoodPanelProps {
  // Quick-add wiring (unchanged behavior).
  foods: Food[];
  loading?: boolean;
  searchText: string;
  onSearchChange: (text: string) => void;
  onCreateFood: (input: NewFoodInput) => void;
  onDeleteFood: (food: Food) => void;
  // Shared: add a Food to the active day's log under the chosen category.
  onAddFood: (food: Food, category: MealCategory) => Promise<void> | void;
  /** Current user — drives premium gating of the AI tabs. */
  user: PublicUser | null;
  /** Called when a guest taps a locked feature's CTA. */
  onUpsell: () => void;
}

/** Inline meal-category picker for new entries. */
function CategoryPicker({
  value,
  onChange,
}: {
  value: MealCategory;
  onChange: (c: MealCategory) => void;
}) {
  return (
    <View className="gap-2 px-gutter">
      <Text className="text-caption font-bold uppercase tracking-wide text-content-muted">
        Add to
      </Text>
      <View className="flex-row gap-2">
        {MEAL_CATEGORIES.map((c) => {
          const active = c.id === value;
          return (
            <Pressable
              key={c.id}
              onPress={() => onChange(c.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Add to ${c.label}`}
              style={({ pressed }) => ({ opacity: pressed && !active ? 0.6 : 1 })}
              className={`flex-1 items-center gap-0.5 rounded-card border py-2 ${
                active ? "border-brand bg-brand-soft" : "border-line bg-surface"
              }`}
            >
              <Text className="text-bodyLg">{c.emoji}</Text>
              <Text
                className={`text-micro font-bold ${
                  active ? "text-brand-dark" : "text-content-muted"
                }`}
              >
                {c.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Tabbed entry point for the three ways to add food: quick add, describe (text
 * via Gemini), and photo (via Gemini). Owns the active mode and the target meal
 * category. AI tabs are premium — guests see a lock + upsell instead.
 */
export function AddFoodPanel({
  foods,
  loading = false,
  searchText,
  onSearchChange,
  onCreateFood,
  onDeleteFood,
  onAddFood,
  user,
  onUpsell,
}: AddFoodPanelProps) {
  const [mode, setMode] = useState<Mode>("quick");
  const [category, setCategory] = useState<MealCategory>(() =>
    resolveDefaultMealCategory(user?.defaultMealCategory, defaultCategoryForNow())
  );

  const addWithCategory = (food: Food) => onAddFood(food, category);

  return (
    <View className="gap-3">
      <View className="px-gutter">
        <SectionHeader
          title="Add food"
          subtitle="Search, describe, or snap a photo"
        />
      </View>

      <CategoryPicker value={category} onChange={setCategory} />

      <View className="px-gutter">
        <SegmentedControl
          segments={MODES}
          value={mode}
          onChange={setMode}
          size="md"
          accessibilityLabel="Choose how to add food"
        />
      </View>

      {mode === "quick" && (
        <View className="gap-2">
          <SearchBar value={searchText} onChangeText={onSearchChange} />
          <AddFoodForm onCreate={onCreateFood} />
          <FoodList
            foods={foods}
            loading={loading}
            onAdd={addWithCategory}
            onDelete={onDeleteFood}
          />
        </View>
      )}

      {mode === "text" &&
        (canUse(user, "ai-text") ? (
          <TextLookup onAdd={addWithCategory} />
        ) : (
          <View className="px-gutter">
            <LockBanner
              title="AI describe is a member feature"
              description={UPGRADE_PROMPT}
              onPress={onUpsell}
            />
          </View>
        ))}

      {mode === "photo" &&
        (canUse(user, "ai-photo") ? (
          <PhotoLookup onAdd={addWithCategory} />
        ) : (
          <View className="px-gutter">
            <LockBanner
              title="AI photo is a member feature"
              description={UPGRADE_PROMPT}
              onPress={onUpsell}
            />
          </View>
        ))}

      {mode === "barcode" && <BarcodeScanner onAdd={addWithCategory} />}
    </View>
  );
}
