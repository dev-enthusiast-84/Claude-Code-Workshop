import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { last7Days, type DayTotal } from "@calorie/core";
import WeeklyChart from "@/components/WeeklyChart";

afterEach(cleanup);

describe("WeeklyChart", () => {
  it("renders 7 bars, one per day of the last week", () => {
    const days = last7Days();
    const summary: DayTotal[] = days.map((date, i) => ({
      date,
      calories: 1500 + i * 200,
    }));
    render(<WeeklyChart summary={summary} goal={2000} />);

    const bars = screen.getAllByTestId("weekly-bar");
    expect(bars).toHaveLength(7);
  });

  it("colors bars against the goal (success vs danger)", () => {
    const days = last7Days();
    // Day 0 well under goal -> success; last day well over -> danger.
    const summary: DayTotal[] = days.map((date, i) => ({
      date,
      calories: i === 0 ? 800 : i === days.length - 1 ? 2800 : 1900,
    }));
    render(<WeeklyChart summary={summary} goal={2000} />);

    const bars = screen.getAllByTestId("weekly-bar");
    expect(bars[0].getAttribute("class")).toContain("fill-success");
    expect(bars[bars.length - 1].getAttribute("class")).toContain("fill-danger");
  });

  it("renders zero-height bars for days with no data without crashing", () => {
    render(<WeeklyChart summary={[]} goal={2000} />);
    const bars = screen.getAllByTestId("weekly-bar");
    expect(bars).toHaveLength(7);
    expect(bars.every((b) => b.getAttribute("data-calories") === "0")).toBe(true);
  });
});
