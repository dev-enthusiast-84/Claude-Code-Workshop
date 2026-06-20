import { describe, it, expect, vi, afterEach } from "vitest";
import {
  toMealCategory,
  defaultCategoryForNow,
  groupByCategory,
  MEAL_CATEGORIES,
} from "../meals";
import { makeEntry } from "./helpers";

afterEach(() => {
  vi.useRealTimers();
});

describe("MEAL_CATEGORIES", () => {
  it("has 4 categories in canonical order", () => {
    expect(MEAL_CATEGORIES.map((c) => c.id)).toEqual([
      "breakfast",
      "lunch",
      "dinner",
      "snack",
    ]);
    for (const c of MEAL_CATEGORIES) {
      expect(c.label).toBeTruthy();
      expect(c.emoji).toBeTruthy();
    }
  });
});

describe("toMealCategory", () => {
  it("accepts valid categories", () => {
    expect(toMealCategory("breakfast")).toBe("breakfast");
    expect(toMealCategory("lunch")).toBe("lunch");
    expect(toMealCategory("dinner")).toBe("dinner");
    expect(toMealCategory("snack")).toBe("snack");
  });

  it("defaults invalid values to snack", () => {
    expect(toMealCategory("brunch")).toBe("snack");
    expect(toMealCategory(undefined)).toBe("snack");
    expect(toMealCategory(42)).toBe("snack");
  });
});

describe("defaultCategoryForNow", () => {
  it("uses explicit date arg", () => {
    expect(defaultCategoryForNow(new Date(2026, 5, 20, 8))).toBe("breakfast");
    expect(defaultCategoryForNow(new Date(2026, 5, 20, 12))).toBe("lunch");
    expect(defaultCategoryForNow(new Date(2026, 5, 20, 18))).toBe("dinner");
    expect(defaultCategoryForNow(new Date(2026, 5, 20, 23))).toBe("snack");
  });

  it("uses current time when no arg (mocked)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 20, 8));
    expect(defaultCategoryForNow()).toBe("breakfast");
    vi.setSystemTime(new Date(2026, 5, 20, 12));
    expect(defaultCategoryForNow()).toBe("lunch");
    vi.setSystemTime(new Date(2026, 5, 20, 18));
    expect(defaultCategoryForNow()).toBe("dinner");
    vi.setSystemTime(new Date(2026, 5, 20, 23));
    expect(defaultCategoryForNow()).toBe("snack");
  });
});

describe("groupByCategory", () => {
  it("returns 4 ordered groups including empties", () => {
    const entries = [
      makeEntry({ entryId: "a", category: "breakfast" }),
      makeEntry({ entryId: "b", category: "dinner" }),
      makeEntry({ entryId: "c", category: "dinner" }),
    ];
    const groups = groupByCategory(entries);
    expect(groups.map((g) => g.category)).toEqual([
      "breakfast",
      "lunch",
      "dinner",
      "snack",
    ]);
    expect(groups[0].entries.map((e) => e.entryId)).toEqual(["a"]);
    expect(groups[1].entries).toEqual([]); // lunch empty
    expect(groups[2].entries.map((e) => e.entryId)).toEqual(["b", "c"]);
    expect(groups[3].entries).toEqual([]); // snack empty
    expect(groups[0].label).toBe("Breakfast");
    expect(groups[0].emoji).toBeTruthy();
  });

  it("handles empty input", () => {
    const groups = groupByCategory([]);
    expect(groups).toHaveLength(4);
    expect(groups.every((g) => g.entries.length === 0)).toBe(true);
  });
});
