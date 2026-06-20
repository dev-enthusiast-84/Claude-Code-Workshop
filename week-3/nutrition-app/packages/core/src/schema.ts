/**
 * Canonical SQLite schema shared by both platforms (better-sqlite3 on web,
 * expo-sqlite on mobile). Both run these statements on first launch and seed
 * the `foods` table from SEED_FOODS when it is empty.
 *
 * Data is scoped per user via `user_id`:
 * - Seed foods are global (is_custom = 0, user_id NULL) and visible to everyone.
 * - Custom foods, log entries, and meal-plan entries carry the owning user_id.
 */
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  provider TEXT NOT NULL DEFAULT 'email',
  password_hash TEXT,
  email_verified INTEGER NOT NULL DEFAULT 0,
  verification_code TEXT,
  verification_expires_at TEXT,
  daily_calorie_goal REAL NOT NULL DEFAULT 2000,
  unit_system TEXT NOT NULL DEFAULT 'metric',
  height_cm REAL,
  weight_kg REAL,
  protein_target_g REAL,
  carbs_target_g REAL,
  fat_target_g REAL,
  default_meal_category TEXT,
  energy_unit TEXT NOT NULL DEFAULT 'kcal',
  water_goal_ml REAL,
  reminder_settings TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS foods (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  serving_size TEXT NOT NULL,
  base_grams REAL NOT NULL,
  calories REAL NOT NULL,
  protein REAL NOT NULL,
  carbs REAL NOT NULL,
  fat REAL NOT NULL,
  fiber REAL,
  sugar REAL,
  sodium REAL,
  is_custom INTEGER NOT NULL DEFAULT 0,
  user_id TEXT
);

CREATE INDEX IF NOT EXISTS idx_foods_custom_user ON foods(is_custom, user_id);

CREATE TABLE IF NOT EXISTS log_entries (
  entry_id TEXT PRIMARY KEY,
  log_date TEXT NOT NULL,
  food_id TEXT,
  name TEXT NOT NULL,
  serving_size TEXT NOT NULL,
  base_grams REAL NOT NULL,
  calories REAL NOT NULL,
  protein REAL NOT NULL,
  carbs REAL NOT NULL,
  fat REAL NOT NULL,
  fiber REAL,
  sugar REAL,
  sodium REAL,
  unit TEXT NOT NULL,
  amount REAL NOT NULL,
  category TEXT NOT NULL DEFAULT 'snack',
  added_at TEXT NOT NULL,
  user_id TEXT
);

CREATE INDEX IF NOT EXISTS idx_log_date ON log_entries(log_date);
CREATE INDEX IF NOT EXISTS idx_log_user ON log_entries(user_id, log_date);

CREATE TABLE IF NOT EXISTS meal_plan_entries (
  plan_id TEXT PRIMARY KEY,
  plan_date TEXT NOT NULL,
  food_id TEXT,
  name TEXT NOT NULL,
  serving_size TEXT NOT NULL,
  base_grams REAL NOT NULL,
  calories REAL NOT NULL,
  protein REAL NOT NULL,
  carbs REAL NOT NULL,
  fat REAL NOT NULL,
  fiber REAL,
  sugar REAL,
  sodium REAL,
  unit TEXT NOT NULL,
  amount REAL NOT NULL,
  user_id TEXT
);

CREATE INDEX IF NOT EXISTS idx_plan_date ON meal_plan_entries(plan_date);
CREATE INDEX IF NOT EXISTS idx_plan_user ON meal_plan_entries(user_id, plan_date);

CREATE TABLE IF NOT EXISTS water_log (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  log_date TEXT NOT NULL,
  ml REAL NOT NULL,
  added_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_water_user ON water_log(user_id, log_date);

CREATE TABLE IF NOT EXISTS recipes (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_recipes_user ON recipes(user_id);

CREATE TABLE IF NOT EXISTS recipe_items (
  id TEXT PRIMARY KEY,
  recipe_id TEXT NOT NULL,
  food_id TEXT,
  name TEXT NOT NULL,
  serving_size TEXT NOT NULL,
  base_grams REAL NOT NULL,
  calories REAL NOT NULL,
  protein REAL NOT NULL,
  carbs REAL NOT NULL,
  fat REAL NOT NULL,
  fiber REAL,
  sugar REAL,
  sodium REAL,
  servings REAL NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_recipe_items_recipe ON recipe_items(recipe_id);
`;

/**
 * Idempotent migrations for databases created before the auth/user_id columns
 * existed. SQLite can't do "ADD COLUMN IF NOT EXISTS", so each platform's db
 * init should run these inside try/catch (a duplicate-column error is benign).
 */
export const USER_COLUMN_MIGRATIONS: string[] = [
  "ALTER TABLE foods ADD COLUMN user_id TEXT",
  "ALTER TABLE log_entries ADD COLUMN user_id TEXT",
  "ALTER TABLE meal_plan_entries ADD COLUMN user_id TEXT",
  "ALTER TABLE log_entries ADD COLUMN category TEXT NOT NULL DEFAULT 'snack'",
  "ALTER TABLE users ADD COLUMN daily_calorie_goal REAL NOT NULL DEFAULT 2000",
  "ALTER TABLE users ADD COLUMN unit_system TEXT NOT NULL DEFAULT 'metric'",
  "ALTER TABLE users ADD COLUMN height_cm REAL",
  "ALTER TABLE users ADD COLUMN weight_kg REAL",
  "ALTER TABLE users ADD COLUMN protein_target_g REAL",
  "ALTER TABLE users ADD COLUMN carbs_target_g REAL",
  "ALTER TABLE users ADD COLUMN fat_target_g REAL",
  "ALTER TABLE users ADD COLUMN default_meal_category TEXT",
  "ALTER TABLE users ADD COLUMN energy_unit TEXT NOT NULL DEFAULT 'kcal'",
  "ALTER TABLE users ADD COLUMN water_goal_ml REAL",
  "ALTER TABLE users ADD COLUMN reminder_settings TEXT",
  // Micronutrients (fiber/sugar in g, sodium in mg) on every food-bearing table.
  "ALTER TABLE foods ADD COLUMN fiber REAL",
  "ALTER TABLE foods ADD COLUMN sugar REAL",
  "ALTER TABLE foods ADD COLUMN sodium REAL",
  "ALTER TABLE log_entries ADD COLUMN fiber REAL",
  "ALTER TABLE log_entries ADD COLUMN sugar REAL",
  "ALTER TABLE log_entries ADD COLUMN sodium REAL",
  "ALTER TABLE meal_plan_entries ADD COLUMN fiber REAL",
  "ALTER TABLE meal_plan_entries ADD COLUMN sugar REAL",
  "ALTER TABLE meal_plan_entries ADD COLUMN sodium REAL",
  "ALTER TABLE recipe_items ADD COLUMN fiber REAL",
  "ALTER TABLE recipe_items ADD COLUMN sugar REAL",
  "ALTER TABLE recipe_items ADD COLUMN sodium REAL",
];
