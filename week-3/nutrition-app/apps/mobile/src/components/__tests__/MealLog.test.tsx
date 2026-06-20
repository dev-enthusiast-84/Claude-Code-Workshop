/**
 * MealLog: empty state, category grouping with per-section subtotals, and the
 * remove / clear / category-change interactions.
 */
import { render, fireEvent } from "@testing-library/react-native";
import { MealLog } from "@/components/MealLog";
import type { Food, LogEntry } from "@calorie/core";

const food: Food = {
  id: "chicken-breast",
  name: "Chicken Breast",
  servingSize: "100 g",
  baseGrams: 100,
  calories: 165,
  protein: 31,
  carbs: 0,
  fat: 3.6,
  isCustom: false,
};

function entry(over: Partial<LogEntry>): LogEntry {
  return {
    entryId: "e1",
    logDate: "2026-06-01",
    food,
    unit: "serving",
    amount: 1,
    category: "lunch",
    addedAt: "2026-06-01T12:00:00.000Z",
    ...over,
  };
}

const noop = () => {};

describe("MealLog", () => {
  it("renders the empty state when there are no entries", () => {
    const { getByText } = render(
      <MealLog
        entries={[]}
        dateLabel="Today"
        onUpdate={noop}
        onChangeCategory={noop}
        onRemove={noop}
        onClear={noop}
      />
    );
    expect(getByText("Nothing logged yet")).toBeTruthy();
  });

  it("groups entries by meal category and shows the item count", () => {
    const entries = [
      entry({ entryId: "b1", category: "breakfast" }),
      entry({ entryId: "l1", category: "lunch" }),
      entry({ entryId: "l2", category: "lunch", amount: 2 }),
    ];
    const { getByText, getAllByText } = render(
      <MealLog
        entries={entries}
        dateLabel="Today"
        onUpdate={noop}
        onChangeCategory={noop}
        onRemove={noop}
        onClear={noop}
      />
    );
    expect(getByText("3 items")).toBeTruthy();
    // "Breakfast"/"Lunch" appear both as section headers and as category chips.
    expect(getAllByText("Breakfast").length).toBeGreaterThanOrEqual(1);
    expect(getAllByText("Lunch").length).toBeGreaterThanOrEqual(1);
    // Empty groups show their placeholder copy.
    expect(getByText(/No dinner yet/i)).toBeTruthy();
  });

  it("fires onRemove, onClear, and onChangeCategory", () => {
    const onRemove = jest.fn();
    const onClear = jest.fn();
    const onChangeCategory = jest.fn();
    const { getByLabelText } = render(
      <MealLog
        entries={[entry({ entryId: "e1", category: "lunch" })]}
        dateLabel="Today"
        onUpdate={noop}
        onChangeCategory={onChangeCategory}
        onRemove={onRemove}
        onClear={onClear}
      />
    );
    fireEvent.press(getByLabelText("Remove Chicken Breast from log"));
    expect(onRemove).toHaveBeenCalledWith("e1");

    fireEvent.press(getByLabelText("Clear all entries for this day"));
    expect(onClear).toHaveBeenCalledTimes(1);

    fireEvent.press(getByLabelText("Move to Dinner"));
    expect(onChangeCategory).toHaveBeenCalledWith("e1", "dinner");
  });
});
