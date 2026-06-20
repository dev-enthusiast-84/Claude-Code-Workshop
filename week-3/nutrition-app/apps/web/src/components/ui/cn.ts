/**
 * Tiny class-name combiner. Filters falsy values and joins with spaces.
 * Keeps the bundle lean (no clsx/tailwind-merge dependency).
 */
export type ClassValue = string | false | null | undefined;

export function cn(...values: ClassValue[]): string {
  return values.filter(Boolean).join(" ");
}
