import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { DayMacroTotal } from "@calorie/core";
import { lastNDays } from "@calorie/core";
import InsightsCard from "@/components/InsightsCard";

afterEach(cleanup);

const days = lastNDays(30);

function row(date: string, calories: number): DayMacroTotal {
  return {
    date,
    calories,
    protein: calories / 20,
    carbs: calories / 8,
    fat: calories / 40,
  };
}

describe("InsightsCard", () => {
  it("shows the no-streak prompt when nothing is logged", () => {
    render(<InsightsCard series={[]} />);
    expect(
      screen.getByText("Log today to start a streak")
    ).toBeInTheDocument();
    expect(screen.getByText("This week vs last week")).toBeInTheDocument();
    // No last-week data → every metric is "new".
    expect(screen.getAllByText("new").length).toBeGreaterThan(0);
  });

  it("shows an active streak and week-over-week deltas", () => {
    // Log the last 8 days, with this week higher than last week.
    const series: DayMacroTotal[] = [];
    for (let i = 0; i < 14; i++) {
      const date = days[days.length - 1 - i];
      // Most-recent 7 days are higher than the prior 7 → ▲ deltas.
      series.push(row(date, i < 7 ? 2200 : 1800));
    }
    render(<InsightsCard series={series} />);
    expect(screen.getByText(/day streak/)).toBeInTheDocument();
    expect(screen.getByText(/Longest:/)).toBeInTheDocument();
    // At least one directional delta badge rendered.
    const pcts = screen.getAllByText(/%$/);
    expect(pcts.length).toBeGreaterThan(0);
  });

  it("shows the longest past streak when the current streak is broken", () => {
    // Log a run of older days but nothing in the most recent days → current
    // streak is 0 while the longest is > 0.
    const series: DayMacroTotal[] = [];
    for (let i = 10; i < 16; i++) {
      series.push(row(days[days.length - 1 - i], 2000));
    }
    render(<InsightsCard series={series} />);
    expect(
      screen.getByText("Log today to start a streak")
    ).toBeInTheDocument();
    expect(screen.getByText(/Longest:/)).toBeInTheDocument();
  });

  it("shows downward deltas when this week is lower", () => {
    const series: DayMacroTotal[] = [];
    for (let i = 0; i < 14; i++) {
      const date = days[days.length - 1 - i];
      series.push(row(date, i < 7 ? 1500 : 2500));
    }
    render(<InsightsCard series={series} />);
    expect(screen.getAllByText(/%$/).length).toBeGreaterThan(0);
  });
});
