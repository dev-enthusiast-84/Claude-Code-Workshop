import { describe, it, expect } from "vitest";
import {
  kgToLb, lbToKg, cmToIn, inToCm, gToOz, ozToG,
  formatBodyWeight, formatHeight, formatFoodWeight,
  foodAmountUnitLabel, foodAmountToGrams, gramsToFoodAmount,
} from "../units";

describe("units conversions", () => {
  it("round-trips weight and length", () => {
    expect(lbToKg(kgToLb(10))).toBeCloseTo(10, 5);
    expect(inToCm(cmToIn(100))).toBeCloseTo(100, 5);
    expect(ozToG(gToOz(100))).toBeCloseTo(100, 5);
  });
  it("known values", () => {
    expect(kgToLb(1)).toBeCloseTo(2.2046, 3);
    expect(cmToIn(2.54)).toBeCloseTo(1, 5);
    expect(gToOz(28.349523125)).toBeCloseTo(1, 5);
  });
});

describe("formatting per system", () => {
  it("body weight", () => {
    expect(formatBodyWeight(80, "metric")).toBe("80 kg");
    expect(formatBodyWeight(80, "imperial")).toMatch(/lb$/);
  });
  it("height", () => {
    expect(formatHeight(180, "metric")).toBe("180 cm");
    expect(formatHeight(180, "imperial")).toMatch(/′.*″/);
  });
  it("food weight metric (g and kg)", () => {
    expect(formatFoodWeight(150, "metric")).toBe("150 g");
    expect(formatFoodWeight(1500, "metric")).toBe("1.5 kg");
  });
  it("food weight imperial (oz and lb)", () => {
    expect(formatFoodWeight(100, "imperial")).toMatch(/oz$/);
    expect(formatFoodWeight(1000, "imperial")).toMatch(/lb$/);
  });
  it("amount unit label + conversions", () => {
    expect(foodAmountUnitLabel("metric")).toBe("g");
    expect(foodAmountUnitLabel("imperial")).toBe("oz");
    expect(foodAmountToGrams(2, "metric")).toBe(2);
    expect(foodAmountToGrams(1, "imperial")).toBeCloseTo(28.3495, 3);
    expect(gramsToFoodAmount(100, "metric")).toBe(100);
    expect(gramsToFoodAmount(28.349523125, "imperial")).toBeCloseTo(1, 2);
  });
});
