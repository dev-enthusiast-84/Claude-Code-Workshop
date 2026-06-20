import type { UnitSystem } from "./types";

/** Conversion constants. */
export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;
export const G_PER_OZ = 28.349523125;
export const OZ_PER_LB = 16;

export const kgToLb = (kg: number): number => kg / KG_PER_LB;
export const lbToKg = (lb: number): number => lb * KG_PER_LB;
export const cmToIn = (cm: number): number => cm / CM_PER_IN;
export const inToCm = (inch: number): number => inch * CM_PER_IN;
export const gToOz = (g: number): number => g / G_PER_OZ;
export const ozToG = (oz: number): number => oz * G_PER_OZ;

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Body weight for display, in the user's system. metric → kg, imperial → lb. */
export function formatBodyWeight(kg: number, system: UnitSystem): string {
  return system === "imperial" ? `${round1(kgToLb(kg))} lb` : `${round1(kg)} kg`;
}

/** Height for display. metric → cm, imperial → ft′in″. */
export function formatHeight(cm: number, system: UnitSystem): string {
  if (system === "imperial") {
    const totalIn = cmToIn(cm);
    const ft = Math.floor(totalIn / 12);
    const inch = Math.round(totalIn - ft * 12);
    return `${ft}′${inch}″`;
  }
  return `${Math.round(cm)} cm`;
}

/**
 * Food weight for display. metric → g (or kg ≥1000); imperial → oz (or lb ≥16oz).
 * The "g vs lb" swap: metric shows grams, imperial shows oz/lb.
 */
export function formatFoodWeight(grams: number, system: UnitSystem): string {
  if (system === "imperial") {
    const oz = gToOz(grams);
    if (oz >= OZ_PER_LB) return `${round1(oz / OZ_PER_LB)} lb`;
    return `${round1(oz)} oz`;
  }
  if (grams >= 1000) return `${round1(grams / 1000)} kg`;
  return `${Math.round(grams)} g`;
}

/** The label used for the "gram-mode" amount field, per system. */
export function foodAmountUnitLabel(system: UnitSystem): string {
  return system === "imperial" ? "oz" : "g";
}

/** Convert a gram-mode amount the user typed (in their unit) to grams for storage. */
export function foodAmountToGrams(amount: number, system: UnitSystem): number {
  return system === "imperial" ? ozToG(amount) : amount;
}

/** Convert stored grams to the user's gram-mode display amount. */
export function gramsToFoodAmount(grams: number, system: UnitSystem): number {
  return system === "imperial" ? round1(gToOz(grams)) : grams;
}
