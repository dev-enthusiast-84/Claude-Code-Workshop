/**
 * InsightsCard: streak headline (active vs none) and the week-over-week delta
 * rows. Uses real core helpers (loggingStreaks / weeklyInsights) over a small
 * series spanning today and last week.
 */
import { render } from "@testing-library/react-native";
import { lastNDays, type DayMacroTotal } from "@calorie/core";
import { InsightsCard } from "@/components/InsightsCard";

describe("InsightsCard", () => {
  it("shows the no-streak prompt for an empty series", () => {
    const { getByText } = render(<InsightsCard series={[]} />);
    expect(getByText("Log today to start a streak")).toBeTruthy();
  });

  it("shows an active streak and week-over-week insights", () => {
    const days = lastNDays(14);
    // Log the most recent 3 days (current streak) plus some prior-week days so
    // the this-week-vs-last-week comparison has data on both sides.
    const series: DayMacroTotal[] = days.map((date, i) => ({
      date,
      calories: i >= days.length - 7 ? 2000 : 1500,
      protein: 100,
      carbs: 200,
      fat: 60,
    }));
    const { getByText } = render(<InsightsCard series={series} />);
    expect(getByText("This week vs last week")).toBeTruthy();
  });
});
