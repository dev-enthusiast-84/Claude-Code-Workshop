import type { ReminderSettings } from "./reminders";

/** Unit a log entry's amount is expressed in. */
export type Unit = "serving" | "gram";

/** A food definition (either a built-in seed food or a user-created custom food). */
export interface Food {
  id: string;
  name: string;
  /** Human-readable serving label, e.g. "1 large egg", "100 g". */
  servingSize: string;
  /** Grams in one serving — enables gram-mode scaling. */
  baseGrams: number;
  /** Per-serving macros. */
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Optional per-serving micronutrients: fiber (g), sugar (g), sodium (mg). */
  fiber?: number;
  sugar?: number;
  sodium?: number;
  isCustom: boolean;
}

/** One entry in a day's food log. Stores a snapshot of the food at add time. */
export interface LogEntry {
  entryId: string;
  /** YYYY-MM-DD */
  logDate: string;
  food: Food;
  unit: Unit;
  /** Servings count when unit === "serving", grams when unit === "gram". */
  amount: number;
  /** Which meal this entry belongs to (defaults to "snack" when unset). */
  category: MealCategory;
  /** ISO timestamp. */
  addedAt: string;
}

/** Aggregate macros (+ micronutrients) for a set of entries. */
export interface Totals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Micronutrients: fiber (g), sugar (g), sodium (mg). Default 0. */
  fiber: number;
  sugar: number;
  sodium: number;
}

/** Per-day calorie total, used by the 7-day history strip. */
export interface DayTotal {
  date: string;
  calories: number;
}

/** Per-day calorie + macro totals, used by the food-history trend charts. */
export interface DayMacroTotal {
  date: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

/** A planned meal item for a day in the upcoming-week meal prep planner. */
export interface MealPlanEntry {
  planId: string;
  /** YYYY-MM-DD (a day in the upcoming week). */
  planDate: string;
  food: Food;
  unit: Unit;
  amount: number;
}

/** One aggregated line in the generated grocery list. */
export interface GroceryItem {
  name: string;
  /** Representative serving label for the food. */
  servingSize: string;
  /** Total servings across the week (gram entries converted via baseGrams). */
  totalServings: number;
  /** Total grams to buy across the week. */
  totalGrams: number;
  /** Total calories this item contributes across the week. */
  calories: number;
  /** How many planned entries rolled up into this line. */
  entryCount: number;
}

/** Input accepted when creating a custom food (id + isCustom are assigned by the store). */
export type NewFoodInput = Omit<Food, "id" | "isCustom">;

/** How a user authenticated. "guest" = an anonymous try-the-app account. */
export type AuthProvider = "email" | "google" | "apple" | "guest";

/** Which meal an entry belongs to. */
export type MealCategory = "breakfast" | "lunch" | "dinner" | "snack";

/** Measurement system for weights/heights. */
export type UnitSystem = "metric" | "imperial";

/** Energy display unit. */
export type EnergyUnit = "kcal" | "kJ";

/** A saved recipe: a named bundle of foods that logs as several entries at once. */
export interface RecipeItem {
  /** Snapshot of the food at the time it was added to the recipe. */
  food: Food;
  /** Number of servings of this food in the recipe. */
  servings: number;
}

export interface Recipe {
  id: string;
  name: string;
  items: RecipeItem[];
  createdAt: string;
}

/** Input accepted when creating a recipe (id + createdAt assigned by the store). */
export interface NewRecipeInput {
  name: string;
  items: RecipeItem[];
}

/** A user account (per-device; no cross-device sync). */
export interface User {
  id: string;
  email: string;
  name?: string;
  provider: AuthProvider;
  emailVerified: boolean;
  /** Personal daily calorie target. */
  dailyCalorieGoal: number;
  /** Preferred measurement system (defaults to "metric" when unset). */
  unitSystem?: UnitSystem;
  /** Optional body metrics used by the BMI calculator. */
  heightCm?: number;
  weightKg?: number;
  /**
   * Optional custom macro targets in grams/day. When unset, targets are derived
   * from the calorie goal via the default split (see `preferences.ts`).
   */
  proteinTargetG?: number;
  carbsTargetG?: number;
  fatTargetG?: number;
  /**
   * Preferred meal category to preselect when adding food. When unset, the app
   * falls back to a time-of-day guess (`defaultCategoryForNow`).
   */
  defaultMealCategory?: MealCategory;
  /** Preferred energy display unit (defaults to "kcal"). */
  energyUnit?: EnergyUnit;
  /** Daily hydration goal in milliliters (defaults to 2000). */
  waterGoalMl?: number;
  /** Per-user reminder/notification preferences (Phase 1). */
  reminderSettings?: ReminderSettings;
  createdAt: string;
}

/** The user shape safe to send to the client / store in a session (no secrets). */
export type PublicUser = Pick<
  User,
  | "id"
  | "email"
  | "name"
  | "provider"
  | "emailVerified"
  | "dailyCalorieGoal"
  | "unitSystem"
  | "heightCm"
  | "weightKg"
  | "proteinTargetG"
  | "carbsTargetG"
  | "fatTargetG"
  | "defaultMealCategory"
  | "energyUnit"
  | "waterGoalMl"
  | "reminderSettings"
  | "createdAt"
>;

/** Editable profile fields. */
export interface ProfilePatch {
  dailyCalorieGoal?: number;
  unitSystem?: UnitSystem;
  heightCm?: number;
  weightKg?: number;
  proteinTargetG?: number;
  carbsTargetG?: number;
  fatTargetG?: number;
  /** A `MealCategory` to set, or `null` to clear (revert to the time-of-day guess). */
  defaultMealCategory?: MealCategory | null;
  energyUnit?: EnergyUnit;
  waterGoalMl?: number;
  /** Replace the whole reminder settings object. */
  reminderSettings?: ReminderSettings;
}
