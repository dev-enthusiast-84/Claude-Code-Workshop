import { beforeAll, afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Food } from "@calorie/core";
import { useTempDb } from "../helpers/db";

const temp = useTempDb();

// Imported after CALORIE_DB_PATH is set so the db singleton points at the temp file.
let q: typeof import("@/lib/queries");
let authDb: typeof import("@/lib/auth-db");

const USER_A = "user-a";
const USER_B = "user-b";

beforeAll(async () => {
  q = await import("@/lib/queries");
  authDb = await import("@/lib/auth-db");
  void authDb;
  // Insert two users with known ids by reaching into the db module.
  const { db } = await import("@/lib/db");
  const now = new Date().toISOString();
  for (const id of [USER_A, USER_B]) {
    db.prepare(
      `INSERT INTO users (id, email, provider, email_verified, daily_calorie_goal, created_at)
       VALUES (?, ?, 'email', 1, 2000, ?)`
    ).run(id, `${id}@example.com`, now);
  }
});

afterAll(() => temp.cleanup());

beforeEach(async () => {
  const { db } = await import("@/lib/db");
  // Reset per-user data between tests (keep seed foods + users).
  db.exec("DELETE FROM log_entries");
  db.exec("DELETE FROM meal_plan_entries");
  db.exec("DELETE FROM foods WHERE is_custom = 1");
  db.exec("DELETE FROM water_log");
  db.exec("DELETE FROM recipe_items");
  db.exec("DELETE FROM recipes");
  db.prepare("UPDATE users SET daily_calorie_goal = 2000 WHERE id IN (?, ?)").run(
    USER_A,
    USER_B
  );
});

const sampleFood: Food = {
  id: "x",
  name: "Test Food",
  servingSize: "100 g",
  baseGrams: 100,
  calories: 200,
  protein: 10,
  carbs: 20,
  fat: 5,
  isCustom: false,
};

describe("foods CRUD + listFoods scoping", () => {
  it("lists the seeded global foods for any user", () => {
    const foods = q.listFoods(USER_A);
    expect(foods.length).toBeGreaterThanOrEqual(24);
    expect(foods.some((f) => f.name === "Chicken Breast")).toBe(true);
    expect(foods.every((f) => f.isCustom === false)).toBe(true);
  });

  it("createFood returns a custom food and scopes it to the owner", () => {
    const created = q.createFood(USER_A, {
      name: "My Smoothie",
      servingSize: "1 cup",
      baseGrams: 250,
      calories: 180,
      protein: 5,
      carbs: 30,
      fat: 2,
    });
    expect(created.isCustom).toBe(true);
    expect(created.id).toBeTruthy();

    // Visible to owner...
    expect(q.listFoods(USER_A).some((f) => f.name === "My Smoothie")).toBe(true);
    // ...but not to another user.
    expect(q.listFoods(USER_B).some((f) => f.name === "My Smoothie")).toBe(false);
  });

  it("custom foods sort before seed foods (is_custom DESC)", () => {
    q.createFood(USER_A, {
      name: "AAA Custom",
      servingSize: "1",
      baseGrams: 10,
      calories: 1,
      protein: 0,
      carbs: 0,
      fat: 0,
    });
    const foods = q.listFoods(USER_A);
    expect(foods[0].isCustom).toBe(true);
  });

  it("deleteFood only removes the owner's custom food", () => {
    const f = q.createFood(USER_A, {
      name: "Deletable",
      servingSize: "1",
      baseGrams: 10,
      calories: 1,
      protein: 0,
      carbs: 0,
      fat: 0,
    });
    // USER_B cannot delete it.
    q.deleteFood(USER_B, f.id);
    expect(q.listFoods(USER_A).some((x) => x.id === f.id)).toBe(true);
    // Owner can.
    q.deleteFood(USER_A, f.id);
    expect(q.listFoods(USER_A).some((x) => x.id === f.id)).toBe(false);
  });

  it("deleteFood never removes a seed food", () => {
    q.deleteFood(USER_A, "chicken-breast");
    expect(q.listFoods(USER_A).some((f) => f.id === "chicken-breast")).toBe(true);
  });
});

describe("log add/get/update/remove/clear + isolation", () => {
  it("adds an entry and reads it back per user/date", () => {
    const entry = q.addEntry(USER_A, {
      food: sampleFood,
      unit: "serving",
      amount: 2,
      date: "2026-06-01",
      category: "lunch",
    });
    expect(entry.entryId).toBeTruthy();
    expect(entry.category).toBe("lunch");
    expect(entry.food.name).toBe("Test Food");

    const log = q.getLog(USER_A, "2026-06-01");
    expect(log).toHaveLength(1);
    // Isolation: another user sees nothing.
    expect(q.getLog(USER_B, "2026-06-01")).toHaveLength(0);
    // Different date: nothing.
    expect(q.getLog(USER_A, "2026-06-02")).toHaveLength(0);
  });

  it("defaults an unknown category to snack", () => {
    const entry = q.addEntry(USER_A, {
      food: sampleFood,
      unit: "serving",
      amount: 1,
      date: "2026-06-01",
      category: "brunch" as unknown as "snack",
    });
    expect(entry.category).toBe("snack");
  });

  it("updates category, unit and amount", () => {
    const entry = q.addEntry(USER_A, {
      food: sampleFood,
      unit: "serving",
      amount: 1,
      date: "2026-06-01",
      category: "snack",
    });
    const updated = q.updateEntry(USER_A, entry.entryId, {
      category: "dinner",
      unit: "gram",
      amount: 150,
    });
    expect(updated.category).toBe("dinner");
    expect(updated.unit).toBe("gram");
    expect(updated.amount).toBe(150);
  });

  it("update with empty patch returns the unchanged entry", () => {
    const entry = q.addEntry(USER_A, {
      food: sampleFood,
      unit: "serving",
      amount: 1,
      date: "2026-06-01",
    });
    const same = q.updateEntry(USER_A, entry.entryId, {});
    expect(same.entryId).toBe(entry.entryId);
    expect(same.amount).toBe(1);
  });

  it("updateEntry throws for a missing/foreign entry", () => {
    const entry = q.addEntry(USER_A, {
      food: sampleFood,
      unit: "serving",
      amount: 1,
      date: "2026-06-01",
    });
    expect(() => q.updateEntry(USER_B, entry.entryId, { amount: 3 })).toThrow();
    expect(() => q.updateEntry(USER_A, "nope", { amount: 3 })).toThrow();
  });

  it("removeEntry deletes only the owner's entry", () => {
    const entry = q.addEntry(USER_A, {
      food: sampleFood,
      unit: "serving",
      amount: 1,
      date: "2026-06-01",
    });
    q.removeEntry(USER_B, entry.entryId); // no-op for foreign user
    expect(q.getLog(USER_A, "2026-06-01")).toHaveLength(1);
    q.removeEntry(USER_A, entry.entryId);
    expect(q.getLog(USER_A, "2026-06-01")).toHaveLength(0);
  });

  it("clearDay removes all of a user's entries for that date only", () => {
    q.addEntry(USER_A, { food: sampleFood, unit: "serving", amount: 1, date: "2026-06-01" });
    q.addEntry(USER_A, { food: sampleFood, unit: "serving", amount: 1, date: "2026-06-01" });
    q.addEntry(USER_A, { food: sampleFood, unit: "serving", amount: 1, date: "2026-06-02" });
    q.clearDay(USER_A, "2026-06-01");
    expect(q.getLog(USER_A, "2026-06-01")).toHaveLength(0);
    expect(q.getLog(USER_A, "2026-06-02")).toHaveLength(1);
  });
});

describe("summary scaling (gram vs serving)", () => {
  it("scales servings by amount and grams relative to base_grams", () => {
    // serving: 2 * 200 = 400
    q.addEntry(USER_A, { food: sampleFood, unit: "serving", amount: 2, date: "2026-06-10" });
    // gram: 200g of a 100g-base 200kcal food => 2x => 400
    q.addEntry(USER_A, { food: sampleFood, unit: "gram", amount: 200, date: "2026-06-10" });
    const summary = q.getSummary(USER_A, "2026-06-01", "2026-06-30");
    const day = summary.find((d) => d.date === "2026-06-10");
    expect(day?.calories).toBeCloseTo(800, 5);
  });

  it("treats a zero-base-grams food as 0 calories in gram mode", () => {
    const zeroBase: Food = { ...sampleFood, baseGrams: 0 };
    q.addEntry(USER_A, { food: zeroBase, unit: "gram", amount: 100, date: "2026-06-11" });
    const summary = q.getSummary(USER_A, "2026-06-11", "2026-06-11");
    expect(summary[0]?.calories ?? 0).toBe(0);
  });

  it("isolates summary per user", () => {
    q.addEntry(USER_A, { food: sampleFood, unit: "serving", amount: 1, date: "2026-06-12" });
    expect(q.getSummary(USER_B, "2026-06-12", "2026-06-12")).toHaveLength(0);
  });
});

describe("meal plan CRUD", () => {
  it("adds, reads, and isolates plan entries", () => {
    const plan = q.addMealPlanEntry(USER_A, {
      food: sampleFood,
      unit: "serving",
      amount: 3,
      date: "2026-06-20",
    });
    expect(plan.planId).toBeTruthy();
    expect(plan.amount).toBe(3);

    const plans = q.getMealPlan(USER_A, "2026-06-01", "2026-06-30");
    expect(plans).toHaveLength(1);
    expect(q.getMealPlan(USER_B, "2026-06-01", "2026-06-30")).toHaveLength(0);
  });

  it("removeMealPlanEntry removes only the owner's entry", () => {
    const plan = q.addMealPlanEntry(USER_A, {
      food: sampleFood,
      unit: "serving",
      amount: 1,
      date: "2026-06-20",
    });
    q.removeMealPlanEntry(USER_B, plan.planId);
    expect(q.getMealPlan(USER_A, "2026-06-01", "2026-06-30")).toHaveLength(1);
    q.removeMealPlanEntry(USER_A, plan.planId);
    expect(q.getMealPlan(USER_A, "2026-06-01", "2026-06-30")).toHaveLength(0);
  });

  it("clearMealPlan clears a date range for a user", () => {
    q.addMealPlanEntry(USER_A, { food: sampleFood, unit: "serving", amount: 1, date: "2026-06-20" });
    q.addMealPlanEntry(USER_A, { food: sampleFood, unit: "serving", amount: 1, date: "2026-06-25" });
    q.clearMealPlan(USER_A, "2026-06-01", "2026-06-30");
    expect(q.getMealPlan(USER_A, "2026-06-01", "2026-06-30")).toHaveLength(0);
  });
});

describe("getEntriesInRange", () => {
  it("returns only the user's entries within the inclusive date range", () => {
    q.addEntry(USER_A, { food: sampleFood, unit: "serving", amount: 1, date: "2026-06-10" });
    q.addEntry(USER_A, { food: sampleFood, unit: "serving", amount: 1, date: "2026-06-12" });
    q.addEntry(USER_A, { food: sampleFood, unit: "serving", amount: 1, date: "2026-06-20" });
    // Out of range and another user.
    q.addEntry(USER_A, { food: sampleFood, unit: "serving", amount: 1, date: "2026-07-01" });
    q.addEntry(USER_B, { food: sampleFood, unit: "serving", amount: 1, date: "2026-06-11" });

    const inRange = q.getEntriesInRange(USER_A, "2026-06-10", "2026-06-12");
    expect(inRange).toHaveLength(2);
    expect(inRange.every((e) => e.logDate >= "2026-06-10" && e.logDate <= "2026-06-12")).toBe(true);
    // Isolation: USER_B's entry is not returned.
    expect(inRange.every((e) => e.food.name === "Test Food")).toBe(true);
  });

  it("includes both range endpoints and orders chronologically", () => {
    q.addEntry(USER_A, { food: sampleFood, unit: "serving", amount: 1, date: "2026-06-20" });
    q.addEntry(USER_A, { food: sampleFood, unit: "serving", amount: 1, date: "2026-06-14" });
    const rows = q.getEntriesInRange(USER_A, "2026-06-14", "2026-06-20");
    expect(rows).toHaveLength(2);
    expect(rows[0].logDate).toBe("2026-06-14");
    expect(rows[1].logDate).toBe("2026-06-20");
  });

  it("returns an empty array when nothing matches", () => {
    expect(q.getEntriesInRange(USER_A, "2030-01-01", "2030-01-07")).toEqual([]);
  });
});

describe("calorie goal get/set with clamping", () => {
  it("returns the default for a fresh user", () => {
    expect(q.getCalorieGoal(USER_A)).toBe(2000);
  });

  it("returns the fallback for an unknown user id", () => {
    expect(q.getCalorieGoal("ghost")).toBe(2000);
  });

  it("clamps low values up to 500", () => {
    expect(q.setCalorieGoal(USER_A, 100)).toBe(500);
    expect(q.getCalorieGoal(USER_A)).toBe(500);
  });

  it("clamps high values down to 10000", () => {
    expect(q.setCalorieGoal(USER_A, 999999)).toBe(10000);
  });

  it("rounds and persists a normal value", () => {
    expect(q.setCalorieGoal(USER_A, 2345.6)).toBe(2346);
    expect(q.getCalorieGoal(USER_A)).toBe(2346);
  });
});

describe("getMacroSummary", () => {
  it("aggregates per-day macro totals across serving and gram units", () => {
    q.addEntry(USER_A, {
      food: sampleFood,
      unit: "serving",
      amount: 2,
      date: "2026-06-10",
    });
    q.addEntry(USER_A, {
      food: sampleFood,
      unit: "gram",
      amount: 50,
      date: "2026-06-11",
    });
    const summary = q.getMacroSummary(USER_A, "2026-06-01", "2026-06-30");
    expect(summary).toHaveLength(2);
    const day10 = summary.find((d) => d.date === "2026-06-10")!;
    expect(day10.calories).toBeGreaterThan(0);
    expect(day10.protein).toBeGreaterThan(0);
  });

  it("returns an empty array for a range with no entries", () => {
    expect(q.getMacroSummary(USER_A, "2030-01-01", "2030-01-02")).toEqual([]);
  });
});

describe("water log", () => {
  it("starts at zero, accumulates, and clears per user/day", () => {
    expect(q.getWater(USER_A, "2026-06-10")).toBe(0);
    expect(q.addWater(USER_A, "2026-06-10", 250)).toBe(250);
    expect(q.addWater(USER_A, "2026-06-10", 500)).toBe(750);
    // A zero/negative amount is ignored (no row inserted).
    expect(q.addWater(USER_A, "2026-06-10", 0)).toBe(750);
    // Isolation by user + date.
    expect(q.getWater(USER_B, "2026-06-10")).toBe(0);
    expect(q.getWater(USER_A, "2026-06-11")).toBe(0);
    q.clearWater(USER_A, "2026-06-10");
    expect(q.getWater(USER_A, "2026-06-10")).toBe(0);
  });
});

describe("recipes", () => {
  const recipeInput = {
    name: "Protein Bowl",
    items: [
      { food: sampleFood, servings: 2 },
      { food: { ...sampleFood, id: "f2", name: "Rice" }, servings: 1 },
    ],
  };

  it("creates, lists, and deletes recipes scoped to the owner", () => {
    expect(q.listRecipes(USER_A)).toEqual([]);
    const recipe = q.createRecipe(USER_A, recipeInput);
    expect(recipe.name).toBe("Protein Bowl");
    expect(recipe.items).toHaveLength(2);

    const listed = q.listRecipes(USER_A);
    expect(listed).toHaveLength(1);
    expect(listed[0].items).toHaveLength(2);
    expect(listed[0].items[0].food.name).toBe("Test Food");

    // Another user sees nothing and cannot delete it.
    expect(q.listRecipes(USER_B)).toHaveLength(0);
    q.deleteRecipe(USER_B, recipe.id);
    expect(q.listRecipes(USER_A)).toHaveLength(1);

    q.deleteRecipe(USER_A, recipe.id);
    expect(q.listRecipes(USER_A)).toHaveLength(0);
  });
});
