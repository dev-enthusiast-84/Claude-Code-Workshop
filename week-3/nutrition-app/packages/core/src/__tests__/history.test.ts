import { describe, it, expect } from "vitest";
import {
  HISTORY_METRICS,
  buildHistorySeries,
  historyStats,
  metricValue,
} from "../history";
import { lastNDays, monthDayLabel } from "../date";
import type { DayMacroTotal } from "../types";

const row = (
  date: string,
  calories: number,
  protein = 0,
  carbs = 0,
  fat = 0
): DayMacroTotal => ({ date, calories, protein, carbs, fat });

describe("lastNDays", () => {
  it("returns n ordered day-keys ending at `from`", () => {
    const days = lastNDays(30, new Date(2026, 5, 20));
    expect(days).toHaveLength(30);
    expect(days[29]).toBe("2026-06-20");
    expect(days[0]).toBe("2026-05-22");
  });
  it("handles n=0 and non-integers", () => {
    expect(lastNDays(0)).toEqual([]);
    expect(lastNDays(3.9, new Date(2026, 5, 20))).toHaveLength(3);
  });
});

describe("monthDayLabel", () => {
  it("formats a date key as month + day", () => {
    expect(monthDayLabel("2026-06-14")).toMatch(/Jun/);
    expect(monthDayLabel("2026-06-14")).toMatch(/14/);
  });
});

describe("buildHistorySeries", () => {
  it("zero-fills missing days and merges sparse rows in order", () => {
    const days = ["2026-06-18", "2026-06-19", "2026-06-20"];
    const series = buildHistorySeries(days, [row("2026-06-19", 500, 30, 40, 10)]);
    expect(series.map((d) => d.date)).toEqual(days);
    expect(series[0]).toEqual(row("2026-06-18", 0));
    expect(series[1].calories).toBe(500);
    expect(series[2].protein).toBe(0);
  });
});

describe("metricValue", () => {
  it("reads the chosen metric", () => {
    const d = row("2026-06-20", 600, 40, 50, 20);
    expect(metricValue(d, "calories")).toBe(600);
    expect(metricValue(d, "protein")).toBe(40);
    expect(metricValue(d, "fat")).toBe(20);
  });
});

describe("historyStats", () => {
  const series = [
    row("2026-06-18", 0), // no log → excluded from average/daysLogged
    row("2026-06-19", 400, 20, 40, 10),
    row("2026-06-20", 800, 60, 80, 30),
  ];

  it("averages only days with logged food", () => {
    const s = historyStats(series, "calories");
    expect(s.daysLogged).toBe(2);
    expect(s.average).toBe(600); // (400 + 800) / 2
    expect(s.max).toBe(800);
    expect(s.total).toBe(1200);
  });

  it("works per metric", () => {
    expect(historyStats(series, "protein").average).toBe(40);
    expect(historyStats(series, "fat").max).toBe(30);
  });

  it("is all-zero for an empty/unlogged series", () => {
    const s = historyStats([row("2026-06-20", 0)], "calories");
    expect(s).toEqual({ average: 0, max: 0, total: 0, daysLogged: 0 });
  });
});

describe("HISTORY_METRICS", () => {
  it("lists the four metrics in order", () => {
    expect(HISTORY_METRICS.map((m) => m.key)).toEqual([
      "calories",
      "protein",
      "carbs",
      "fat",
    ]);
  });
});
