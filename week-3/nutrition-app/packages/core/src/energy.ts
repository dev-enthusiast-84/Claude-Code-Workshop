import type { EnergyUnit } from "./types";

/** Kilojoules per kilocalorie (thermochemical). */
export const KJ_PER_KCAL = 4.184;

/** Coerce a stored/unknown value to a valid EnergyUnit (defaults to kcal). */
export function normalizeEnergyUnit(value: unknown): EnergyUnit {
  return value === "kJ" ? "kJ" : "kcal";
}

export const kcalToKj = (kcal: number): number => kcal * KJ_PER_KCAL;
export const kjToKcal = (kj: number): number => kj / KJ_PER_KCAL;

/** Short label for the unit. */
export function energyUnitLabel(unit: EnergyUnit): string {
  return unit === "kJ" ? "kJ" : "kcal";
}

/**
 * Convert a kcal value into the user's preferred unit (rounded to a whole
 * number — kJ values are larger, kcal stay as-is).
 */
export function energyValue(kcal: number, unit: EnergyUnit): number {
  return Math.round(unit === "kJ" ? kcalToKj(kcal) : kcal);
}

/** Format a kcal value in the user's unit, e.g. "1,884 kJ" or "450 kcal". */
export function formatEnergy(kcal: number, unit: EnergyUnit): string {
  return `${energyValue(kcal, unit).toLocaleString()} ${energyUnitLabel(unit)}`;
}
