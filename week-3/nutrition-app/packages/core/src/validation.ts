import type { NewFoodInput } from "./types";

export interface ValidationResult {
  ok: boolean;
  errors: Partial<Record<keyof NewFoodInput, string>>;
}

/**
 * Validate user input for a custom food. Shared by the web form, the mobile
 * form, and the web API route so the rules stay identical everywhere.
 */
export function validateFood(input: Partial<NewFoodInput>): ValidationResult {
  const errors: ValidationResult["errors"] = {};

  if (!input.name || !input.name.trim()) {
    errors.name = "Name is required.";
  }
  if (!input.servingSize || !input.servingSize.trim()) {
    errors.servingSize = "Serving size is required.";
  }

  const numericFields: (keyof NewFoodInput)[] = [
    "baseGrams",
    "calories",
    "protein",
    "carbs",
    "fat",
  ];
  for (const field of numericFields) {
    const value = input[field];
    if (value === undefined || value === null || Number.isNaN(Number(value))) {
      errors[field] = "Must be a number.";
    } else if (Number(value) < 0) {
      errors[field] = "Cannot be negative.";
    } else if (field === "baseGrams" && Number(value) <= 0) {
      errors[field] = "Must be greater than 0.";
    }
  }

  // Optional micronutrients: only validate when supplied; must be non-negative.
  const optionalFields: (keyof NewFoodInput)[] = ["fiber", "sugar", "sodium"];
  for (const field of optionalFields) {
    const value = input[field];
    if (value === undefined || value === null || value === ("" as unknown)) continue;
    if (Number.isNaN(Number(value)) || Number(value) < 0) {
      errors[field] = "Must be a non-negative number.";
    }
  }

  return { ok: Object.keys(errors).length === 0, errors };
}

/** An optional non-negative number, or undefined when blank/invalid. */
function optNonNeg(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

/** Coerce raw (possibly string) form values into a clean NewFoodInput. */
export function normalizeFood(input: Partial<NewFoodInput>): NewFoodInput {
  return {
    name: (input.name ?? "").trim(),
    servingSize: (input.servingSize ?? "").trim(),
    baseGrams: Number(input.baseGrams),
    calories: Number(input.calories),
    protein: Number(input.protein),
    carbs: Number(input.carbs),
    fat: Number(input.fat),
    fiber: optNonNeg(input.fiber),
    sugar: optNonNeg(input.sugar),
    sodium: optNonNeg(input.sodium),
  };
}
