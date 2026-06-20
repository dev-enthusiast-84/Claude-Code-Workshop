import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { DayMacroTotal } from "@calorie/core";
import { lastNDays } from "@calorie/core";
import FoodHistoryChart from "@/components/FoodHistoryChart";

afterEach(cleanup);

function series(): DayMacroTotal[] {
  const days = lastNDays(30);
  return days.map((date, i) => ({
    date,
    calories: 1500 + i * 10,
    protein: 80 + i,
    carbs: 150 + i,
    fat: 50 + i,
  }));
}

describe("FoodHistoryChart", () => {
  it("renders the loading skeleton", () => {
    const { container } = render(
      <FoodHistoryChart series={[]} loading />
    );
    expect(container.querySelectorAll(".skeleton").length).toBeGreaterThan(0);
  });

  it("renders an empty state when nothing is logged", () => {
    render(<FoodHistoryChart series={[]} />);
    expect(screen.getByText("No history yet")).toBeInTheDocument();
  });

  it("renders bars, stat tiles, and switches metrics", async () => {
    render(<FoodHistoryChart series={series()} />);
    expect(screen.getByText("Last 30 days")).toBeInTheDocument();
    expect(screen.getByText("Avg / day")).toBeInTheDocument();
    expect(screen.getByText("Days logged")).toBeInTheDocument();
    expect(screen.getByText("Total")).toBeInTheDocument();
    expect(screen.getAllByTestId("history-bar").length).toBe(30);

    // Switch to the protein metric.
    await userEvent.click(screen.getByRole("button", { name: "Protein" }));
    expect(screen.getByText(/Protein trend/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Carbs" }));
    await userEvent.click(screen.getByRole("button", { name: "Fat" }));
    await userEvent.click(screen.getByRole("button", { name: "Calories" }));
  });
});
