/**
 * Tests for the nativeStorage StorageAdapter over the in-memory db mock.
 * Focus: per-user scoping/isolation, log CRUD (incl. category), summary scaling,
 * meal-plan CRUD, and goal get/set.
 *
 * User scoping uses the real authStore session (getCurrentUserId), driven here
 * via continueAsGuest / logout so the adapter sees a signed-in user.
 */
jest.mock("../db");

import type { Food } from "@calorie/core";
import { nativeStorage } from "../nativeStorage";
import { continueAsGuest, logout } from "../authStore";
import { __resetDb, __store } from "../dbTestUtils";

const CHICKEN: Food = {
  id: "chicken-breast",
  name: "Chicken Breast",
  servingSize: "100 g",
  baseGrams: 100,
  calories: 165,
  protein: 31,
  carbs: 0,
  fat: 3.6,
  isCustom: false,
};

beforeEach(async () => {
  __resetDb();
  await logout();
});

async function signInGuest() {
  const u = await continueAsGuest();
  return u.id;
}

describe("auth guard", () => {
  it("throws when no user is signed in", async () => {
    await expect(nativeStorage.listFoods()).rejects.toThrow(/Not signed in/i);
  });
});

describe("foods scoping", () => {
  it("lists global seed foods for a signed-in user", async () => {
    await signInGuest();
    const foods = await nativeStorage.listFoods();
    expect(foods.length).toBeGreaterThanOrEqual(24);
    expect(foods.find((f) => f.id === "chicken-breast")).toBeTruthy();
  });

  it("custom foods are visible only to their owner", async () => {
    await signInGuest();
    const custom = await nativeStorage.createFood({
      name: "My Shake",
      servingSize: "1 scoop",
      baseGrams: 30,
      calories: 120,
      protein: 24,
      carbs: 3,
      fat: 1,
    });
    expect(custom.isCustom).toBe(true);
    expect((await nativeStorage.listFoods()).some((f) => f.id === custom.id)).toBe(true);

    // A different user does not see it.
    await logout();
    await signInGuest();
    expect((await nativeStorage.listFoods()).some((f) => f.id === custom.id)).toBe(false);
  });

  it("custom foods sort before seeds (is_custom DESC)", async () => {
    await signInGuest();
    await nativeStorage.createFood({
      name: "AAA Custom",
      servingSize: "1",
      baseGrams: 10,
      calories: 1,
      protein: 0,
      carbs: 0,
      fat: 0,
    });
    const foods = await nativeStorage.listFoods();
    expect(foods[0].isCustom).toBe(true);
  });

  it("deleteFood removes the owner's custom food but is a no-op for others", async () => {
    await signInGuest();
    const custom = await nativeStorage.createFood({
      name: "Deletable",
      servingSize: "1",
      baseGrams: 10,
      calories: 1,
      protein: 0,
      carbs: 0,
      fat: 0,
    });
    const exists = () => __store().foods.some((f) => f.id === custom.id);
    expect(exists()).toBe(true);

    // A different user's delete is a no-op (scoped by user_id).
    await logout();
    await signInGuest();
    await nativeStorage.deleteFood(custom.id);
    expect(exists()).toBe(true);
  });

  it("the owner can delete their own custom food", async () => {
    const ownerId = await signInGuest();
    const custom = await nativeStorage.createFood({
      name: "OwnerDeletes",
      servingSize: "1",
      baseGrams: 10,
      calories: 1,
      protein: 0,
      carbs: 0,
      fat: 0,
    });
    expect(__store().foods.some((f) => f.id === custom.id)).toBe(true);
    // Still signed in as the owner.
    await nativeStorage.deleteFood(custom.id);
    expect(__store().foods.some((f) => f.id === custom.id)).toBe(false);
    void ownerId;
  });
});

describe("log add/get/update/remove/clear with isolation", () => {
  it("adds an entry with a default category and reads it back", async () => {
    await signInGuest();
    const entry = await nativeStorage.addEntry({
      date: "2026-06-01",
      food: CHICKEN,
      unit: "serving",
      amount: 2,
      category: undefined,
    });
    expect(entry.category).toBe("snack"); // toMealCategory default
    const log = await nativeStorage.getLog("2026-06-01");
    expect(log).toHaveLength(1);
    expect(log[0].entryId).toBe(entry.entryId);
    expect(log[0].food.name).toBe("Chicken Breast");
  });

  it("scopes the log per user", async () => {
    await signInGuest();
    await nativeStorage.addEntry({
      date: "2026-06-01",
      food: CHICKEN,
      unit: "serving",
      amount: 1,
      category: "lunch",
    });
    await logout();
    await signInGuest();
    expect(await nativeStorage.getLog("2026-06-01")).toHaveLength(0);
  });

  it("updates an entry's category, unit, and amount", async () => {
    await signInGuest();
    const entry = await nativeStorage.addEntry({
      date: "2026-06-01",
      food: CHICKEN,
      unit: "serving",
      amount: 1,
      category: "snack",
    });
    const updated = await nativeStorage.updateEntry(entry.entryId, {
      category: "dinner",
      unit: "gram",
      amount: 200,
    });
    expect(updated.category).toBe("dinner");
    expect(updated.unit).toBe("gram");
    expect(updated.amount).toBe(200);

    const reread = (await nativeStorage.getLog("2026-06-01"))[0];
    expect(reread.category).toBe("dinner");
  });

  it("update throws for an unknown entry", async () => {
    await signInGuest();
    await expect(
      nativeStorage.updateEntry("missing", { amount: 5 })
    ).rejects.toThrow(/not found/i);
  });

  it("removes a single entry and clears a day", async () => {
    await signInGuest();
    const e1 = await nativeStorage.addEntry({
      date: "2026-06-02",
      food: CHICKEN,
      unit: "serving",
      amount: 1,
      category: "snack",
    });
    await nativeStorage.addEntry({
      date: "2026-06-02",
      food: CHICKEN,
      unit: "serving",
      amount: 1,
      category: "lunch",
    });
    await nativeStorage.removeEntry(e1.entryId);
    expect(await nativeStorage.getLog("2026-06-02")).toHaveLength(1);

    await nativeStorage.clearDay("2026-06-02");
    expect(await nativeStorage.getLog("2026-06-02")).toHaveLength(0);
  });
});

describe("getSummary scaling", () => {
  it("scales serving and gram entries and groups by day", async () => {
    await signInGuest();
    // 2 servings of chicken = 330 kcal
    await nativeStorage.addEntry({
      date: "2026-06-03",
      food: CHICKEN,
      unit: "serving",
      amount: 2,
      category: "lunch",
    });
    // 50 g of chicken (baseGrams 100) = 0.5 serving = 82.5 kcal
    await nativeStorage.addEntry({
      date: "2026-06-03",
      food: CHICKEN,
      unit: "gram",
      amount: 50,
      category: "dinner",
    });
    const summary = await nativeStorage.getSummary("2026-06-01", "2026-06-30");
    expect(summary).toHaveLength(1);
    expect(summary[0].date).toBe("2026-06-03");
    expect(summary[0].calories).toBeCloseTo(330 + 82.5, 5);
  });
});

describe("getMacroSummary scaling", () => {
  it("scales calories + macros and groups by day", async () => {
    await signInGuest();
    await nativeStorage.addEntry({
      date: "2026-06-05",
      food: CHICKEN,
      unit: "serving",
      amount: 2,
      category: "lunch",
    });
    const rows = await nativeStorage.getMacroSummary!(
      "2026-06-01",
      "2026-06-30"
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].date).toBe("2026-06-05");
    expect(rows[0].calories).toBeCloseTo(330, 5);
    expect(rows[0].protein).toBeCloseTo(62, 5); // 31g * 2 servings
    expect(rows[0].fat).toBeCloseTo(7.2, 5);
  });
});

describe("meal-plan CRUD", () => {
  it("adds, lists in range, removes, and clears", async () => {
    await signInGuest();
    const plan = await nativeStorage.addMealPlanEntry({
      date: "2026-06-10",
      food: CHICKEN,
      unit: "serving",
      amount: 3,
    });
    expect(plan.planId).toBeTruthy();

    let plans = await nativeStorage.getMealPlan("2026-06-08", "2026-06-12");
    expect(plans).toHaveLength(1);
    expect(plans[0].amount).toBe(3);

    // Out of range -> not returned.
    expect(await nativeStorage.getMealPlan("2026-07-01", "2026-07-31")).toHaveLength(0);

    await nativeStorage.removeMealPlanEntry(plan.planId);
    expect(await nativeStorage.getMealPlan("2026-06-08", "2026-06-12")).toHaveLength(0);

    // clearMealPlan over a range.
    await nativeStorage.addMealPlanEntry({
      date: "2026-06-11",
      food: CHICKEN,
      unit: "serving",
      amount: 1,
    });
    await nativeStorage.clearMealPlan("2026-06-01", "2026-06-30");
    expect(await nativeStorage.getMealPlan("2026-06-01", "2026-06-30")).toHaveLength(0);
  });

  it("scopes the meal plan per user", async () => {
    await signInGuest();
    await nativeStorage.addMealPlanEntry({
      date: "2026-06-10",
      food: CHICKEN,
      unit: "serving",
      amount: 1,
    });
    await logout();
    await signInGuest();
    expect(await nativeStorage.getMealPlan("2026-06-01", "2026-06-30")).toHaveLength(0);
  });
});

describe("calorie goal get/set", () => {
  it("defaults to 2000 and persists a clamped goal", async () => {
    await signInGuest();
    expect(await nativeStorage.getCalorieGoal()).toBe(2000);

    expect(await nativeStorage.setCalorieGoal(2500)).toBe(2500);
    expect(await nativeStorage.getCalorieGoal()).toBe(2500);

    // Clamped to the [500, 10000] range.
    expect(await nativeStorage.setCalorieGoal(100)).toBe(500);
    expect(await nativeStorage.setCalorieGoal(99999)).toBe(10000);
  });

  it("goals are isolated per user", async () => {
    await signInGuest();
    await nativeStorage.setCalorieGoal(3000);
    await logout();
    await signInGuest();
    expect(await nativeStorage.getCalorieGoal()).toBe(2000);
  });
});

describe("profile get/update", () => {
  it("getProfile returns the signed-in user's public profile", async () => {
    const id = await signInGuest();
    const profile = await nativeStorage.getProfile!();
    expect(profile.id).toBe(id);
    expect(profile.provider).toBe("guest");
    expect(profile.unitSystem).toBe("metric");
    expect(profile.heightCm).toBeUndefined();
  });

  it("updateProfile persists unit system, body metrics, and a clamped goal", async () => {
    await signInGuest();
    const updated = await nativeStorage.updateProfile!({
      unitSystem: "imperial",
      heightCm: 175,
      weightKg: 72,
      dailyCalorieGoal: 99999,
    });
    expect(updated.unitSystem).toBe("imperial");
    expect(updated.heightCm).toBe(175);
    expect(updated.weightKg).toBe(72);
    expect(updated.dailyCalorieGoal).toBe(10000); // clamped

    // Persisted: a fresh read reflects the change.
    const reread = await nativeStorage.getProfile!();
    expect(reread.unitSystem).toBe("imperial");
    expect(reread.heightCm).toBe(175);
  });

  it("normalizes a bogus unit system to metric", async () => {
    await signInGuest();
    const updated = await nativeStorage.updateProfile!({
      // @ts-expect-error intentionally invalid to exercise normalization
      unitSystem: "nonsense",
    });
    expect(updated.unitSystem).toBe("metric");
  });

  it("partial updates leave untouched fields intact", async () => {
    await signInGuest();
    await nativeStorage.updateProfile!({ heightCm: 180, weightKg: 80 });
    const afterUnitChange = await nativeStorage.updateProfile!({
      unitSystem: "imperial",
    });
    // Height/weight survive a units-only patch.
    expect(afterUnitChange.heightCm).toBe(180);
    expect(afterUnitChange.weightKg).toBe(80);
  });

  it("clears body metrics when a non-positive value is supplied", async () => {
    await signInGuest();
    await nativeStorage.updateProfile!({ heightCm: 170, weightKg: 70 });
    const cleared = await nativeStorage.updateProfile!({ heightCm: 0 });
    expect(cleared.heightCm).toBeUndefined();
    expect(cleared.weightKg).toBe(70);
  });

  it("scopes profiles per user", async () => {
    await signInGuest();
    await nativeStorage.updateProfile!({ unitSystem: "imperial" });
    await logout();
    await signInGuest();
    expect((await nativeStorage.getProfile!()).unitSystem).toBe("metric");
  });
});
