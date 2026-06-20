import { describe, it, expect } from "vitest";
import {
  entryFactor,
  entryTotals,
  computeTotals,
  roundCalories,
  roundMacro,
} from "../totals";
import { makeFood, makeEntry } from "./helpers";

describe("entryFactor", () => {
  it("returns amount directly for serving unit", () => {
    expect(entryFactor({ baseGrams: 100 }, "serving", 3)).toBe(3);
  });

  it("scales by baseGrams for gram unit", () => {
    expect(entryFactor({ baseGrams: 100 }, "gram", 250)).toBe(2.5);
  });

  it("guards baseGrams=0 in gram unit (returns 0)", () => {
    expect(entryFactor({ baseGrams: 0 }, "gram", 250)).toBe(0);
  });
});

describe("entryTotals", () => {
  it("scales macros by serving amount", () => {
    const entry = makeEntry({ unit: "serving", amount: 2 });
    expect(entryTotals(entry)).toEqual({
      calories: 400, protein: 20, carbs: 40, fat: 10, fiber: 0, sugar: 0, sodium: 0,
    });
  });

  it("scales macros by gram amount", () => {
    const entry = makeEntry({
      unit: "gram",
      amount: 50,
      food: makeFood({ baseGrams: 100, calories: 200, protein: 10, carbs: 20, fat: 5 }),
    });
    expect(entryTotals(entry)).toEqual({
      calories: 100, protein: 5, carbs: 10, fat: 2.5, fiber: 0, sugar: 0, sodium: 0,
    });
  });
});

describe("computeTotals", () => {
  it("returns zeros for empty entries", () => {
    expect(computeTotals([])).toEqual({
      calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0,
    });
  });

  it("sums multiple entries", () => {
    const a = makeEntry({ entryId: "a", unit: "serving", amount: 1 });
    const b = makeEntry({ entryId: "b", unit: "serving", amount: 2 });
    expect(computeTotals([a, b])).toEqual({
      calories: 600, protein: 30, carbs: 60, fat: 15, fiber: 0, sugar: 0, sodium: 0,
    });
  });
});

describe("roundCalories", () => {
  it("rounds to whole numbers", () => {
    expect(roundCalories(199.6)).toBe(200);
    expect(roundCalories(199.4)).toBe(199);
  });
});

describe("roundMacro", () => {
  it("rounds to one decimal", () => {
    expect(roundMacro(10.46)).toBe(10.5);
    expect(roundMacro(10.44)).toBe(10.4);
  });
});
