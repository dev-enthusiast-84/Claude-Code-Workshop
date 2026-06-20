import { randomUUID } from "node:crypto";
import type {
  AddEntryInput,
  AddMealPlanInput,
  DayMacroTotal,
  DayTotal,
  Food,
  LogEntry,
  MealPlanEntry,
  NewFoodInput,
  NewRecipeInput,
  Recipe,
  RecipeItem,
  Unit,
  UpdateEntryPatch,
} from "@calorie/core";
import {
  normalizeGoal,
  normalizeRecipe,
  normalizeServings,
  normalizeWaterMl,
  toMealCategory,
} from "@calorie/core";
import { db } from "./db";

// ---------------------------------------------------------------------------
// Row shapes (snake_case, as stored in SQLite)
// ---------------------------------------------------------------------------

interface FoodRow {
  id: string;
  name: string;
  serving_size: string;
  base_grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  sugar: number | null;
  sodium: number | null;
  is_custom: number;
}

interface LogEntryRow {
  entry_id: string;
  log_date: string;
  food_id: string | null;
  name: string;
  serving_size: string;
  base_grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  sugar: number | null;
  sodium: number | null;
  unit: string;
  amount: number;
  category: string;
  added_at: string;
}

interface SummaryRow {
  log_date: string;
  calories: number | null;
}

interface MacroSummaryRow {
  log_date: string;
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
}

interface MealPlanEntryRow {
  plan_id: string;
  plan_date: string;
  food_id: string | null;
  name: string;
  serving_size: string;
  base_grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  sugar: number | null;
  sodium: number | null;
  unit: string;
  amount: number;
}

// ---------------------------------------------------------------------------
// Mappers: row (snake_case) <-> domain object (camelCase)
// ---------------------------------------------------------------------------

function foodFromRow(r: FoodRow): Food {
  return {
    id: r.id,
    name: r.name,
    servingSize: r.serving_size,
    baseGrams: r.base_grams,
    calories: r.calories,
    protein: r.protein,
    carbs: r.carbs,
    fat: r.fat,
    fiber: r.fiber ?? undefined,
    sugar: r.sugar ?? undefined,
    sodium: r.sodium ?? undefined,
    isCustom: r.is_custom === 1,
  };
}

function entryFromRow(r: LogEntryRow): LogEntry {
  // Reconstruct the food snapshot stored on the log row. Use the original
  // food_id when present so the snapshot keeps its identity.
  const food: Food = {
    id: r.food_id ?? r.entry_id,
    name: r.name,
    servingSize: r.serving_size,
    baseGrams: r.base_grams,
    calories: r.calories,
    protein: r.protein,
    carbs: r.carbs,
    fat: r.fat,
    fiber: r.fiber ?? undefined,
    sugar: r.sugar ?? undefined,
    sodium: r.sodium ?? undefined,
    isCustom: false,
  };
  return {
    entryId: r.entry_id,
    logDate: r.log_date,
    food,
    unit: r.unit as Unit,
    amount: r.amount,
    category: toMealCategory(r.category),
    addedAt: r.added_at,
  };
}

function mealPlanEntryFromRow(r: MealPlanEntryRow): MealPlanEntry {
  // Reconstruct the food snapshot stored on the plan row. Use the original
  // food_id when present so the snapshot keeps its identity.
  const food: Food = {
    id: r.food_id ?? r.plan_id,
    name: r.name,
    servingSize: r.serving_size,
    baseGrams: r.base_grams,
    calories: r.calories,
    protein: r.protein,
    carbs: r.carbs,
    fat: r.fat,
    fiber: r.fiber ?? undefined,
    sugar: r.sugar ?? undefined,
    sodium: r.sodium ?? undefined,
    isCustom: false,
  };
  return {
    planId: r.plan_id,
    planDate: r.plan_date,
    food,
    unit: r.unit as Unit,
    amount: r.amount,
  };
}

// ---------------------------------------------------------------------------
// Foods
// ---------------------------------------------------------------------------

export function listFoods(userId: string): Food[] {
  // Seed foods are global (is_custom = 0); custom foods are scoped to the user.
  const rows = db
    .prepare(
      "SELECT * FROM foods WHERE is_custom = 0 OR user_id = ? ORDER BY is_custom DESC, name ASC"
    )
    .all(userId) as FoodRow[];
  return rows.map(foodFromRow);
}

export function createFood(userId: string, input: NewFoodInput): Food {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO foods (id, name, serving_size, base_grams, calories, protein, carbs, fat, fiber, sugar, sodium, is_custom, user_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
  ).run(
    id,
    input.name,
    input.servingSize,
    input.baseGrams,
    input.calories,
    input.protein,
    input.carbs,
    input.fat,
    input.fiber ?? null,
    input.sugar ?? null,
    input.sodium ?? null,
    userId
  );
  return { ...input, id, isCustom: true };
}

export function deleteFood(userId: string, id: string): void {
  // Only the owning user's custom foods can be deleted (never seed foods).
  db.prepare(
    "DELETE FROM foods WHERE id = ? AND is_custom = 1 AND user_id = ?"
  ).run(id, userId);
}

// ---------------------------------------------------------------------------
// Log
// ---------------------------------------------------------------------------

export function getLog(userId: string, date: string): LogEntry[] {
  const rows = db
    .prepare(
      "SELECT * FROM log_entries WHERE user_id = ? AND log_date = ? ORDER BY added_at ASC"
    )
    .all(userId, date) as LogEntryRow[];
  return rows.map(entryFromRow);
}

export function getSummary(
  userId: string,
  from: string,
  to: string
): DayTotal[] {
  // Compute scaled calories in SQL: per-serving calories times the entry
  // factor (servings count, or grams relative to one serving's base_grams).
  const rows = db
    .prepare(
      `SELECT log_date,
              SUM(
                calories * (
                  CASE WHEN unit = 'gram'
                    THEN (CASE WHEN base_grams > 0 THEN amount / base_grams ELSE 0 END)
                    ELSE amount
                  END
                )
              ) AS calories
       FROM log_entries
       WHERE user_id = ? AND log_date >= ? AND log_date <= ?
       GROUP BY log_date`
    )
    .all(userId, from, to) as SummaryRow[];
  return rows.map((r) => ({ date: r.log_date, calories: r.calories ?? 0 }));
}

/**
 * Per-day totals for calories AND each macro (protein/carbs/fat) over the
 * inclusive [from, to] range, scaled the same way as getSummary(): per-serving
 * values times the entry factor (servings count, or grams relative to one
 * serving's base_grams). Powers the 30-day food-history trends chart.
 */
export function getMacroSummary(
  userId: string,
  from: string,
  to: string
): DayMacroTotal[] {
  const factor = `(
    CASE WHEN unit = 'gram'
      THEN (CASE WHEN base_grams > 0 THEN amount / base_grams ELSE 0 END)
      ELSE amount
    END
  )`;
  const rows = db
    .prepare(
      `SELECT log_date,
              SUM(calories * ${factor}) AS calories,
              SUM(protein  * ${factor}) AS protein,
              SUM(carbs    * ${factor}) AS carbs,
              SUM(fat      * ${factor}) AS fat
       FROM log_entries
       WHERE user_id = ? AND log_date >= ? AND log_date <= ?
       GROUP BY log_date`
    )
    .all(userId, from, to) as MacroSummaryRow[];
  return rows.map((r) => ({
    date: r.log_date,
    calories: r.calories ?? 0,
    protein: r.protein ?? 0,
    carbs: r.carbs ?? 0,
    fat: r.fat ?? 0,
  }));
}

/**
 * All of a user's log entries with a log_date in the inclusive [from, to]
 * range, ordered chronologically. Mapped like getLog(). Used to build the
 * weekly health profile.
 */
export function getEntriesInRange(
  userId: string,
  from: string,
  to: string
): LogEntry[] {
  const rows = db
    .prepare(
      "SELECT * FROM log_entries WHERE user_id = ? AND log_date >= ? AND log_date <= ? ORDER BY log_date ASC, added_at ASC"
    )
    .all(userId, from, to) as LogEntryRow[];
  return rows.map(entryFromRow);
}

function getEntryById(userId: string, entryId: string): LogEntry {
  const row = db
    .prepare("SELECT * FROM log_entries WHERE entry_id = ? AND user_id = ?")
    .get(entryId, userId) as LogEntryRow | undefined;
  if (!row) {
    throw new Error(`Log entry not found: ${entryId}`);
  }
  return entryFromRow(row);
}

export function addEntry(userId: string, input: AddEntryInput): LogEntry {
  const { food, unit, amount, date } = input;
  const category = toMealCategory(input.category);
  const entryId = randomUUID();
  const addedAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO log_entries
       (entry_id, log_date, food_id, name, serving_size, base_grams, calories, protein, carbs, fat, fiber, sugar, sodium, unit, amount, category, added_at, user_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    entryId,
    date,
    food.id,
    food.name,
    food.servingSize,
    food.baseGrams,
    food.calories,
    food.protein,
    food.carbs,
    food.fat,
    food.fiber ?? null,
    food.sugar ?? null,
    food.sodium ?? null,
    unit,
    amount,
    category,
    addedAt,
    userId
  );
  return getEntryById(userId, entryId);
}

export function updateEntry(
  userId: string,
  entryId: string,
  patch: UpdateEntryPatch
): LogEntry {
  const sets: string[] = [];
  const values: unknown[] = [];
  if (patch.unit !== undefined) {
    sets.push("unit = ?");
    values.push(patch.unit);
  }
  if (patch.amount !== undefined) {
    sets.push("amount = ?");
    values.push(patch.amount);
  }
  if (patch.category !== undefined) {
    sets.push("category = ?");
    values.push(toMealCategory(patch.category));
  }
  if (sets.length > 0) {
    values.push(entryId, userId);
    db.prepare(
      `UPDATE log_entries SET ${sets.join(", ")} WHERE entry_id = ? AND user_id = ?`
    ).run(...values);
  }
  return getEntryById(userId, entryId);
}

export function removeEntry(userId: string, entryId: string): void {
  db.prepare(
    "DELETE FROM log_entries WHERE entry_id = ? AND user_id = ?"
  ).run(entryId, userId);
}

export function clearDay(userId: string, date: string): void {
  db.prepare(
    "DELETE FROM log_entries WHERE log_date = ? AND user_id = ?"
  ).run(date, userId);
}

// ---------------------------------------------------------------------------
// Meal plan (upcoming-week meal-prep planner)
// ---------------------------------------------------------------------------

export function getMealPlan(
  userId: string,
  from: string,
  to: string
): MealPlanEntry[] {
  const rows = db
    .prepare(
      "SELECT * FROM meal_plan_entries WHERE user_id = ? AND plan_date >= ? AND plan_date <= ? ORDER BY plan_date ASC"
    )
    .all(userId, from, to) as MealPlanEntryRow[];
  return rows.map(mealPlanEntryFromRow);
}

function getMealPlanEntryById(userId: string, planId: string): MealPlanEntry {
  const row = db
    .prepare("SELECT * FROM meal_plan_entries WHERE plan_id = ? AND user_id = ?")
    .get(planId, userId) as MealPlanEntryRow | undefined;
  if (!row) {
    throw new Error(`Meal plan entry not found: ${planId}`);
  }
  return mealPlanEntryFromRow(row);
}

export function addMealPlanEntry(
  userId: string,
  input: AddMealPlanInput
): MealPlanEntry {
  const { food, unit, amount, date } = input;
  const planId = randomUUID();
  db.prepare(
    `INSERT INTO meal_plan_entries
       (plan_id, plan_date, food_id, name, serving_size, base_grams, calories, protein, carbs, fat, fiber, sugar, sodium, unit, amount, user_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    planId,
    date,
    food.id,
    food.name,
    food.servingSize,
    food.baseGrams,
    food.calories,
    food.protein,
    food.carbs,
    food.fat,
    food.fiber ?? null,
    food.sugar ?? null,
    food.sodium ?? null,
    unit,
    amount,
    userId
  );
  return getMealPlanEntryById(userId, planId);
}

export function removeMealPlanEntry(userId: string, planId: string): void {
  db.prepare(
    "DELETE FROM meal_plan_entries WHERE plan_id = ? AND user_id = ?"
  ).run(planId, userId);
}

export function clearMealPlan(userId: string, from: string, to: string): void {
  db.prepare(
    "DELETE FROM meal_plan_entries WHERE user_id = ? AND plan_date >= ? AND plan_date <= ?"
  ).run(userId, from, to);
}

// ---------------------------------------------------------------------------
// Per-user daily calorie goal
// ---------------------------------------------------------------------------

/** Read the user's daily calorie goal (clamped to a sane range). */
export function getCalorieGoal(userId: string): number {
  const row = db
    .prepare("SELECT daily_calorie_goal AS goal FROM users WHERE id = ?")
    .get(userId) as { goal: number | null } | undefined;
  return normalizeGoal(row?.goal);
}

/** Persist the user's daily calorie goal (clamped) and return the stored value. */
export function setCalorieGoal(userId: string, goal: number): number {
  const next = normalizeGoal(goal);
  db.prepare("UPDATE users SET daily_calorie_goal = ? WHERE id = ?").run(
    next,
    userId
  );
  return next;
}

// ---------------------------------------------------------------------------
// Water (hydration log — milliliters per day)
// ---------------------------------------------------------------------------

/** Total milliliters of water logged by the user on a given day. */
export function getWater(userId: string, date: string): number {
  const row = db
    .prepare(
      "SELECT SUM(ml) AS ml FROM water_log WHERE user_id = ? AND log_date = ?"
    )
    .get(userId, date) as { ml: number | null } | undefined;
  return Math.round(row?.ml ?? 0);
}

/** Append a water entry (clamped) and return the new running total for the day. */
export function addWater(userId: string, date: string, ml: number): number {
  const amount = normalizeWaterMl(ml);
  if (amount > 0) {
    db.prepare(
      "INSERT INTO water_log (id, user_id, log_date, ml, added_at) VALUES (?, ?, ?, ?, ?)"
    ).run(randomUUID(), userId, date, amount, new Date().toISOString());
  }
  return getWater(userId, date);
}

/** Remove all of a user's water entries for a day. */
export function clearWater(userId: string, date: string): void {
  db.prepare(
    "DELETE FROM water_log WHERE user_id = ? AND log_date = ?"
  ).run(userId, date);
}

// ---------------------------------------------------------------------------
// Recipes (saved multi-food bundles)
// ---------------------------------------------------------------------------

interface RecipeRow {
  id: string;
  name: string;
  created_at: string;
}

interface RecipeItemRow {
  recipe_id: string;
  food_id: string | null;
  name: string;
  serving_size: string;
  base_grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  sugar: number | null;
  sodium: number | null;
  servings: number;
}

function recipeItemFromRow(r: RecipeItemRow): RecipeItem {
  const food: Food = {
    id: r.food_id ?? `${r.recipe_id}:${r.name}`,
    name: r.name,
    servingSize: r.serving_size,
    baseGrams: r.base_grams,
    calories: r.calories,
    protein: r.protein,
    carbs: r.carbs,
    fat: r.fat,
    fiber: r.fiber ?? undefined,
    sugar: r.sugar ?? undefined,
    sodium: r.sodium ?? undefined,
    isCustom: false,
  };
  return { food, servings: r.servings };
}

/** List a user's saved recipes (newest first), each joined with its items. */
export function listRecipes(userId: string): Recipe[] {
  const recipeRows = db
    .prepare(
      "SELECT id, name, created_at FROM recipes WHERE user_id = ? ORDER BY created_at DESC"
    )
    .all(userId) as RecipeRow[];
  if (recipeRows.length === 0) return [];
  // Single JOIN query for all items across the user's recipes (avoids an N+1
  // SELECT per recipe), then group rows by recipe_id in JS.
  const itemRows = db
    .prepare(
      `SELECT ri.recipe_id, ri.food_id, ri.name, ri.serving_size, ri.base_grams,
              ri.calories, ri.protein, ri.carbs, ri.fat, ri.fiber, ri.sugar, ri.sodium, ri.servings
       FROM recipe_items ri
       JOIN recipes r ON r.id = ri.recipe_id
       WHERE r.user_id = ?`
    )
    .all(userId) as RecipeItemRow[];
  const itemsByRecipe = new Map<string, RecipeItem[]>();
  for (const row of itemRows) {
    const list = itemsByRecipe.get(row.recipe_id) ?? [];
    list.push(recipeItemFromRow(row));
    itemsByRecipe.set(row.recipe_id, list);
  }
  return recipeRows.map((r) => ({
    id: r.id,
    name: r.name,
    createdAt: r.created_at,
    items: itemsByRecipe.get(r.id) ?? [],
  }));
}

/** Create a recipe (with a snapshot of each item's food) and return it. */
export function createRecipe(userId: string, input: NewRecipeInput): Recipe {
  const normalized = normalizeRecipe(input);
  const id = randomUUID();
  const createdAt = new Date().toISOString();
  const insertItem = db.prepare(
    `INSERT INTO recipe_items
       (id, recipe_id, food_id, name, serving_size, base_grams, calories, protein, carbs, fat, fiber, sugar, sodium, servings)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  db.prepare(
    "INSERT INTO recipes (id, user_id, name, created_at) VALUES (?, ?, ?, ?)"
  ).run(id, userId, normalized.name, createdAt);
  for (const { food, servings } of normalized.items) {
    insertItem.run(
      randomUUID(),
      id,
      food.id,
      food.name,
      food.servingSize,
      food.baseGrams,
      food.calories,
      food.protein,
      food.carbs,
      food.fat,
      food.fiber ?? null,
      food.sugar ?? null,
      food.sodium ?? null,
      normalizeServings(servings)
    );
  }
  return {
    id,
    name: normalized.name,
    createdAt,
    items: normalized.items,
  };
}

/** Delete a user's recipe (and its items). No-op if not owned by the user. */
export function deleteRecipe(userId: string, id: string): void {
  const owned = db
    .prepare("SELECT id FROM recipes WHERE id = ? AND user_id = ?")
    .get(id, userId) as { id: string } | undefined;
  if (!owned) return;
  db.prepare("DELETE FROM recipe_items WHERE recipe_id = ?").run(id);
  db.prepare("DELETE FROM recipes WHERE id = ? AND user_id = ?").run(id, userId);
}
