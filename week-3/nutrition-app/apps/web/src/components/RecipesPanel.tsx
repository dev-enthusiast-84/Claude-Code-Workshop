"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  normalizeServings,
  recipeTotals,
  validateRecipe,
  type Food,
  type MealCategory,
  type Recipe,
  type RecipeItem,
} from "@calorie/core";
import { webStorage } from "@/lib/webStorage";
import {
  Button,
  Card,
  EmptyState,
  Input,
  ListIcon,
  MacroPills,
  MinusIcon,
  PlusIcon,
  TrashIcon,
  useToast,
} from "@/components/ui";

/**
 * Recipes manager: build a named bundle from the user's foods (each with a
 * servings count), save it, then "Log to today" to add every item as a log
 * entry at once. Premium (non-guest) only — creation is gated by `canCreate`.
 */
export default function RecipesPanel({
  foods,
  category,
  logDate,
  canCreate,
  onLogged,
}: {
  foods: Food[];
  /** Meal category used when logging a recipe's items. */
  category: MealCategory;
  /** The day recipes are logged to. */
  logDate: string;
  /** Whether the signed-in user may create recipes (premium gate). */
  canCreate: boolean;
  /** Called after a recipe's items are logged so the parent can refresh. */
  onLogged?: () => void;
}) {
  const { notify } = useToast();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [busy, setBusy] = useState(false);

  // Draft recipe state.
  const [name, setName] = useState("");
  const [items, setItems] = useState<RecipeItem[]>([]);
  const [pick, setPick] = useState<string>("");

  const refresh = useCallback(async () => {
    setRecipes((await webStorage.listRecipes?.()) ?? []);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list = (await webStorage.listRecipes?.()) ?? [];
      if (!cancelled) setRecipes(list);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const draftTotals = useMemo(() => recipeTotals(items), [items]);

  const addPicked = useCallback(() => {
    if (!pick) return;
    const food = foods.find((f) => f.id === pick);
    if (!food) return;
    setItems((prev) => {
      const existing = prev.find((it) => it.food.id === food.id);
      if (existing) {
        return prev.map((it) =>
          it.food.id === food.id
            ? { ...it, servings: normalizeServings(it.servings + 1) }
            : it
        );
      }
      return [...prev, { food, servings: 1 }];
    });
    setPick("");
  }, [pick, foods]);

  const bump = useCallback((foodId: string, delta: number) => {
    setItems((prev) =>
      prev.map((it) =>
        it.food.id === foodId
          ? { ...it, servings: normalizeServings(it.servings + delta) }
          : it
      )
    );
  }, []);

  const removeItem = useCallback((foodId: string) => {
    setItems((prev) => prev.filter((it) => it.food.id !== foodId));
  }, []);

  const save = useCallback(async () => {
    const input = { name, items };
    const check = validateRecipe(input);
    if (!check.ok) {
      notify(check.error ?? "Invalid recipe.", "error");
      return;
    }
    setBusy(true);
    try {
      await webStorage.createRecipe?.(input);
      await refresh();
      setName("");
      setItems([]);
      notify(`Saved recipe "${name.trim()}"`);
    } finally {
      setBusy(false);
    }
  }, [name, items, notify, refresh]);

  const logRecipe = useCallback(
    async (recipe: Recipe) => {
      setBusy(true);
      try {
        for (const { food, servings } of recipe.items) {
          await webStorage.addEntry({
            food,
            unit: "serving",
            amount: servings,
            date: logDate,
            category,
          });
        }
        notify(`Logged "${recipe.name}"`);
        onLogged?.();
      } finally {
        setBusy(false);
      }
    },
    [logDate, category, notify, onLogged]
  );

  const remove = useCallback(
    async (id: string) => {
      setBusy(true);
      try {
        await webStorage.deleteRecipe?.(id);
        await refresh();
        notify("Deleted recipe", "info");
      } finally {
        setBusy(false);
      }
    },
    [refresh, notify]
  );

  return (
    <Card className="space-y-5 p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-base font-bold text-foreground">
          <span className="mr-1.5" aria-hidden="true">
            🍲
          </span>
          Recipes
        </h2>
        <span className="text-2xs text-subtle">
          {recipes.length} saved
        </span>
      </div>

      {/* Builder (premium only) */}
      {canCreate ? (
        <section className="space-y-3 rounded-xl border border-border bg-surface-2/40 p-4">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Recipe name (e.g. Power Breakfast)"
            aria-label="Recipe name"
          />

          <div className="flex gap-2">
            <select
              value={pick}
              onChange={(e) => setPick(e.target.value)}
              aria-label="Pick a food to add"
              className="h-9 min-w-0 flex-1 rounded-xl border border-border bg-canvas px-2 text-sm text-foreground focus:border-brand"
            >
              <option value="">Add a food…</option>
              {foods.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              variant="secondary"
              disabled={!pick || busy}
              onClick={addPicked}
            >
              <PlusIcon className="h-3.5 w-3.5" />
              Add
            </Button>
          </div>

          {items.length > 0 && (
            <ul className="space-y-2">
              {items.map((it) => (
                <li
                  key={it.food.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-2.5 py-2"
                >
                  <span className="min-w-0 truncate text-sm text-foreground">
                    {it.food.name}
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`Decrease ${it.food.name} servings`}
                      onClick={() => bump(it.food.id, -0.5)}
                      className="rounded-md p-1 text-subtle hover:bg-surface-hover"
                    >
                      <MinusIcon className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-10 text-center text-2xs font-semibold tabular-nums text-foreground">
                      {it.servings}×
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase ${it.food.name} servings`}
                      onClick={() => bump(it.food.id, 0.5)}
                      className="rounded-md p-1 text-subtle hover:bg-surface-hover"
                    >
                      <PlusIcon className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${it.food.name}`}
                      onClick={() => removeItem(it.food.id)}
                      className="rounded-md p-1 text-subtle hover:bg-danger/15 hover:text-danger-fg"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {items.length > 0 && (
            <MacroPills
              calories={draftTotals.calories}
              protein={draftTotals.protein}
              carbs={draftTotals.carbs}
              fat={draftTotals.fat}
            />
          )}

          <Button
            fullWidth
            size="sm"
            loading={busy}
            disabled={busy || !name.trim() || items.length === 0}
            onClick={() => void save()}
          >
            Save recipe
          </Button>
        </section>
      ) : (
        <p className="rounded-xl border border-dashed border-border bg-surface-2/40 px-4 py-3 text-xs text-muted">
          Create a free account to build and save your own recipes.
        </p>
      )}

      {/* Saved recipes */}
      {recipes.length === 0 ? (
        <EmptyState
          icon={<ListIcon />}
          title="No recipes yet"
          description="Bundle your go-to foods into a recipe and log them in one tap."
        />
      ) : (
        <ul className="space-y-2.5">
          {recipes.map((recipe) => {
            const t = recipeTotals(recipe.items);
            return (
              <li
                key={recipe.id}
                className="rounded-xl border border-border bg-surface-2/40 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {recipe.name}
                    </p>
                    <p className="text-2xs text-subtle">
                      {recipe.items.length} item
                      {recipe.items.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete ${recipe.name}`}
                    onClick={() => void remove(recipe.id)}
                    className="rounded-lg p-1.5 text-subtle transition-colors hover:bg-danger/15 hover:text-danger-fg"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <MacroPills
                    calories={t.calories}
                    protein={t.protein}
                    carbs={t.carbs}
                    fat={t.fat}
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => void logRecipe(recipe)}
                  >
                    <PlusIcon className="h-3.5 w-3.5" />
                    Log to today
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
