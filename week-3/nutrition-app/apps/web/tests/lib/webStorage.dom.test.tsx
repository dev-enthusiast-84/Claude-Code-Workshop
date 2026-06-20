import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  webStorage,
  getHealthProfile,
  getHealthyAlternatives,
} from "@/lib/webStorage";
import type { Food, HealthProfile, NutritionItem } from "@calorie/core";

const food: Food = {
  id: "f1",
  name: "Egg",
  servingSize: "1 (50 g)",
  baseGrams: 50,
  calories: 78,
  protein: 6,
  carbs: 0.6,
  fat: 5,
  isCustom: false,
};

function mockFetch(body: unknown, ok = true, status = 200) {
  const fn = vi.fn().mockResolvedValue({
    ok,
    status,
    json: async () => body,
  });
  global.fetch = fn as unknown as typeof fetch;
  return fn;
}

afterEach(() => vi.restoreAllMocks());

describe("webStorage success paths", () => {
  it("listFoods", async () => {
    const f = mockFetch([food]);
    expect(await webStorage.listFoods()).toEqual([food]);
    expect(f).toHaveBeenCalledWith("/api/foods", { cache: "no-store" });
  });

  it("createFood", async () => {
    const f = mockFetch(food);
    await webStorage.createFood({
      name: "Egg",
      servingSize: "1",
      baseGrams: 50,
      calories: 78,
      protein: 6,
      carbs: 0.6,
      fat: 5,
    });
    expect(f).toHaveBeenCalledWith(
      "/api/foods",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("deleteFood", async () => {
    const f = mockFetch({});
    await webStorage.deleteFood("a b");
    expect(f).toHaveBeenCalledWith(
      "/api/foods/a%20b",
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("getLog", async () => {
    const f = mockFetch([]);
    await webStorage.getLog("2026-06-01");
    expect(f).toHaveBeenCalledWith(
      "/api/log?date=2026-06-01",
      expect.anything()
    );
  });

  it("getSummary", async () => {
    const f = mockFetch([]);
    await webStorage.getSummary("2026-06-01", "2026-06-07");
    expect(f.mock.calls[0][0]).toContain("from=2026-06-01");
  });

  it("getMacroSummary unwraps {summary}", async () => {
    mockFetch({ summary: [{ date: "x", calories: 1 }] });
    expect(await webStorage.getMacroSummary("a", "b")).toEqual([
      { date: "x", calories: 1 },
    ]);
  });

  it("addEntry", async () => {
    mockFetch({ entryId: "e1" });
    const res = await webStorage.addEntry({
      food,
      unit: "serving",
      amount: 1,
      date: "2026-06-01",
      category: "lunch",
    });
    expect(res).toEqual({ entryId: "e1" });
  });

  it("updateEntry", async () => {
    const f = mockFetch({ entryId: "e1" });
    await webStorage.updateEntry("e1", { unit: "gram", amount: 100 });
    expect(f).toHaveBeenCalledWith(
      "/api/log/e1",
      expect.objectContaining({ method: "PATCH" })
    );
  });

  it("removeEntry", async () => {
    const f = mockFetch({});
    await webStorage.removeEntry("e1");
    expect(f).toHaveBeenCalledWith(
      "/api/log/e1",
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("clearDay", async () => {
    const f = mockFetch({});
    await webStorage.clearDay("2026-06-01");
    expect(f.mock.calls[0][1]).toMatchObject({ method: "DELETE" });
  });

  it("meal plan: get / add / remove / clear", async () => {
    mockFetch([]);
    await webStorage.getMealPlan("a", "b");
    mockFetch({ planId: "p1" });
    await webStorage.addMealPlanEntry({
      food,
      unit: "serving",
      amount: 1,
      date: "2026-06-01",
    });
    const rem = mockFetch({});
    await webStorage.removeMealPlanEntry("p1");
    expect(rem).toHaveBeenCalledWith(
      "/api/meal-plan/p1",
      expect.objectContaining({ method: "DELETE" })
    );
    const clr = mockFetch({});
    await webStorage.clearMealPlan("a", "b");
    expect(clr.mock.calls[0][1]).toMatchObject({ method: "DELETE" });
  });

  it("getCalorieGoal / setCalorieGoal unwrap {goal}", async () => {
    mockFetch({ goal: 2200 });
    expect(await webStorage.getCalorieGoal()).toBe(2200);
    mockFetch({ goal: 2500 });
    expect(await webStorage.setCalorieGoal(2500)).toBe(2500);
  });

  it("getProfile / updateProfile unwrap {user}", async () => {
    const user = { id: "u1", email: "a@b.c" };
    mockFetch({ user });
    expect(await webStorage.getProfile!()).toEqual(user);
    mockFetch({ user });
    expect(await webStorage.updateProfile!({ unitSystem: "imperial" })).toEqual(
      user
    );
  });

  it("getHealthProfile", async () => {
    const profile = { daysLogged: 3 } as unknown as HealthProfile;
    mockFetch(profile);
    expect(await getHealthProfile()).toEqual(profile);
  });

  it("getHealthyAlternatives unwraps {suggestions}", async () => {
    mockFetch({ suggestions: [{ food: "a", alternative: "b", reason: "c" }] });
    const out = await getHealthyAlternatives({} as HealthProfile);
    expect(out).toHaveLength(1);
  });

  it("getWater / addWater unwrap {total}", async () => {
    mockFetch({ total: 500 });
    expect(await webStorage.getWater!("2026-06-01")).toBe(500);
    const post = mockFetch({ total: 750 });
    expect(await webStorage.addWater!("2026-06-01", 250)).toBe(750);
    expect(post).toHaveBeenCalledWith(
      "/api/water",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("clearWater issues a DELETE", async () => {
    const f = mockFetch({});
    await webStorage.clearWater!("2026-06-01");
    expect(f).toHaveBeenCalledWith(
      "/api/water?date=2026-06-01",
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("recipes: list / create / delete", async () => {
    mockFetch([{ id: "r1", name: "Bowl", items: [], createdAt: "x" }]);
    expect(await webStorage.listRecipes!()).toHaveLength(1);
    const create = mockFetch({ id: "r1", name: "Bowl", items: [], createdAt: "x" });
    await webStorage.createRecipe!({ name: "Bowl", items: [] });
    expect(create).toHaveBeenCalledWith(
      "/api/recipes",
      expect.objectContaining({ method: "POST" })
    );
    const del = mockFetch({});
    await webStorage.deleteRecipe!("r1");
    expect(del).toHaveBeenCalledWith(
      "/api/recipes/r1",
      expect.objectContaining({ method: "DELETE" })
    );
  });
});

describe("webStorage error handling (json helper)", () => {
  it("throws with the error field from the body", async () => {
    mockFetch({ error: "boom" }, false, 400);
    await expect(webStorage.listFoods()).rejects.toThrow(
      /Request failed \(400\): boom/
    );
  });

  it("throws with the errors object when present", async () => {
    mockFetch({ errors: { name: "required" } }, false, 422);
    await expect(webStorage.listFoods()).rejects.toThrow(/required/);
  });

  it("throws without detail when the body isn't JSON", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error("not json");
      },
    }) as unknown as typeof fetch;
    await expect(webStorage.listFoods()).rejects.toThrow(
      /Request failed \(500\)/
    );
  });
});

describe("addEntry serializes the documented shape", () => {
  it("sends food/unit/amount/date/category", async () => {
    const f = mockFetch({ entryId: "e1" });
    const item: NutritionItem = {
      name: "Egg",
      servingSize: "1",
      baseGrams: 50,
      calories: 78,
      protein: 6,
      carbs: 0.6,
      fat: 5,
    };
    void item;
    await webStorage.addEntry({
      food,
      unit: "gram",
      amount: 50,
      date: "2026-06-01",
      category: "snack",
    });
    const body = JSON.parse(f.mock.calls[0][1].body);
    expect(body).toMatchObject({
      unit: "gram",
      amount: 50,
      date: "2026-06-01",
      category: "snack",
    });
  });
});
