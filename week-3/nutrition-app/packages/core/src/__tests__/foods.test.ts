import { describe, it, expect } from "vitest";
import { SEED_FOODS } from "../foods";

describe("SEED_FOODS", () => {
  it("contains 24 foods", () => {
    expect(SEED_FOODS).toHaveLength(24);
  });

  it("each food has sane, positive shape and isCustom false", () => {
    const ids = new Set<string>();
    for (const f of SEED_FOODS) {
      expect(typeof f.id).toBe("string");
      expect(f.id.length).toBeGreaterThan(0);
      ids.add(f.id);
      expect(f.name.trim().length).toBeGreaterThan(0);
      expect(f.servingSize.trim().length).toBeGreaterThan(0);
      expect(f.calories).toBeGreaterThan(0);
      expect(f.baseGrams).toBeGreaterThan(0);
      expect(f.protein).toBeGreaterThanOrEqual(0);
      expect(f.carbs).toBeGreaterThanOrEqual(0);
      expect(f.fat).toBeGreaterThanOrEqual(0);
      expect(f.isCustom).toBe(false);
    }
    expect(ids.size).toBe(SEED_FOODS.length); // unique ids
  });
});
