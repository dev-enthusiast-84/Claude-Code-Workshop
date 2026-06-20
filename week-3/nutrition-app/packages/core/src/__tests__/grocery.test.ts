import { describe, it, expect } from "vitest";
import { buildGroceryList } from "../grocery";
import { makePlanEntry, makeFood } from "./helpers";

describe("buildGroceryList", () => {
  it("returns empty list for empty input", () => {
    expect(buildGroceryList([])).toEqual([]);
  });

  it("aggregates by name case-insensitively and trims", () => {
    const list = buildGroceryList([
      makePlanEntry({
        planId: "1",
        unit: "serving",
        amount: 1,
        food: makeFood({ id: "a", name: "Rice" }),
      }),
      makePlanEntry({
        planId: "2",
        unit: "serving",
        amount: 2,
        food: makeFood({ id: "b", name: "  rice  " }),
      }),
    ]);
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe("Rice"); // first-seen trimmed name
    expect(list[0].entryCount).toBe(2);
    expect(list[0].totalServings).toBe(3);
  });

  it("combines serving + gram entries via baseGrams", () => {
    const food = makeFood({
      name: "Oats",
      baseGrams: 100,
      calories: 200,
      protein: 10,
      carbs: 20,
      fat: 5,
    });
    const list = buildGroceryList([
      makePlanEntry({ planId: "1", unit: "serving", amount: 2, food }),
      makePlanEntry({ planId: "2", unit: "gram", amount: 50, food }),
    ]);
    expect(list).toHaveLength(1);
    // 2 servings + 0.5 servings = 2.5
    expect(list[0].totalServings).toBe(2.5);
    // 2*100 + 50 = 250 grams
    expect(list[0].totalGrams).toBe(250);
    // 2*200 + 0.5*200 = 500 calories
    expect(list[0].calories).toBe(500);
  });

  it("rounds totals (servings 2dp, grams + calories whole)", () => {
    const food = makeFood({
      name: "Nut",
      baseGrams: 30,
      calories: 173,
    });
    const list = buildGroceryList([
      makePlanEntry({ planId: "1", unit: "gram", amount: 10, food }),
    ]);
    // factor = 10/30 = 0.3333 -> 0.33
    expect(list[0].totalServings).toBe(0.33);
    // grams = 10 -> 10
    expect(list[0].totalGrams).toBe(10);
    // calories = 0.3333*173 = 57.67 -> 58
    expect(list[0].calories).toBe(58);
  });

  it("sorts by name", () => {
    const list = buildGroceryList([
      makePlanEntry({ planId: "1", food: makeFood({ id: "z", name: "Zucchini" }) }),
      makePlanEntry({ planId: "2", food: makeFood({ id: "a", name: "Apple" }) }),
      makePlanEntry({ planId: "3", food: makeFood({ id: "m", name: "Mango" }) }),
    ]);
    expect(list.map((i) => i.name)).toEqual(["Apple", "Mango", "Zucchini"]);
  });
});
