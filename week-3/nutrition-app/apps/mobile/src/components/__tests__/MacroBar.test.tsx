/** MacroBar: gram totals, percentages, and the empty-state placeholder. */
import { render } from "@testing-library/react-native";
import { MacroBar } from "@/components/MacroBar";

describe("MacroBar", () => {
  it("renders gram totals and computed percentages", () => {
    const { getByText, getByLabelText } = render(
      <MacroBar totals={{ calories: 0, protein: 25, carbs: 50, fat: 25, fiber: 0, sugar: 0, sodium: 0 }} />
    );
    expect(getByText("100 g total")).toBeTruthy();
    // protein 25/100=25%, carbs 50%, fat 25%
    expect(getByLabelText("Macros: protein 25%, carbs 50%, fat 25%")).toBeTruthy();
    expect(getByText("Protein · 25%")).toBeTruthy();
    expect(getByText("Carbs · 50%")).toBeTruthy();
  });

  it("renders an empty placeholder with 0% when there is no data", () => {
    const { getByText, getByLabelText } = render(
      <MacroBar totals={{ calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 }} />
    );
    expect(getByText("0 g total")).toBeTruthy();
    expect(getByLabelText("Macros: protein 0%, carbs 0%, fat 0%")).toBeTruthy();
  });
});
