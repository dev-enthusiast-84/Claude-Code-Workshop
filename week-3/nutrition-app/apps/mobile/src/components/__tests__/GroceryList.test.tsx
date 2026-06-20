/**
 * GroceryList: empty state with no entries; consolidated items + total and a
 * "Clear week" action when entries exist.
 */
import { render, fireEvent } from "@testing-library/react-native";
import type { Food, MealPlanEntry } from "@calorie/core";
import { GroceryList } from "@/components/GroceryList";

const food: Food = {
  id: "f1",
  name: "Rice",
  servingSize: "100 g",
  baseGrams: 100,
  calories: 130,
  protein: 2.7,
  carbs: 28,
  fat: 0.3,
  isCustom: false,
};

const entry: MealPlanEntry = {
  planId: "p1",
  planDate: "2026-06-21",
  food,
  unit: "serving",
  amount: 2,
};

describe("GroceryList", () => {
  it("shows the empty state with no entries", () => {
    const { getByText, queryByText } = render(
      <GroceryList entries={[]} onClearWeek={jest.fn()} />
    );
    expect(getByText("No groceries yet")).toBeTruthy();
    expect(queryByText("Clear week")).toBeNull();
  });

  it("lists items, a total, and fires clear week", () => {
    const onClearWeek = jest.fn();
    const { getByText, getByLabelText } = render(
      <GroceryList entries={[entry]} onClearWeek={onClearWeek} />
    );
    expect(getByText("Rice")).toBeTruthy();
    expect(getByText(/kcal total/)).toBeTruthy();
    fireEvent.press(getByLabelText("Clear the week's plan and grocery list"));
    expect(onClearWeek).toHaveBeenCalled();
  });
});
