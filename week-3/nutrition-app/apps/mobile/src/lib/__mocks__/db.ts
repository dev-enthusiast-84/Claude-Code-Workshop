/**
 * In-memory test double for `src/lib/db.ts`.
 *
 * Rather than emulate a full SQL engine, this implements just the handful of
 * statements the app actually issues (see auth-db.ts / nativeStorage.ts) against
 * plain JS arrays. It is deliberately small but faithful enough that the real
 * data-access modules run unmodified against it — giving reliable, fast tests
 * for `nativeStorage` user-scoping and `auth-db` flows without expo-sqlite.
 *
 * Activate with `jest.mock("./db")` (or "@/lib/db"); reset between tests with
 * the exported `__resetDb()`.
 */
import { SEED_FOODS } from "@calorie/core";

type Row = Record<string, unknown>;

interface Store {
  users: Row[];
  foods: Row[];
  log_entries: Row[];
  meal_plan_entries: Row[];
  water_log: Row[];
  recipes: Row[];
  recipe_items: Row[];
}

const store: Store = {
  users: [],
  foods: [],
  log_entries: [],
  meal_plan_entries: [],
  water_log: [],
  recipes: [],
  recipe_items: [],
};

/** Clear all tables and re-seed the global foods, mimicking a fresh db. */
export function __resetDb(): void {
  store.users = [];
  store.foods = [];
  store.log_entries = [];
  store.meal_plan_entries = [];
  store.water_log = [];
  store.recipes = [];
  store.recipe_items = [];
  for (const f of SEED_FOODS) {
    store.foods.push({
      id: f.id,
      name: f.name,
      serving_size: f.servingSize,
      base_grams: f.baseGrams,
      calories: f.calories,
      protein: f.protein,
      carbs: f.carbs,
      fat: f.fat,
      is_custom: f.isCustom ? 1 : 0,
      user_id: null,
    });
  }
}

/** Direct access to the backing tables (handy for assertions). */
export function __store(): Store {
  return store;
}

const norm = (sql: string) => sql.replace(/\s+/g, " ").trim();

function fakeDb() {
  return {
    // Schema / migrations / index creation — no-ops for the in-memory store.
    execSync(_sql: string): void {},

    runSync(sql: string, params: unknown[] = []): { changes: number } {
      const q = norm(sql);
      let changes = 0;

      // --- INSERTs ---
      if (/^INSERT INTO users/i.test(q)) {
        // Three insert shapes (distinguished by the literal in the VALUES list):
        //  - email signup: provider literal 'email', 7 params (incl. code/expiry)
        //  - guest:        provider literal 'guest', 5 params (id,email,name,goal,createdAt)
        //  - oauth:        provider is a ?       , 6 params (id,email,name,provider,goal,createdAt)
        const guestLiteral = /VALUES \(\?, \?, \?, 'guest'/i.test(q);
        const emailLiteral = /VALUES \(\?, \?, 'email'|provider, password_hash, email_verified, verification_code/i.test(q) || /, 'email', \?/i.test(q);
        let row: Row;
        // Newer columns are always seeded null on insert (set later via
        // updateProfile). Spread last so every insert shape includes them.
        const profileDefaults = {
          unit_system: "metric",
          height_cm: null,
          weight_kg: null,
          protein_target_g: null,
          carbs_target_g: null,
          fat_target_g: null,
          default_meal_category: null,
          energy_unit: null,
          water_goal_ml: null,
          reminder_settings: null,
        };
        if (guestLiteral) {
          row = {
            id: params[0],
            email: params[1],
            name: params[2],
            provider: "guest",
            password_hash: null,
            email_verified: 1,
            verification_code: null,
            verification_expires_at: null,
            daily_calorie_goal: params[3],
            created_at: params[4],
            ...profileDefaults,
          };
        } else if (params.length === 6) {
          // OAuth insert: provider supplied as a bind param.
          row = {
            id: params[0],
            email: params[1],
            name: params[2],
            provider: params[3],
            password_hash: null,
            email_verified: 1,
            verification_code: null,
            verification_expires_at: null,
            daily_calorie_goal: params[4],
            created_at: params[5],
            ...profileDefaults,
          };
        } else {
          // Email signup.
          void emailLiteral;
          row = {
            id: params[0],
            email: params[1],
            name: params[2],
            provider: "email",
            password_hash: params[3],
            email_verified: 0,
            verification_code: params[4],
            verification_expires_at: params[5],
            daily_calorie_goal: 2000,
            created_at: params[6],
            ...profileDefaults,
          };
        }
        store.users.push(row);
        return { changes: 1 };
      }

      if (/^INSERT INTO foods/i.test(q)) {
        const hasUser = /user_id/i.test(q);
        store.foods.push({
          id: params[0],
          name: params[1],
          serving_size: params[2],
          base_grams: params[3],
          calories: params[4],
          protein: params[5],
          carbs: params[6],
          fat: params[7],
          fiber: params[8],
          sugar: params[9],
          sodium: params[10],
          is_custom: params[11],
          user_id: hasUser ? params[12] : null,
        });
        return { changes: 1 };
      }

      if (/^INSERT INTO log_entries/i.test(q)) {
        store.log_entries.push({
          entry_id: params[0],
          log_date: params[1],
          food_id: params[2],
          name: params[3],
          serving_size: params[4],
          base_grams: params[5],
          calories: params[6],
          protein: params[7],
          carbs: params[8],
          fat: params[9],
          fiber: params[10],
          sugar: params[11],
          sodium: params[12],
          unit: params[13],
          amount: params[14],
          category: params[15],
          added_at: params[16],
          user_id: params[17],
        });
        return { changes: 1 };
      }

      if (/^INSERT INTO meal_plan_entries/i.test(q)) {
        store.meal_plan_entries.push({
          plan_id: params[0],
          plan_date: params[1],
          food_id: params[2],
          name: params[3],
          serving_size: params[4],
          base_grams: params[5],
          calories: params[6],
          protein: params[7],
          carbs: params[8],
          fat: params[9],
          fiber: params[10],
          sugar: params[11],
          sodium: params[12],
          unit: params[13],
          amount: params[14],
          user_id: params[15],
        });
        return { changes: 1 };
      }

      if (/^INSERT INTO water_log/i.test(q)) {
        store.water_log.push({
          id: params[0],
          user_id: params[1],
          log_date: params[2],
          ml: params[3],
          added_at: params[4],
        });
        return { changes: 1 };
      }

      if (/^INSERT INTO recipes/i.test(q)) {
        store.recipes.push({
          id: params[0],
          user_id: params[1],
          name: params[2],
          created_at: params[3],
        });
        return { changes: 1 };
      }

      if (/^INSERT INTO recipe_items/i.test(q)) {
        store.recipe_items.push({
          id: params[0],
          recipe_id: params[1],
          food_id: params[2],
          name: params[3],
          serving_size: params[4],
          base_grams: params[5],
          calories: params[6],
          protein: params[7],
          carbs: params[8],
          fat: params[9],
          fiber: params[10],
          sugar: params[11],
          sodium: params[12],
          servings: params[13],
        });
        return { changes: 1 };
      }

      // --- UPDATEs (users) ---
      if (/^UPDATE users SET verification_code/i.test(q)) {
        const [code, expires, email] = params;
        for (const u of store.users)
          if (u.email === email) {
            u.verification_code = code;
            u.verification_expires_at = expires;
            changes++;
          }
        return { changes };
      }
      if (/^UPDATE users SET email_verified = 1, verification_code = NULL/i.test(q)) {
        const [email] = params;
        for (const u of store.users)
          if (u.email === email) {
            u.email_verified = 1;
            u.verification_code = null;
            u.verification_expires_at = null;
            changes++;
          }
        return { changes };
      }
      if (/^UPDATE users SET provider/i.test(q)) {
        const [provider, name, id] = params;
        for (const u of store.users)
          if (u.id === id) {
            u.provider = provider;
            u.email_verified = 1;
            if (name != null) u.name = name; // COALESCE(?, name)
            changes++;
          }
        return { changes };
      }
      // Profile update (goal + unit_system + body metrics). Must be checked
      // before the plain daily_calorie_goal handler below (which matches the
      // same prefix).
      if (/^UPDATE users SET daily_calorie_goal = \?, unit_system/i.test(q)) {
        // Real query order: goal, unit, height, weight, protein, carbs, fat,
        // default_meal_category, energy_unit, water_goal_ml, id.
        const [
          goal,
          unit,
          height,
          weight,
          protein,
          carbs,
          fat,
          defaultMealCategory,
          energyUnit,
          waterGoalMl,
          reminderSettings,
          id,
        ] = params;
        for (const u of store.users)
          if (u.id === id) {
            u.daily_calorie_goal = goal;
            u.unit_system = unit;
            u.height_cm = height;
            u.weight_kg = weight;
            u.protein_target_g = protein;
            u.carbs_target_g = carbs;
            u.fat_target_g = fat;
            u.default_meal_category = defaultMealCategory;
            u.energy_unit = energyUnit;
            u.water_goal_ml = waterGoalMl;
            u.reminder_settings = reminderSettings;
            changes++;
          }
        return { changes };
      }
      if (/^UPDATE users SET daily_calorie_goal/i.test(q)) {
        const [goal, id] = params;
        for (const u of store.users)
          if (u.id === id) {
            u.daily_calorie_goal = goal;
            changes++;
          }
        return { changes };
      }

      // --- UPDATE log_entries ---
      if (/^UPDATE log_entries SET unit/i.test(q)) {
        const [unit, amount, category, entryId, userId] = params;
        for (const e of store.log_entries)
          if (e.entry_id === entryId && e.user_id === userId) {
            e.unit = unit;
            e.amount = amount;
            e.category = category;
            changes++;
          }
        return { changes };
      }

      // --- DELETEs ---
      if (/^DELETE FROM foods/i.test(q)) {
        const [id, userId] = params;
        const before = store.foods.length;
        store.foods = store.foods.filter(
          (f) => !(f.id === id && f.is_custom === 1 && f.user_id === userId)
        );
        return { changes: before - store.foods.length };
      }
      if (/^DELETE FROM log_entries WHERE entry_id/i.test(q)) {
        const [entryId, userId] = params;
        const before = store.log_entries.length;
        store.log_entries = store.log_entries.filter(
          (e) => !(e.entry_id === entryId && e.user_id === userId)
        );
        return { changes: before - store.log_entries.length };
      }
      if (/^DELETE FROM log_entries WHERE log_date/i.test(q)) {
        const [date, userId] = params;
        const before = store.log_entries.length;
        store.log_entries = store.log_entries.filter(
          (e) => !(e.log_date === date && e.user_id === userId)
        );
        return { changes: before - store.log_entries.length };
      }
      if (/^DELETE FROM meal_plan_entries WHERE plan_id/i.test(q)) {
        const [planId, userId] = params;
        const before = store.meal_plan_entries.length;
        store.meal_plan_entries = store.meal_plan_entries.filter(
          (e) => !(e.plan_id === planId && e.user_id === userId)
        );
        return { changes: before - store.meal_plan_entries.length };
      }
      if (/^DELETE FROM meal_plan_entries WHERE plan_date/i.test(q)) {
        const [from, to, userId] = params;
        const before = store.meal_plan_entries.length;
        store.meal_plan_entries = store.meal_plan_entries.filter(
          (e) =>
            !(
              e.user_id === userId &&
              String(e.plan_date) >= String(from) &&
              String(e.plan_date) <= String(to)
            )
        );
        return { changes: before - store.meal_plan_entries.length };
      }
      if (/^DELETE FROM water_log WHERE log_date/i.test(q)) {
        const [date, userId] = params;
        const before = store.water_log.length;
        store.water_log = store.water_log.filter(
          (w) => !(w.log_date === date && w.user_id === userId)
        );
        return { changes: before - store.water_log.length };
      }
      if (/^DELETE FROM recipe_items WHERE recipe_id/i.test(q)) {
        const [recipeId] = params;
        const before = store.recipe_items.length;
        store.recipe_items = store.recipe_items.filter(
          (i) => i.recipe_id !== recipeId
        );
        return { changes: before - store.recipe_items.length };
      }
      if (/^DELETE FROM recipes WHERE id/i.test(q)) {
        const [id, userId] = params;
        const before = store.recipes.length;
        store.recipes = store.recipes.filter(
          (r) => !(r.id === id && r.user_id === userId)
        );
        return { changes: before - store.recipes.length };
      }

      return { changes };
    },

    getFirstSync<T = Row>(sql: string, params: unknown[] = []): T | null {
      const rows = runSelect(sql, params);
      return (rows[0] as T) ?? null;
    },

    getAllSync<T = Row>(sql: string, params: unknown[] = []): T[] {
      return runSelect(sql, params) as T[];
    },
  };
}

function runSelect(sql: string, params: unknown[]): Row[] {
  const q = norm(sql);

  // Foods seed-count probe.
  if (/^SELECT COUNT\(\*\) AS count FROM foods/i.test(q)) {
    return [{ count: store.foods.length }];
  }

  // Users by email / id.
  if (/^SELECT \* FROM users WHERE email = \?/i.test(q)) {
    return store.users.filter((u) => u.email === params[0]);
  }
  if (/^SELECT \* FROM users WHERE id = \?/i.test(q)) {
    return store.users.filter((u) => u.id === params[0]);
  }
  if (/^SELECT daily_calorie_goal FROM users WHERE id = \?/i.test(q)) {
    return store.users
      .filter((u) => u.id === params[0])
      .map((u) => ({ daily_calorie_goal: u.daily_calorie_goal }));
  }

  // Foods list: global seeds + this user's custom foods.
  if (/^SELECT \* FROM foods WHERE is_custom = 0 OR user_id = \?/i.test(q)) {
    const userId = params[0];
    const rows = store.foods.filter(
      (f) => f.is_custom === 0 || f.user_id === userId
    );
    // ORDER BY is_custom DESC, name ASC
    return [...rows].sort((a, b) => {
      if (a.is_custom !== b.is_custom) return Number(b.is_custom) - Number(a.is_custom);
      return String(a.name).localeCompare(String(b.name));
    });
  }

  // Log entries for a day.
  if (/^SELECT \* FROM log_entries WHERE log_date = \? AND user_id = \?/i.test(q)) {
    const [date, userId] = params;
    return store.log_entries
      .filter((e) => e.log_date === date && e.user_id === userId)
      .sort((a, b) => String(a.added_at).localeCompare(String(b.added_at)));
  }

  // Single log entry by id (updateEntry lookup).
  if (/^SELECT \* FROM log_entries WHERE entry_id = \? AND user_id = \?/i.test(q)) {
    const [entryId, userId] = params;
    return store.log_entries.filter(
      (e) => e.entry_id === entryId && e.user_id === userId
    );
  }

  // Summary: SUM(scaled calories [+ macros]) GROUP BY log_date. Serves both
  // getSummary (calories only) and getMacroSummary (calories + protein/carbs/fat).
  if (/SUM\(calories/i.test(q) && /FROM log_entries/i.test(q)) {
    const wantsMacros = /SUM\(protein/i.test(q);
    const [from, to, userId] = params;
    const matched = store.log_entries.filter(
      (e) =>
        e.user_id === userId &&
        String(e.log_date) >= String(from) &&
        String(e.log_date) <= String(to)
    );
    interface Acc {
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber: number;
      sugar: number;
      sodium: number;
    }
    const byDate = new Map<string, Acc>();
    for (const e of matched) {
      const factor =
        e.unit === "gram"
          ? Number(e.amount) / Number(e.base_grams)
          : Number(e.amount);
      const key = String(e.log_date);
      const acc =
        byDate.get(key) ??
        { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 };
      acc.calories += Number(e.calories) * factor;
      acc.protein += Number(e.protein) * factor;
      acc.carbs += Number(e.carbs) * factor;
      acc.fat += Number(e.fat) * factor;
      acc.fiber += Number(e.fiber ?? 0) * factor;
      acc.sugar += Number(e.sugar ?? 0) * factor;
      acc.sodium += Number(e.sodium ?? 0) * factor;
      byDate.set(key, acc);
    }
    return [...byDate.entries()].map(([log_date, acc]) =>
      wantsMacros
        ? {
            log_date,
            calories: acc.calories,
            protein: acc.protein,
            carbs: acc.carbs,
            fat: acc.fat,
          }
        : { log_date, calories: acc.calories }
    );
  }

  // Meal plan entries in a date range.
  if (/^SELECT \* FROM meal_plan_entries WHERE plan_date/i.test(q)) {
    const [from, to, userId] = params;
    return store.meal_plan_entries
      .filter(
        (e) =>
          e.user_id === userId &&
          String(e.plan_date) >= String(from) &&
          String(e.plan_date) <= String(to)
      )
      .sort((a, b) => String(a.plan_date).localeCompare(String(b.plan_date)));
  }

  // Water: SUM(ml) for a day.
  if (/^SELECT SUM\(ml\) AS total FROM water_log/i.test(q)) {
    const [date, userId] = params;
    const total = store.water_log
      .filter((w) => w.log_date === date && w.user_id === userId)
      .reduce((sum, w) => sum + Number(w.ml), 0);
    return [{ total: total || null }];
  }

  // Recipes for a user.
  if (/^SELECT id, name, created_at FROM recipes WHERE user_id/i.test(q)) {
    const [userId] = params;
    return store.recipes
      .filter((r) => r.user_id === userId)
      .map((r) => ({ id: r.id, name: r.name, created_at: r.created_at }))
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  }

  // Recipe items joined to the user's recipes.
  if (/FROM recipe_items ri/i.test(q) && /JOIN recipes r/i.test(q)) {
    const [userId] = params;
    const ownedIds = new Set(
      store.recipes.filter((r) => r.user_id === userId).map((r) => r.id)
    );
    return store.recipe_items.filter((i) => ownedIds.has(i.recipe_id));
  }

  // Recipe ownership probe (deleteRecipe).
  if (/^SELECT id FROM recipes WHERE id = \? AND user_id = \?/i.test(q)) {
    const [id, userId] = params;
    return store.recipes
      .filter((r) => r.id === id && r.user_id === userId)
      .map((r) => ({ id: r.id }));
  }

  return [];
}

let _db: ReturnType<typeof fakeDb> | null = null;

/** Mirrors the real getDb(): lazily create + cache the (fake) handle. */
export function getDb(): ReturnType<typeof fakeDb> {
  if (_db) return _db;
  __resetDb();
  _db = fakeDb();
  return _db;
}
