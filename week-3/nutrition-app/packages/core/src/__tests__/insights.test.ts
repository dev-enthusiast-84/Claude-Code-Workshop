import { describe, it, expect } from "vitest";
import { loggingStreaks, weeklyInsights } from "../insights";
import type { DayMacroTotal } from "../types";

const day = (
  date: string,
  calories: number,
  protein = 0,
  carbs = 0,
  fat = 0
): DayMacroTotal => ({ date, calories, protein, carbs, fat });

/** Build a series of `vals` calories, dated sequentially from 2026-06-01. */
function series(vals: number[]): DayMacroTotal[] {
  return vals.map((c, i) => day(`2026-06-${String(i + 1).padStart(2, "0")}`, c));
}

describe("loggingStreaks", () => {
  it("counts a trailing run ending today", () => {
    expect(loggingStreaks(series([0, 500, 600, 700])).current).toBe(3);
  });

  it("tolerates an unlogged today (counts the run ending yesterday)", () => {
    expect(loggingStreaks(series([500, 600, 700, 0])).current).toBe(3);
  });

  it("resets the current streak on an earlier gap", () => {
    expect(loggingStreaks(series([500, 0, 700, 800])).current).toBe(2);
  });

  it("tracks the longest run anywhere", () => {
    const s = series([400, 400, 400, 0, 500, 0]);
    expect(loggingStreaks(s).longest).toBe(3);
  });

  it("is zero for an all-unlogged series", () => {
    expect(loggingStreaks(series([0, 0, 0]))).toEqual({ current: 0, longest: 0 });
  });
});

describe("weeklyInsights", () => {
  it("computes per-metric this-week vs last-week averages + delta", () => {
    // 14 days: first 7 = 1000 kcal, last 7 = 1200 kcal.
    const vals = [...Array(7).fill(1000), ...Array(7).fill(1200)];
    const out = weeklyInsights(series(vals));
    const cal = out.find((o) => o.metric === "calories")!;
    expect(cal.lastWeekAvg).toBe(1000);
    expect(cal.thisWeekAvg).toBe(1200);
    expect(cal.deltaPct).toBe(20);
  });

  it("returns a null delta when last week had no logged data", () => {
    const vals = [...Array(7).fill(0), ...Array(7).fill(900)];
    const cal = weeklyInsights(series(vals)).find((o) => o.metric === "calories")!;
    expect(cal.lastWeekAvg).toBe(0);
    expect(cal.deltaPct).toBeNull();
    expect(cal.thisWeekAvg).toBe(900);
  });

  it("covers all four metrics", () => {
    const out = weeklyInsights(series(Array(14).fill(800)));
    expect(out.map((o) => o.metric)).toEqual([
      "calories",
      "protein",
      "carbs",
      "fat",
    ]);
  });
});
