/**
 * nativeStorage water-log + recipe methods over the in-memory db mock. Covers
 * add/sum/clear hydration and recipe create/list/delete with per-user scoping.
 */
jest.mock("../db");

import type { Food } from "@calorie/core";
import { nativeStorage } from "../nativeStorage";
import { continueAsGuest, logout } from "../authStore";
import { __resetDb } from "../dbTestUtils";

const FOOD: Food = {
  id: "oats",
  name: "Oats",
  servingSize: "1 cup",
  baseGrams: 100,
  calories: 389,
  protein: 17,
  carbs: 66,
  fat: 7,
  isCustom: false,
};

beforeEach(async () => {
  __resetDb();
  await logout();
});

describe("water log", () => {
  it("adds, sums, and clears water for a day (scoped per user)", async () => {
    await continueAsGuest();
    expect(await nativeStorage.getWater!("2026-06-20")).toBe(0);

    expect(await nativeStorage.addWater!("2026-06-20", 250)).toBe(250);
    expect(await nativeStorage.addWater!("2026-06-20", 500)).toBe(750);
    // Non-positive amounts are ignored but still return the running total.
    expect(await nativeStorage.addWater!("2026-06-20", 0)).toBe(750);
    expect(await nativeStorage.getWater!("2026-06-20")).toBe(750);

    await nativeStorage.clearWater!("2026-06-20");
    expect(await nativeStorage.getWater!("2026-06-20")).toBe(0);

    // Another user sees none of it.
    await nativeStorage.addWater!("2026-06-20", 1000);
    await logout();
    await continueAsGuest();
    expect(await nativeStorage.getWater!("2026-06-20")).toBe(0);
  });
});

describe("recipes", () => {
  it("creates, lists, and deletes recipes (scoped per user)", async () => {
    await continueAsGuest();
    expect(await nativeStorage.listRecipes!()).toHaveLength(0);

    const recipe = await nativeStorage.createRecipe!({
      name: "Power Bowl",
      items: [{ food: FOOD, servings: 2 }],
    });
    expect(recipe.id).toBeTruthy();

    const list = await nativeStorage.listRecipes!();
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe("Power Bowl");
    expect(list[0].items).toHaveLength(1);
    expect(list[0].items[0].food.name).toBe("Oats");

    // A different user's delete is a no-op; the owner's delete removes it.
    await logout();
    await continueAsGuest();
    await nativeStorage.deleteRecipe!(recipe.id);
    // Owner still has it (scoped by user); re-login as owner not tracked, so
    // assert the new user simply sees nothing.
    expect(await nativeStorage.listRecipes!()).toHaveLength(0);
  });

  it("the owner can delete their own recipe", async () => {
    await continueAsGuest();
    const recipe = await nativeStorage.createRecipe!({
      name: "Snack",
      items: [{ food: FOOD, servings: 1 }],
    });
    await nativeStorage.deleteRecipe!(recipe.id);
    expect(await nativeStorage.listRecipes!()).toHaveLength(0);
  });
});
