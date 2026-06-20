import type {
  AddEntryInput,
  AddMealPlanInput,
  DayMacroTotal,
  DayTotal,
  Food,
  LogEntry,
  MealCategory,
  MealPlanEntry,
  NewFoodInput,
  NewRecipeInput,
  ProfilePatch,
  PublicUser,
  Recipe,
  RecipeItem,
  StorageAdapter,
  Unit,
  UpdateEntryPatch,
} from "@calorie/core";
import {
  genId,
  mergeReminderSettings,
  normalizeEnergyUnit,
  normalizeGoal,
  normalizeMacroTarget,
  normalizeRecipe,
  normalizeServings,
  normalizeWaterGoal,
  normalizeWaterMl,
  toMealCategory,
} from "@calorie/core";
import { getDb } from "./db";
import { getUserById, normalizeUnitSystem, toPublicUser } from "./auth-db";
import { getCurrentUserId } from "./authStore";

/**
 * Resolve the signed-in user id for scoping queries. Every read/write below
 * filters by this so each per-device account sees only its own data.
 */
function requireUserId(): string {
  const id = getCurrentUserId();
  if (!id) throw new Error("Not signed in.");
  return id;
}

/**
 * StorageAdapter implemented directly over expo-sqlite. The contract is async,
 * but expo-sqlite's modern API is synchronous, so each method wraps a sync
 * call and returns a resolved Promise.
 */

/** RFC4122-ish v4 UUID without adding a dependency. */
function uuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// --- Row shapes (snake_case) -------------------------------------------------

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
  category: string | null;
  added_at: string;
}

interface SummaryRow {
  log_date: string;
  calories: number;
}

interface MacroSummaryRow {
  log_date: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

interface MealPlanRow {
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

// --- Mappers -----------------------------------------------------------------

function mapFood(row: FoodRow): Food {
  return {
    id: row.id,
    name: row.name,
    servingSize: row.serving_size,
    baseGrams: row.base_grams,
    calories: row.calories,
    protein: row.protein,
    carbs: row.carbs,
    fat: row.fat,
    fiber: row.fiber ?? undefined,
    sugar: row.sugar ?? undefined,
    sodium: row.sodium ?? undefined,
    isCustom: row.is_custom === 1,
  };
}

function mapMealPlanEntry(row: MealPlanRow): MealPlanEntry {
  return {
    planId: row.plan_id,
    planDate: row.plan_date,
    unit: row.unit as Unit,
    amount: row.amount,
    // Snapshot of the food as it was at add time.
    food: {
      id: row.food_id ?? "",
      name: row.name,
      servingSize: row.serving_size,
      baseGrams: row.base_grams,
      calories: row.calories,
      protein: row.protein,
      carbs: row.carbs,
      fat: row.fat,
      fiber: row.fiber ?? undefined,
      sugar: row.sugar ?? undefined,
      sodium: row.sodium ?? undefined,
      isCustom: false,
    },
  };
}

function mapEntry(row: LogEntryRow): LogEntry {
  return {
    entryId: row.entry_id,
    logDate: row.log_date,
    unit: row.unit as Unit,
    amount: row.amount,
    category: toMealCategory(row.category),
    addedAt: row.added_at,
    // Snapshot of the food as it was at add time.
    food: {
      id: row.food_id ?? "",
      name: row.name,
      servingSize: row.serving_size,
      baseGrams: row.base_grams,
      calories: row.calories,
      protein: row.protein,
      carbs: row.carbs,
      fat: row.fat,
      fiber: row.fiber ?? undefined,
      sugar: row.sugar ?? undefined,
      sodium: row.sodium ?? undefined,
      isCustom: false,
    },
  };
}

function mapRecipeItem(row: RecipeItemRow): RecipeItem {
  return {
    servings: row.servings,
    food: {
      id: row.food_id ?? "",
      name: row.name,
      servingSize: row.serving_size,
      baseGrams: row.base_grams,
      calories: row.calories,
      protein: row.protein,
      carbs: row.carbs,
      fat: row.fat,
      fiber: row.fiber ?? undefined,
      sugar: row.sugar ?? undefined,
      sodium: row.sodium ?? undefined,
      isCustom: false,
    },
  };
}

// --- Adapter -----------------------------------------------------------------

export const nativeStorage: StorageAdapter = {
  async listFoods(): Promise<Food[]> {
    const db = getDb();
    const userId = requireUserId();
    // Global seed foods (is_custom = 0) plus this user's own custom foods.
    const rows = db.getAllSync<FoodRow>(
      "SELECT * FROM foods WHERE is_custom = 0 OR user_id = ? ORDER BY is_custom DESC, name ASC",
      [userId]
    );
    return rows.map(mapFood);
  },

  async createFood(input: NewFoodInput): Promise<Food> {
    const db = getDb();
    const userId = requireUserId();
    const food: Food = {
      id: uuid(),
      name: input.name,
      servingSize: input.servingSize,
      baseGrams: input.baseGrams,
      calories: input.calories,
      protein: input.protein,
      carbs: input.carbs,
      fat: input.fat,
      fiber: input.fiber,
      sugar: input.sugar,
      sodium: input.sodium,
      isCustom: true,
    };
    db.runSync(
      `INSERT INTO foods (id, name, serving_size, base_grams, calories, protein, carbs, fat, fiber, sugar, sodium, is_custom, user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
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
        1,
        userId,
      ]
    );
    return food;
  },

  async deleteFood(id: string): Promise<void> {
    const db = getDb();
    const userId = requireUserId();
    // Only a user's own custom foods are deletable.
    db.runSync(
      "DELETE FROM foods WHERE id = ? AND is_custom = 1 AND user_id = ?",
      [id, userId]
    );
  },

  async getLog(date: string): Promise<LogEntry[]> {
    const db = getDb();
    const userId = requireUserId();
    const rows = db.getAllSync<LogEntryRow>(
      "SELECT * FROM log_entries WHERE log_date = ? AND user_id = ? ORDER BY added_at ASC",
      [date, userId]
    );
    return rows.map(mapEntry);
  },

  async getEntriesInRange(from: string, to: string): Promise<LogEntry[]> {
    const db = getDb();
    const userId = requireUserId();
    // Single range query (mirrors getLog) instead of one getLog per day.
    const rows = db.getAllSync<LogEntryRow>(
      "SELECT * FROM log_entries WHERE log_date >= ? AND log_date <= ? AND user_id = ? ORDER BY log_date ASC, added_at ASC",
      [from, to, userId]
    );
    return rows.map(mapEntry);
  },

  async getSummary(from: string, to: string): Promise<DayTotal[]> {
    const db = getDb();
    const userId = requireUserId();
    // Scale calories per entry by its unit/amount, then sum per day.
    const rows = db.getAllSync<SummaryRow>(
      `SELECT log_date,
              SUM(calories * (CASE WHEN unit = 'gram' THEN amount / base_grams ELSE amount END)) AS calories
       FROM log_entries
       WHERE log_date >= ? AND log_date <= ? AND user_id = ?
       GROUP BY log_date`,
      [from, to, userId]
    );
    return rows.map((r) => ({ date: r.log_date, calories: r.calories ?? 0 }));
  },

  async getMacroSummary(from: string, to: string): Promise<DayMacroTotal[]> {
    const db = getDb();
    const userId = requireUserId();
    // Scale each macro (and calories) per entry by its unit/amount, then sum
    // per day. Same serving/gram factor used by getSummary.
    const rows = db.getAllSync<MacroSummaryRow>(
      `SELECT log_date,
              SUM(calories * (CASE WHEN unit = 'gram' THEN amount / base_grams ELSE amount END)) AS calories,
              SUM(protein  * (CASE WHEN unit = 'gram' THEN amount / base_grams ELSE amount END)) AS protein,
              SUM(carbs    * (CASE WHEN unit = 'gram' THEN amount / base_grams ELSE amount END)) AS carbs,
              SUM(fat      * (CASE WHEN unit = 'gram' THEN amount / base_grams ELSE amount END)) AS fat
       FROM log_entries
       WHERE log_date >= ? AND log_date <= ? AND user_id = ?
       GROUP BY log_date`,
      [from, to, userId]
    );
    return rows.map((r) => ({
      date: r.log_date,
      calories: r.calories ?? 0,
      protein: r.protein ?? 0,
      carbs: r.carbs ?? 0,
      fat: r.fat ?? 0,
    }));
  },

  async addEntry(input: AddEntryInput): Promise<LogEntry> {
    const db = getDb();
    const userId = requireUserId();
    const category = toMealCategory(input.category);
    const entry: LogEntry = {
      entryId: uuid(),
      logDate: input.date,
      food: input.food,
      unit: input.unit,
      amount: input.amount,
      category,
      addedAt: new Date().toISOString(),
    };
    db.runSync(
      `INSERT INTO log_entries
         (entry_id, log_date, food_id, name, serving_size, base_grams, calories, protein, carbs, fat, fiber, sugar, sodium, unit, amount, category, added_at, user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.entryId,
        entry.logDate,
        input.food.id,
        input.food.name,
        input.food.servingSize,
        input.food.baseGrams,
        input.food.calories,
        input.food.protein,
        input.food.carbs,
        input.food.fat,
        input.food.fiber ?? null,
        input.food.sugar ?? null,
        input.food.sodium ?? null,
        entry.unit,
        entry.amount,
        entry.category,
        entry.addedAt,
        userId,
      ]
    );
    return entry;
  },

  async updateEntry(
    entryId: string,
    patch: UpdateEntryPatch
  ): Promise<LogEntry> {
    const db = getDb();
    const userId = requireUserId();
    const existing = db.getFirstSync<LogEntryRow>(
      "SELECT * FROM log_entries WHERE entry_id = ? AND user_id = ?",
      [entryId, userId]
    );
    if (!existing) {
      throw new Error(`Log entry not found: ${entryId}`);
    }
    const nextUnit = patch.unit ?? (existing.unit as Unit);
    const nextAmount = patch.amount ?? existing.amount;
    const nextCategory: MealCategory =
      patch.category !== undefined
        ? toMealCategory(patch.category)
        : toMealCategory(existing.category);
    db.runSync(
      "UPDATE log_entries SET unit = ?, amount = ?, category = ? WHERE entry_id = ? AND user_id = ?",
      [nextUnit, nextAmount, nextCategory, entryId, userId]
    );
    return mapEntry({
      ...existing,
      unit: nextUnit,
      amount: nextAmount,
      category: nextCategory,
    });
  },

  async removeEntry(entryId: string): Promise<void> {
    const db = getDb();
    const userId = requireUserId();
    db.runSync("DELETE FROM log_entries WHERE entry_id = ? AND user_id = ?", [
      entryId,
      userId,
    ]);
  },

  async clearDay(date: string): Promise<void> {
    const db = getDb();
    const userId = requireUserId();
    db.runSync("DELETE FROM log_entries WHERE log_date = ? AND user_id = ?", [
      date,
      userId,
    ]);
  },

  // --- Upcoming-week meal-prep planner ---

  async getMealPlan(from: string, to: string): Promise<MealPlanEntry[]> {
    const db = getDb();
    const userId = requireUserId();
    const rows = db.getAllSync<MealPlanRow>(
      "SELECT * FROM meal_plan_entries WHERE plan_date >= ? AND plan_date <= ? AND user_id = ? ORDER BY plan_date ASC",
      [from, to, userId]
    );
    return rows.map(mapMealPlanEntry);
  },

  async addMealPlanEntry(input: AddMealPlanInput): Promise<MealPlanEntry> {
    const db = getDb();
    const userId = requireUserId();
    const entry: MealPlanEntry = {
      planId: genId(),
      planDate: input.date,
      food: input.food,
      unit: input.unit,
      amount: input.amount,
    };
    db.runSync(
      `INSERT INTO meal_plan_entries
         (plan_id, plan_date, food_id, name, serving_size, base_grams, calories, protein, carbs, fat, fiber, sugar, sodium, unit, amount, user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.planId,
        entry.planDate,
        input.food.id,
        input.food.name,
        input.food.servingSize,
        input.food.baseGrams,
        input.food.calories,
        input.food.protein,
        input.food.carbs,
        input.food.fat,
        input.food.fiber ?? null,
        input.food.sugar ?? null,
        input.food.sodium ?? null,
        entry.unit,
        entry.amount,
        userId,
      ]
    );
    return entry;
  },

  async removeMealPlanEntry(planId: string): Promise<void> {
    const db = getDb();
    const userId = requireUserId();
    db.runSync("DELETE FROM meal_plan_entries WHERE plan_id = ? AND user_id = ?", [
      planId,
      userId,
    ]);
  },

  async clearMealPlan(from: string, to: string): Promise<void> {
    const db = getDb();
    const userId = requireUserId();
    db.runSync(
      "DELETE FROM meal_plan_entries WHERE plan_date >= ? AND plan_date <= ? AND user_id = ?",
      [from, to, userId]
    );
  },

  // --- Per-user daily calorie goal ---

  async getCalorieGoal(): Promise<number> {
    const db = getDb();
    const userId = requireUserId();
    const row = db.getFirstSync<{ daily_calorie_goal: number }>(
      "SELECT daily_calorie_goal FROM users WHERE id = ?",
      [userId]
    );
    return normalizeGoal(row?.daily_calorie_goal);
  },

  async setCalorieGoal(goal: number): Promise<number> {
    const db = getDb();
    const userId = requireUserId();
    const next = normalizeGoal(goal);
    db.runSync("UPDATE users SET daily_calorie_goal = ? WHERE id = ?", [
      next,
      userId,
    ]);
    return next;
  },

  // --- Per-user profile (units, body metrics, goal) ---

  async getProfile(): Promise<PublicUser> {
    const userId = requireUserId();
    const user = getUserById(userId);
    if (!user) throw new Error("Not signed in.");
    return toPublicUser(user);
  },

  async updateProfile(patch: ProfilePatch): Promise<PublicUser> {
    const db = getDb();
    const userId = requireUserId();
    const current = getUserById(userId);
    if (!current) throw new Error("Not signed in.");

    const nextGoal =
      patch.dailyCalorieGoal !== undefined
        ? normalizeGoal(patch.dailyCalorieGoal)
        : current.dailyCalorieGoal;
    const nextUnit =
      patch.unitSystem !== undefined
        ? normalizeUnitSystem(patch.unitSystem)
        : current.unitSystem ?? "metric";
    const nextHeight =
      patch.heightCm !== undefined
        ? patch.heightCm > 0
          ? patch.heightCm
          : null
        : current.heightCm ?? null;
    const nextWeight =
      patch.weightKg !== undefined
        ? patch.weightKg > 0
          ? patch.weightKg
          : null
        : current.weightKg ?? null;

    // Macro targets: 0/invalid clears the custom target (falls back to default).
    const targetOrNull = (
      next: number | undefined,
      currentValue: number | undefined
    ): number | null => {
      if (next === undefined) return currentValue ?? null;
      const g = normalizeMacroTarget(next);
      return g > 0 ? g : null;
    };
    const nextProtein = targetOrNull(patch.proteinTargetG, current.proteinTargetG);
    const nextCarbs = targetOrNull(patch.carbsTargetG, current.carbsTargetG);
    const nextFat = targetOrNull(patch.fatTargetG, current.fatTargetG);
    const nextDefaultCategory =
      patch.defaultMealCategory !== undefined
        ? patch.defaultMealCategory
          ? toMealCategory(patch.defaultMealCategory)
          : null
        : current.defaultMealCategory ?? null;
    const nextEnergyUnit =
      patch.energyUnit !== undefined
        ? normalizeEnergyUnit(patch.energyUnit)
        : current.energyUnit ?? "kcal";
    const nextWaterGoal =
      patch.waterGoalMl !== undefined
        ? normalizeWaterGoal(patch.waterGoalMl)
        : current.waterGoalMl ?? null;
    // Reminder settings persist as a JSON blob. A new patch fully replaces the
    // stored object (callers merge onto current before saving); when absent we
    // re-serialize the current value so the column round-trips unchanged.
    const nextReminderSettings =
      patch.reminderSettings !== undefined
        ? JSON.stringify(mergeReminderSettings(patch.reminderSettings))
        : current.reminderSettings
          ? JSON.stringify(current.reminderSettings)
          : null;

    db.runSync(
      "UPDATE users SET daily_calorie_goal = ?, unit_system = ?, height_cm = ?, weight_kg = ?, protein_target_g = ?, carbs_target_g = ?, fat_target_g = ?, default_meal_category = ?, energy_unit = ?, water_goal_ml = ?, reminder_settings = ? WHERE id = ?",
      [
        nextGoal,
        nextUnit,
        nextHeight,
        nextWeight,
        nextProtein,
        nextCarbs,
        nextFat,
        nextDefaultCategory,
        nextEnergyUnit,
        nextWaterGoal,
        nextReminderSettings,
        userId,
      ]
    );

    const updated = getUserById(userId);
    if (!updated) throw new Error("Failed to update profile.");
    return toPublicUser(updated);
  },

  // --- Hydration (water log, ml) ---

  async getWater(date: string): Promise<number> {
    const db = getDb();
    const userId = requireUserId();
    const row = db.getFirstSync<{ total: number | null }>(
      "SELECT SUM(ml) AS total FROM water_log WHERE log_date = ? AND user_id = ?",
      [date, userId]
    );
    return Math.round(row?.total ?? 0);
  },

  async addWater(date: string, ml: number): Promise<number> {
    const db = getDb();
    const userId = requireUserId();
    const amount = normalizeWaterMl(ml);
    if (amount > 0) {
      db.runSync(
        "INSERT INTO water_log (id, user_id, log_date, ml, added_at) VALUES (?, ?, ?, ?, ?)",
        [uuid(), userId, date, amount, new Date().toISOString()]
      );
    }
    const row = db.getFirstSync<{ total: number | null }>(
      "SELECT SUM(ml) AS total FROM water_log WHERE log_date = ? AND user_id = ?",
      [date, userId]
    );
    return Math.round(row?.total ?? 0);
  },

  async clearWater(date: string): Promise<void> {
    const db = getDb();
    const userId = requireUserId();
    db.runSync("DELETE FROM water_log WHERE log_date = ? AND user_id = ?", [
      date,
      userId,
    ]);
  },

  // --- Recipes (saved multi-food bundles) ---

  async listRecipes(): Promise<Recipe[]> {
    const db = getDb();
    const userId = requireUserId();
    const recipeRows = db.getAllSync<RecipeRow>(
      "SELECT id, name, created_at FROM recipes WHERE user_id = ? ORDER BY created_at DESC",
      [userId]
    );
    if (recipeRows.length === 0) return [];
    const itemRows = db.getAllSync<RecipeItemRow>(
      `SELECT ri.recipe_id, ri.food_id, ri.name, ri.serving_size, ri.base_grams,
              ri.calories, ri.protein, ri.carbs, ri.fat, ri.fiber, ri.sugar, ri.sodium, ri.servings
       FROM recipe_items ri
       JOIN recipes r ON r.id = ri.recipe_id
       WHERE r.user_id = ?`,
      [userId]
    );
    const itemsByRecipe = new Map<string, RecipeItem[]>();
    for (const row of itemRows) {
      const list = itemsByRecipe.get(row.recipe_id) ?? [];
      list.push(mapRecipeItem(row));
      itemsByRecipe.set(row.recipe_id, list);
    }
    return recipeRows.map((r) => ({
      id: r.id,
      name: r.name,
      createdAt: r.created_at,
      items: itemsByRecipe.get(r.id) ?? [],
    }));
  },

  async createRecipe(input: NewRecipeInput): Promise<Recipe> {
    const db = getDb();
    const userId = requireUserId();
    const normalized = normalizeRecipe(input);
    const recipe: Recipe = {
      id: uuid(),
      name: normalized.name,
      items: normalized.items,
      createdAt: new Date().toISOString(),
    };
    db.runSync(
      "INSERT INTO recipes (id, user_id, name, created_at) VALUES (?, ?, ?, ?)",
      [recipe.id, userId, recipe.name, recipe.createdAt]
    );
    for (const item of recipe.items) {
      db.runSync(
        `INSERT INTO recipe_items
           (id, recipe_id, food_id, name, serving_size, base_grams, calories, protein, carbs, fat, fiber, sugar, sodium, servings)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          uuid(),
          recipe.id,
          item.food.id,
          item.food.name,
          item.food.servingSize,
          item.food.baseGrams,
          item.food.calories,
          item.food.protein,
          item.food.carbs,
          item.food.fat,
          item.food.fiber ?? null,
          item.food.sugar ?? null,
          item.food.sodium ?? null,
          normalizeServings(item.servings),
        ]
      );
    }
    return recipe;
  },

  async deleteRecipe(id: string): Promise<void> {
    const db = getDb();
    const userId = requireUserId();
    // Only delete items belonging to a recipe owned by this user.
    const owned = db.getFirstSync<{ id: string }>(
      "SELECT id FROM recipes WHERE id = ? AND user_id = ?",
      [id, userId]
    );
    if (!owned) return;
    db.runSync("DELETE FROM recipe_items WHERE recipe_id = ?", [id]);
    db.runSync("DELETE FROM recipes WHERE id = ? AND user_id = ?", [id, userId]);
  },
};
