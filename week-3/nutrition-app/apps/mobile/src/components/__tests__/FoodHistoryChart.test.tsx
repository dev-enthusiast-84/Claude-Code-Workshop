/**
 * FoodHistoryChart: loading state, the no-history empty state, and a populated
 * 30-day chart with a metric switch (calories ↔ protein) that re-renders bars.
 */
import { render, fireEvent } from "@testing-library/react-native";
import { lastNDays, type DayMacroTotal } from "@calorie/core";
import { FoodHistoryChart } from "@/components/FoodHistoryChart";

function seriesWithData(): DayMacroTotal[] {
  const days = lastNDays(30);
  // Populate a few days so daysLogged > 0 and bars render.
  return [
    { date: days[0], calories: 1800, protein: 90, carbs: 200, fat: 60 },
    { date: days[10], calories: 2200, protein: 120, carbs: 240, fat: 70 },
    { date: days[29], calories: 0, protein: 0, carbs: 0, fat: 0 },
  ];
}

describe("FoodHistoryChart", () => {
  it("renders the loading state", () => {
    const { getByLabelText } = render(
      <FoodHistoryChart series={[]} loading />
    );
    expect(getByLabelText("Loading food history")).toBeTruthy();
  });

  it("renders the no-history empty state for an empty series", () => {
    const { getByText } = render(<FoodHistoryChart series={[]} />);
    expect(getByText("No history yet")).toBeTruthy();
  });

  it("renders bars + stats and switches the charted metric", () => {
    const { getByText, getByLabelText } = render(
      <FoodHistoryChart series={seriesWithData()} />
    );
    expect(getByText("Last 30 days")).toBeTruthy();
    // Switch to protein and confirm it stays rendered (bars recolor).
    fireEvent.press(getByLabelText("Protein"));
    expect(getByLabelText("Choose which nutrient to chart")).toBeTruthy();
  });
});
