import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  defaultCategoryForNow,
  recipeTotals,
  resolveDefaultMealCategory,
  roundCalories,
  roundMacro,
  today,
  validateRecipe,
  type Food,
  type MealCategory,
  type PublicUser,
  type Recipe,
  type RecipeItem,
} from "@calorie/core";
import { nativeStorage } from "@/lib/nativeStorage";
import {
  Button,
  Card,
  EmptyState,
  Field,
  SectionHeader,
} from "@/components/ui";

interface RecipesPanelProps {
  /** Foods available to build recipes from (seed + custom). */
  foods: Food[];
  /** Current user — drives the default meal category for logging. */
  user: PublicUser | null;
}

/** A single saved-recipe card with totals, "Log to today", and delete. */
function RecipeCard({
  recipe,
  onLog,
  onDelete,
  busy,
}: {
  recipe: Recipe;
  onLog: (recipe: Recipe) => void;
  onDelete: (id: string) => void;
  busy: boolean;
}) {
  const t = recipeTotals(recipe.items);
  return (
    <Card>
      <View className="flex-row items-start justify-between">
        <View className="flex-1 pr-2">
          <Text className="text-bodyLg font-bold text-content" numberOfLines={1}>
            {recipe.name}
          </Text>
          <Text className="mt-0.5 text-caption font-semibold text-brand-dark">
            {roundCalories(t.calories)} kcal · {recipe.items.length} item
            {recipe.items.length === 1 ? "" : "s"}
          </Text>
        </View>
        <Pressable
          onPress={() => onDelete(recipe.id)}
          accessibilityRole="button"
          accessibilityLabel={`Delete recipe ${recipe.name}`}
          hitSlop={8}
          disabled={busy}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          className="h-9 w-9 items-center justify-center rounded-field bg-surface-subtle"
        >
          <Text className="text-bodyLg font-bold text-content-muted">×</Text>
        </Pressable>
      </View>

      <View className="mt-2 flex-row gap-3">
        <Text className="text-micro font-semibold text-content-secondary">
          P <Text className="text-content">{roundMacro(t.protein)}g</Text>
        </Text>
        <Text className="text-micro font-semibold text-content-secondary">
          C <Text className="text-content">{roundMacro(t.carbs)}g</Text>
        </Text>
        <Text className="text-micro font-semibold text-content-secondary">
          F <Text className="text-content">{roundMacro(t.fat)}g</Text>
        </Text>
      </View>

      <View className="mt-3">
        <Button
          label="Log to today"
          variant="primary"
          size="sm"
          fullWidth
          disabled={busy}
          onPress={() => onLog(recipe)}
        />
      </View>
    </Card>
  );
}

/**
 * Recipes manager: build a named recipe from the user's foods (servings each),
 * save it, then log every item to today's log in one tap. Lists saved recipes
 * with macro summaries and supports delete.
 */
export function RecipesPanel({ foods, user }: RecipesPanelProps) {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [name, setName] = useState("");
  const [items, setItems] = useState<RecipeItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);

  const defaultCategory = useMemo<MealCategory>(
    () =>
      resolveDefaultMealCategory(
        user?.defaultMealCategory,
        defaultCategoryForNow()
      ),
    [user?.defaultMealCategory]
  );

  const refresh = useCallback(async () => {
    setRecipes((await nativeStorage.listRecipes?.()) ?? []);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const draftTotals = useMemo(() => recipeTotals(items), [items]);

  const addItem = useCallback((food: Food) => {
    setItems((prev) => {
      const idx = prev.findIndex((it) => it.food.id === food.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], servings: next[idx].servings + 1 };
        return next;
      }
      return [...prev, { food, servings: 1 }];
    });
  }, []);

  const changeServings = useCallback((foodId: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((it) =>
          it.food.id === foodId
            ? { ...it, servings: Math.round((it.servings + delta) * 100) / 100 }
            : it
        )
        .filter((it) => it.servings > 0)
    );
  }, []);

  const removeItem = useCallback((foodId: string) => {
    setItems((prev) => prev.filter((it) => it.food.id !== foodId));
  }, []);

  const save = useCallback(async () => {
    const input = { name, items };
    const result = validateRecipe(input);
    if (!result.ok) {
      setError(result.error ?? "Invalid recipe.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await nativeStorage.createRecipe?.(input);
      setName("");
      setItems([]);
      setPicking(false);
      await refresh();
    } finally {
      setBusy(false);
    }
  }, [name, items, refresh]);

  const logToToday = useCallback(
    async (recipe: Recipe) => {
      setBusy(true);
      try {
        const date = today();
        for (const item of recipe.items) {
          await nativeStorage.addEntry({
            food: item.food,
            unit: "serving",
            amount: item.servings,
            date,
            category: defaultCategory,
          });
        }
      } finally {
        setBusy(false);
      }
    },
    [defaultCategory]
  );

  const deleteRecipe = useCallback(
    async (id: string) => {
      setBusy(true);
      try {
        await nativeStorage.deleteRecipe?.(id);
        await refresh();
      } finally {
        setBusy(false);
      }
    },
    [refresh]
  );

  return (
    <View className="gap-3 px-gutter">
      <SectionHeader
        title="Recipes"
        subtitle="Save a bundle of foods, then log it in one tap"
      />

      {/* Builder */}
      <Card className="gap-3">
        <Field
          label="Recipe name"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Protein smoothie"
          editable={!busy}
          accessibilityLabel="Recipe name"
        />

        {items.length > 0 ? (
          <View className="gap-2">
            {items.map((it) => (
              <View
                key={it.food.id}
                className="flex-row items-center justify-between rounded-field border border-line-subtle bg-surface-subtle px-3 py-2"
              >
                <Text
                  className="flex-1 pr-2 text-body font-medium text-content"
                  numberOfLines={1}
                >
                  {it.food.name}
                </Text>
                <View className="flex-row items-center gap-2">
                  <Pressable
                    onPress={() => changeServings(it.food.id, -0.5)}
                    accessibilityRole="button"
                    accessibilityLabel={`Fewer servings of ${it.food.name}`}
                    hitSlop={6}
                    className="h-7 w-7 items-center justify-center rounded-field bg-surface"
                  >
                    <Text className="text-body font-bold text-content-muted">
                      −
                    </Text>
                  </Pressable>
                  <Text className="min-w-[34px] text-center text-body font-bold text-content">
                    {it.servings}
                  </Text>
                  <Pressable
                    onPress={() => changeServings(it.food.id, 0.5)}
                    accessibilityRole="button"
                    accessibilityLabel={`More servings of ${it.food.name}`}
                    hitSlop={6}
                    className="h-7 w-7 items-center justify-center rounded-field bg-surface"
                  >
                    <Text className="text-body font-bold text-content-muted">
                      +
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => removeItem(it.food.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${it.food.name}`}
                    hitSlop={6}
                    className="h-7 w-7 items-center justify-center rounded-field bg-surface"
                  >
                    <Text className="text-body font-bold text-content-muted">
                      ×
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))}
            <Text className="text-caption font-semibold text-content-secondary">
              {roundCalories(draftTotals.calories)} kcal · P{" "}
              {roundMacro(draftTotals.protein)}g · C {roundMacro(draftTotals.carbs)}
              g · F {roundMacro(draftTotals.fat)}g
            </Text>
          </View>
        ) : (
          <Text className="text-caption text-content-muted">
            Add foods below to build your recipe.
          </Text>
        )}

        <Button
          label={picking ? "Done choosing" : "Add foods"}
          variant="secondary"
          fullWidth
          disabled={busy}
          onPress={() => setPicking((p) => !p)}
        />

        {picking ? (
          <View className="gap-1.5">
            {foods.length === 0 ? (
              <Text className="text-caption text-content-muted">
                No foods available yet.
              </Text>
            ) : (
              foods.map((food) => (
                <Pressable
                  key={food.id}
                  onPress={() => addItem(food)}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${food.name} to recipe`}
                  style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                  className="flex-row items-center justify-between rounded-field border border-line-subtle bg-surface px-3 py-2"
                >
                  <Text
                    className="flex-1 pr-2 text-body text-content"
                    numberOfLines={1}
                  >
                    {food.name}
                  </Text>
                  <Text className="text-caption font-bold text-brand-dark">
                    + Add
                  </Text>
                </Pressable>
              ))
            )}
          </View>
        ) : null}

        {error ? (
          <Text className="text-caption font-semibold text-danger-ink">
            {error}
          </Text>
        ) : null}

        <Button
          label="Save recipe"
          fullWidth
          loading={busy}
          disabled={items.length === 0 || name.trim() === ""}
          onPress={() => void save()}
        />
      </Card>

      {/* Saved recipes */}
      {recipes.length === 0 ? (
        <EmptyState
          icon="📖"
          title="No saved recipes yet"
          description="Build one above to log several foods at once."
          compact
        />
      ) : (
        recipes.map((recipe) => (
          <RecipeCard
            key={recipe.id}
            recipe={recipe}
            busy={busy}
            onLog={(r) => void logToToday(r)}
            onDelete={(id) => void deleteRecipe(id)}
          />
        ))
      )}
    </View>
  );
}
