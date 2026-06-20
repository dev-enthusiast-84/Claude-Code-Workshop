import { describe, it, expect } from "vitest";
import {
  computeBMI, bmiCategory, estimateBMR, recommendedCalorieGoal, BMI_CATEGORY_LABELS,
} from "../bmi";

describe("computeBMI", () => {
  it("computes kg/m^2", () => {
    expect(computeBMI(180, 80)).toBeCloseTo(24.7, 1);
  });
  it("guards invalid inputs", () => {
    expect(computeBMI(0, 80)).toBe(0);
    expect(computeBMI(180, 0)).toBe(0);
    expect(computeBMI(-1, -1)).toBe(0);
  });
});

describe("bmiCategory", () => {
  it("buckets by thresholds", () => {
    expect(bmiCategory(17)).toBe("underweight");
    expect(bmiCategory(18.5)).toBe("normal");
    expect(bmiCategory(24.9)).toBe("normal");
    expect(bmiCategory(25)).toBe("overweight");
    expect(bmiCategory(29.9)).toBe("overweight");
    expect(bmiCategory(30)).toBe("obese");
  });
  it("has labels for all categories", () => {
    expect(BMI_CATEGORY_LABELS.normal).toBe("Healthy");
    expect(Object.keys(BMI_CATEGORY_LABELS)).toHaveLength(4);
  });
});

describe("estimateBMR + recommendedCalorieGoal", () => {
  it("BMR is positive for real metrics", () => {
    expect(estimateBMR(180, 80)).toBeGreaterThan(1000);
  });
  it("invalid metrics → default goal", () => {
    expect(recommendedCalorieGoal(0, 0)).toBe(2000);
  });
  it("adjusts by category (obese deficit < normal maintenance)", () => {
    const obese = recommendedCalorieGoal(160, 110); // high BMI
    const normal = recommendedCalorieGoal(180, 75); // ~normal
    expect(obese).toBeLessThan(normal);
  });
  it("underweight gets a surplus nudge and stays in range", () => {
    const g = recommendedCalorieGoal(180, 50);
    expect(g).toBeGreaterThanOrEqual(500);
    expect(g).toBeLessThanOrEqual(10000);
  });
});
