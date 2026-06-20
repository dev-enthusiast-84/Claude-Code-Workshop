import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import MacroBar from "@/components/MacroBar";

afterEach(cleanup);

describe("MacroBar", () => {
  it("renders gram values and percentages proportional to macros", () => {
    // protein 25, carbs 50, fat 25 => 25% / 50% / 25%
    render(<MacroBar totals={{ calories: 0, protein: 25, carbs: 50, fat: 25 }} />);
    expect(screen.getByText("Protein")).toBeInTheDocument();
    expect(screen.getByText("Carbs")).toBeInTheDocument();
    expect(screen.getByText("Fat")).toBeInTheDocument();

    // Percent labels.
    expect(screen.getAllByText("25%")).toHaveLength(2);
    expect(screen.getByText("50%")).toBeInTheDocument();
  });

  it("renders the segment widths as percentages of total weight", () => {
    const { container } = render(
      <MacroBar totals={{ calories: 0, protein: 25, carbs: 50, fat: 25 }} />
    );
    const bar = screen.getByRole("img", { name: "Macro breakdown by weight" });
    const segments = bar.querySelectorAll<HTMLDivElement>(":scope > div");
    expect(segments).toHaveLength(3);
    expect(segments[0].style.width).toBe("25%");
    expect(segments[1].style.width).toBe("50%");
    expect(segments[2].style.width).toBe("25%");
    void container;
  });

  it("renders an empty state when there are no macros", () => {
    render(<MacroBar totals={{ calories: 0, protein: 0, carbs: 0, fat: 0 }} />);
    // All three percent readouts show 0.
    expect(screen.getAllByText("0%")).toHaveLength(3);
  });
});
