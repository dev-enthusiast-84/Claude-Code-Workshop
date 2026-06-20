import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { roundCalories, type Food } from "@calorie/core";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  SkeletonRows,
} from "@/components/ui";

interface FoodListProps {
  foods: Food[];
  loading?: boolean;
  onAdd: (food: Food) => void;
  onDelete: (food: Food) => void;
}

interface FoodRowProps {
  food: Food;
  onAdd: (food: Food) => void;
  onDelete: (food: Food) => void;
}

const FoodRow = memo(function FoodRow({
  food,
  onAdd,
  onDelete,
}: FoodRowProps) {
  // Brief "Added ✓" confirmation after tapping add.
  const [justAdded, setJustAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const handleAdd = useCallback(() => {
    onAdd(food);
    setJustAdded(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setJustAdded(false), 1100);
  }, [food, onAdd]);

  return (
    <Card variant="row" className="flex-row items-center">
      <View className="flex-1 pr-2">
        <View className="flex-row items-center">
          <Text
            className="text-body font-semibold text-content"
            numberOfLines={1}
          >
            {food.name}
          </Text>
          {food.isCustom ? (
            <View className="ml-2">
              <Badge label="Custom" tone="amber" />
            </View>
          ) : null}
        </View>
        <Text className="mt-0.5 text-caption text-content-muted">
          {food.servingSize} · {roundCalories(food.calories)} kcal
        </Text>
      </View>

      {food.isCustom ? (
        <Pressable
          onPress={() => onDelete(food)}
          accessibilityRole="button"
          accessibilityLabel={`Delete custom food ${food.name}`}
          hitSlop={8}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          className="mr-2 h-9 w-9 items-center justify-center rounded-field bg-danger-soft"
        >
          <Text className="text-bodyLg font-bold text-danger-ink">×</Text>
        </Pressable>
      ) : null}

      <Button
        label={justAdded ? "Added ✓" : "Add"}
        size="sm"
        variant={justAdded ? "secondary" : "primary"}
        onPress={handleAdd}
        accessibilityLabel={`Add ${food.name} to log`}
      />
    </Card>
  );
});

/** Scrollable list of food cards; each has an Add button. Custom foods show a
 * badge and a delete control. Rendered as mapped Views so it can live inside
 * the parent ScrollView (avoids nested-VirtualizedList warnings). */
function FoodListImpl({ foods, loading = false, onAdd, onDelete }: FoodListProps) {
  if (loading) {
    return (
      <View className="px-gutter">
        <SkeletonRows count={4} />
      </View>
    );
  }

  if (foods.length === 0) {
    return (
      <View className="px-gutter">
        <EmptyState
          compact
          icon="🔎"
          title="No foods match your search"
          description="Try a different term, or add a custom food above."
        />
      </View>
    );
  }

  return (
    <View className="gap-2 px-gutter">
      {foods.map((food) => (
        <FoodRow
          key={food.id}
          food={food}
          onAdd={onAdd}
          onDelete={onDelete}
        />
      ))}
    </View>
  );
}

export const FoodList = memo(FoodListImpl);
