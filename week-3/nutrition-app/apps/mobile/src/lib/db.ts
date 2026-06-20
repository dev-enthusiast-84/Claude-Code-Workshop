import { openDatabaseSync, type SQLiteDatabase } from "expo-sqlite";
import { SCHEMA_SQL, SEED_FOODS, USER_COLUMN_MIGRATIONS } from "@calorie/core";

/**
 * On-device SQLite database for the mobile app.
 *
 * Uses expo-sqlite's modern synchronous API (`openDatabaseSync` +
 * `.execSync` / `.getAllSync` / `.runSync`). The handle is created lazily and
 * cached so the schema + seed only run once per process.
 */
let _db: SQLiteDatabase | null = null;

/** Get the shared database handle, initializing schema + seed on first use. */
export function getDb(): SQLiteDatabase {
  if (_db) return _db;

  const db = openDatabaseSync("calorie.db");

  // Schema is idempotent (CREATE TABLE IF NOT EXISTS ...).
  db.execSync(SCHEMA_SQL);

  // Idempotent column migrations for databases created before these columns
  // existed (category, daily_calorie_goal, user_id). SQLite has no
  // "ADD COLUMN IF NOT EXISTS", so a duplicate-column error here is benign.
  for (const sql of USER_COLUMN_MIGRATIONS) {
    try {
      db.execSync(sql);
    } catch {
      // Column already exists — ignore.
    }
  }

  // Seed the foods table on first run only.
  const row = db.getFirstSync<{ count: number }>(
    "SELECT COUNT(*) AS count FROM foods"
  );
  if (!row || row.count === 0) {
    for (const f of SEED_FOODS) {
      db.runSync(
        `INSERT INTO foods (id, name, serving_size, base_grams, calories, protein, carbs, fat, is_custom)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          f.id,
          f.name,
          f.servingSize,
          f.baseGrams,
          f.calories,
          f.protein,
          f.carbs,
          f.fat,
          f.isCustom ? 1 : 0,
        ]
      );
    }
  }

  _db = db;
  return _db;
}
