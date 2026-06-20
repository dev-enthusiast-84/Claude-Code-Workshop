import fs from "node:fs";
import path from "node:path";
import { SCHEMA_SQL, SEED_FOODS, USER_COLUMN_MIGRATIONS } from "@calorie/core";

/**
 * Minimal subset of the better-sqlite3 surface that queries.ts relies on.
 * Both the real better-sqlite3 Database and the node:sqlite shim below
 * conform to this so the rest of the app is driver-agnostic.
 */
export interface DbStatement {
  run(...params: unknown[]): unknown;
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
}

export interface DbLike {
  prepare(sql: string): DbStatement;
  exec(sql: string): void;
}

/**
 * Build a DbLike backed by node's built-in `node:sqlite` (DatabaseSync).
 *
 * This is the FALLBACK path used only if requiring better-sqlite3 throws at
 * import time (e.g. the native binary failed to build on Node 25). The
 * better-sqlite3 and node:sqlite APIs differ slightly:
 *   - better-sqlite3:  stmt.run(a, b)   / stmt.get(a)   / stmt.all(a)
 *   - node:sqlite:     stmt.run(a, b)   / stmt.get(a)   / stmt.all(a)
 * Both accept positional bind params spread as arguments, so a thin wrapper
 * is enough. node:sqlite is marked experimental and may emit a warning.
 */
function createNodeSqliteDb(file: string): DbLike {
  // Imported lazily/dynamically via require so bundlers don't try to resolve it.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { DatabaseSync } = require("node:sqlite") as {
    DatabaseSync: new (filename: string) => {
      prepare(sql: string): {
        run(...params: unknown[]): unknown;
        get(...params: unknown[]): unknown;
        all(...params: unknown[]): unknown[];
      };
      exec(sql: string): void;
    };
  };
  const inner = new DatabaseSync(file);
  // Per-connection prepared-statement cache. node:sqlite re-parses SQL on every
  // prepare(), so cache the wrapped statement by SQL text and reuse it for
  // repeated queries (better-sqlite3 caches internally, so its path is left
  // untouched).
  const cache = new Map<string, DbStatement>();
  return {
    prepare(sql: string): DbStatement {
      const cached = cache.get(sql);
      if (cached) return cached;
      const stmt = inner.prepare(sql);
      const wrapped: DbStatement = {
        run: (...params: unknown[]) => stmt.run(...params),
        get: (...params: unknown[]) => stmt.get(...params),
        all: (...params: unknown[]) => stmt.all(...params),
      };
      cache.set(sql, wrapped);
      return wrapped;
    },
    exec: (sql: string) => inner.exec(sql),
  };
}

/** Build a DbLike backed by better-sqlite3 (primary path). */
function createBetterSqliteDb(file: string): DbLike {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Database = require("better-sqlite3") as new (filename: string) => DbLike;
  return new Database(file);
}

/**
 * Resolve the SQLite file path. Override with CALORIE_DB_PATH (e.g. tests point
 * at a fresh temp file); defaults to `<cwd>/data/calorie.db`.
 */
function resolveDbFile(): string {
  const override = process.env.CALORIE_DB_PATH;
  if (override && override.trim()) {
    const file = path.resolve(override.trim());
    fs.mkdirSync(path.dirname(file), { recursive: true });
    return file;
  }
  const dataDir = path.join(process.cwd(), "data");
  fs.mkdirSync(dataDir, { recursive: true });
  return path.join(dataDir, "calorie.db");
}

function initDb(): DbLike {
  const file = resolveDbFile();

  let db: DbLike;
  try {
    db = createBetterSqliteDb(file);
  } catch (err) {
    // FALLBACK: better-sqlite3 could not be loaded (likely a native build
    // failure). Degrade to node's built-in SQLite so the app still runs.
    console.warn(
      "[db] better-sqlite3 failed to load, falling back to node:sqlite.",
      err
    );
    db = createNodeSqliteDb(file);
  }

  // Schema is idempotent (CREATE TABLE IF NOT EXISTS ...).
  db.exec(SCHEMA_SQL);

  // Idempotent column migrations for older databases. SQLite has no
  // "ADD COLUMN IF NOT EXISTS", so a duplicate-column error is expected and
  // benign — run each in its own try/catch.
  for (const migration of USER_COLUMN_MIGRATIONS) {
    try {
      db.exec(migration);
    } catch {
      // Column already exists — ignore.
    }
  }

  // Seed the foods table on first run only.
  const row = db.prepare("SELECT COUNT(*) AS count FROM foods").get() as
    | { count: number }
    | undefined;
  if (!row || row.count === 0) {
    const insert = db.prepare(
      `INSERT INTO foods (id, name, serving_size, base_grams, calories, protein, carbs, fat, is_custom)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const f of SEED_FOODS) {
      insert.run(
        f.id,
        f.name,
        f.servingSize,
        f.baseGrams,
        f.calories,
        f.protein,
        f.carbs,
        f.fat,
        f.isCustom ? 1 : 0
      );
    }
  }

  return db;
}

// Singleton guarded against Next.js dev hot-reload re-running this module.
const globalForDb = globalThis as unknown as { __calorieDb?: DbLike };

export const db: DbLike = globalForDb.__calorieDb ?? initDb();

if (process.env.NODE_ENV !== "production") {
  globalForDb.__calorieDb = db;
}
