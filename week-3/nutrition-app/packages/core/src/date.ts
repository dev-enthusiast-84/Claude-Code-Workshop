/** Format a Date as a local YYYY-MM-DD string (not UTC). */
export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Today's date key (local). */
export function today(): string {
  return toDateKey(new Date());
}

/**
 * The last 7 day-keys, oldest first, ending today.
 * e.g. ["2026-06-14", ..., "2026-06-20"].
 */
export function last7Days(from: Date = new Date()): string[] {
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(from);
    d.setDate(from.getDate() - i);
    days.push(toDateKey(d));
  }
  return days;
}

/**
 * The last `n` day-keys, oldest first, ending today (or `from`).
 * e.g. `lastNDays(30)` → 30 keys for the food-history trend charts.
 */
export function lastNDays(n: number, from: Date = new Date()): string[] {
  const count = Math.max(0, Math.floor(n));
  const days: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(from);
    d.setDate(from.getDate() - i);
    days.push(toDateKey(d));
  }
  return days;
}

/** Short month + day label for long-range axes, e.g. "Jun 14". */
export function monthDayLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/**
 * The next 7 day-keys, starting today, oldest first.
 * e.g. ["2026-06-20", ..., "2026-06-26"]. Used by the meal-prep planner.
 */
export function upcomingWeek(from: Date = new Date()): string[] {
  const days: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(from);
    d.setDate(from.getDate() + i);
    days.push(toDateKey(d));
  }
  return days;
}

/** Short weekday + day-of-month label for the history strip, e.g. "Sat 14". */
export function shortLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const weekday = date.toLocaleDateString(undefined, { weekday: "short" });
  return `${weekday} ${d}`;
}

/** True if the given key is today. */
export function isToday(dateKey: string): boolean {
  return dateKey === today();
}
