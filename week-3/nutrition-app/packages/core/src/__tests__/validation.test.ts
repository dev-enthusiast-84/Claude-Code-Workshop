import { describe, it, expect } from "vitest";
import { validateFood, normalizeFood } from "../validation";
import type { NewFoodInput } from "../types";

const valid: NewFoodInput = {
  name: "Apple",
  servingSize: "1 medium",
  baseGrams: 182,
  calories: 95,
  protein: 0.5,
  carbs: 25,
  fat: 0.3,
};

describe("validateFood", () => {
  it("passes a valid input", () => {
    const r = validateFood(valid);
    expect(r.ok).toBe(true);
    expect(r.errors).toEqual({});
  });

  it("requires name (missing and whitespace)", () => {
    expect(validateFood({ ...valid, name: "" }).errors.name).toBe("Name is required.");
    expect(validateFood({ ...valid, name: "   " }).errors.name).toBe("Name is required.");
    const { name, ...noName } = valid;
    expect(validateFood(noName).errors.name).toBe("Name is required.");
  });

  it("requires servingSize (missing and whitespace)", () => {
    expect(validateFood({ ...valid, servingSize: "" }).errors.servingSize).toBe(
      "Serving size is required."
    );
    expect(validateFood({ ...valid, servingSize: "  " }).errors.servingSize).toBe(
      "Serving size is required."
    );
  });

  it("flags non-numeric fields", () => {
    expect(validateFood({ ...valid, calories: "abc" as unknown as number }).errors.calories).toBe(
      "Must be a number."
    );
    const { protein, ...noProtein } = valid;
    expect(validateFood(noProtein).errors.protein).toBe("Must be a number.");
    expect(
      validateFood({ ...valid, fat: null as unknown as number }).errors.fat
    ).toBe("Must be a number.");
  });

  it("flags negative numbers", () => {
    expect(validateFood({ ...valid, calories: -1 }).errors.calories).toBe("Cannot be negative.");
  });

  it("flags baseGrams <= 0 specifically", () => {
    expect(validateFood({ ...valid, baseGrams: 0 }).errors.baseGrams).toBe(
      "Must be greater than 0."
    );
  });

  it("baseGrams negative reports negative error (precedence)", () => {
    expect(validateFood({ ...valid, baseGrams: -5 }).errors.baseGrams).toBe(
      "Cannot be negative."
    );
  });
});

describe("normalizeFood", () => {
  it("trims strings and coerces numbers", () => {
    const out = normalizeFood({
      name: "  Apple  ",
      servingSize: "  1 medium  ",
      baseGrams: "182" as unknown as number,
      calories: "95" as unknown as number,
      protein: "0.5" as unknown as number,
      carbs: "25" as unknown as number,
      fat: "0.3" as unknown as number,
    });
    expect(out).toEqual({
      name: "Apple",
      servingSize: "1 medium",
      baseGrams: 182,
      calories: 95,
      protein: 0.5,
      carbs: 25,
      fat: 0.3,
    });
  });

  it("defaults missing strings to empty and missing numbers to NaN", () => {
    const out = normalizeFood({});
    expect(out.name).toBe("");
    expect(out.servingSize).toBe("");
    expect(Number.isNaN(out.calories)).toBe(true);
  });
});
