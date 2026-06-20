import type {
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
  Unit,
} from "./types";

/** Payload to add a new log entry. */
export interface AddEntryInput {
  food: Food;
  unit: Unit;
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  /** Meal category; defaults to "snack" when omitted. */
  category?: MealCategory;
}

/** Patch applied to an existing log entry. */
export interface UpdateEntryPatch {
  unit?: Unit;
  amount?: number;
  category?: MealCategory;
}

/** Payload to add a planned meal-prep entry. */
export interface AddMealPlanInput {
  food: Food;
  unit: Unit;
  amount: number;
  /** YYYY-MM-DD */
  date: string;
}

/**
 * The data-access contract both platforms implement.
 * - Web: backed by fetch() calls to Next.js Route Handlers (server-side SQLite).
 * - Mobile: backed directly by expo-sqlite (on-device).
 *
 * UI code is written against this interface so screens are platform-agnostic.
 */
export interface StorageAdapter {
  listFoods(): Promise<Food[]>;
  createFood(input: NewFoodInput): Promise<Food>;
  deleteFood(id: string): Promise<void>;

  getLog(date: string): Promise<LogEntry[]>;
  /** All entries with a logDate in [from, to] (inclusive) — one query, no N+1. */
  getEntriesInRange?(from: string, to: string): Promise<LogEntry[]>;
  getSummary(from: string, to: string): Promise<DayTotal[]>;
  /**
   * Per-day calorie + macro totals over [from, to] (inclusive), for the
   * food-history trend charts. Optional until both platforms implement it.
   */
  getMacroSummary?(from: string, to: string): Promise<DayMacroTotal[]>;

  addEntry(input: AddEntryInput): Promise<LogEntry>;
  updateEntry(entryId: string, patch: UpdateEntryPatch): Promise<LogEntry>;
  removeEntry(entryId: string): Promise<void>;
  clearDay(date: string): Promise<void>;

  // --- Upcoming-week meal-prep planner ---
  /** Planned entries whose planDate is in [from, to] (inclusive). */
  getMealPlan(from: string, to: string): Promise<MealPlanEntry[]>;
  addMealPlanEntry(input: AddMealPlanInput): Promise<MealPlanEntry>;
  removeMealPlanEntry(planId: string): Promise<void>;
  /** Clear all planned entries in [from, to]. */
  clearMealPlan(from: string, to: string): Promise<void>;

  // --- Per-user daily calorie goal ---
  getCalorieGoal(): Promise<number>;
  setCalorieGoal(goal: number): Promise<number>;

  // --- Per-user profile (units, body metrics, goal) ---
  // Optional until both platforms wire the profile UI (Features 9/10).
  getProfile?(): Promise<PublicUser>;
  updateProfile?(patch: ProfilePatch): Promise<PublicUser>;

  // --- Hydration (water log, ml) — optional until both platforms implement ---
  /** Total ml logged for a day. */
  getWater?(date: string): Promise<number>;
  /** Add a ml amount to a day; resolves the new day total. */
  addWater?(date: string, ml: number): Promise<number>;
  /** Clear a day's water log. */
  clearWater?(date: string): Promise<void>;

  // --- Recipes (saved multi-food bundles) — optional until both implement ---
  listRecipes?(): Promise<Recipe[]>;
  createRecipe?(input: NewRecipeInput): Promise<Recipe>;
  deleteRecipe?(id: string): Promise<void>;
}
