import { memo, useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import {
  buildGroceryList,
  roundCalories,
  type MealPlanEntry,
} from "@calorie/core";
import { Card, EmptyState, SectionHeader } from "@/components/ui";

interface GroceryListProps {
  entries: MealPlanEntry[];
  onClearWeek: () => void;
}

/** Consolidated week grocery list built from the planned meal entries. */
function GroceryListImpl({ entries, onClearWeek }: GroceryListProps) {
  const items = useMemo(() => buildGroceryList(entries), [entries]);
  const totalCalories = useMemo(
    () => items.reduce((sum, item) => sum + item.calories, 0),
    [items]
  );
  const hasItems = items.length > 0;

  return (
    <View className="gap-2 px-gutter">
      <SectionHeader
        title="Grocery list"
        subtitle={
          hasItems
            ? `${items.length} item${items.length === 1 ? "" : "s"}`
            : undefined
        }
        action={
          hasItems ? (
            <Pressable
              onPress={onClearWeek}
              accessibilityRole="button"
              accessibilityLabel="Clear the week's plan and grocery list"
              hitSlop={8}
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
              className="rounded-field bg-danger-soft px-3 py-2"
            >
              <Text className="text-caption font-semibold text-danger-ink">
                Clear week
              </Text>
            </Pressable>
          ) : null
        }
      />

      {!hasItems ? (
        <EmptyState
          icon="🛒"
          title="No groceries yet"
          description="Plan some meals to build your shopping list."
        />
      ) : (
        <>
          {items.map((item) => (
            <Card
              key={item.name}
              variant="row"
              className="flex-row items-center justify-between"
            >
              <View className="flex-1 pr-2">
                <Text
                  className="text-body font-semibold text-content"
                  numberOfLines={1}
                >
                  {item.name}
                </Text>
                <Text className="mt-0.5 text-caption text-content-muted">
                  {item.totalGrams} g · ~{item.totalServings} serving
                  {item.totalServings === 1 ? "" : "s"}
                </Text>
              </View>
              <Text className="text-caption font-semibold text-brand-dark">
                {item.calories} kcal
              </Text>
            </Card>
          ))}

          <View className="mt-1 flex-row items-center justify-between rounded-card border border-brand-softer bg-brand-soft p-3">
            <Text className="text-caption font-medium text-content-secondary">
              {items.length} item{items.length === 1 ? "" : "s"}
            </Text>
            <Text className="text-body font-bold text-brand-ink">
              {roundCalories(totalCalories)} kcal total
            </Text>
          </View>
        </>
      )}
    </View>
  );
}

export const GroceryList = memo(GroceryListImpl);
