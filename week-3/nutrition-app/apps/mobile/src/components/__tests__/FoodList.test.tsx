/**
 * FoodList: loading skeleton, empty state, add (with brief "Added ✓"), and the
 * custom-food badge + delete control.
 */
import { render, fireEvent, act } from "@testing-library/react-native";
import type { Food } from "@calorie/core";
import { FoodList } from "@/components/FoodList";

jest.useFakeTimers();

const seed: Food = {
  id: "f1",
  name: "Banana",
  servingSize: "1 medium",
  baseGrams: 118,
  calories: 105,
  protein: 1,
  carbs: 27,
  fat: 0.3,
  isCustom: false,
};
const custom: Food = { ...seed, id: "f2", name: "My Shake", isCustom: true };

describe("FoodList", () => {
  it("shows the loading skeleton", () => {
    const { getByLabelText } = render(
      <FoodList foods={[]} loading onAdd={jest.fn()} onDelete={jest.fn()} />
    );
    expect(getByLabelText("Loading")).toBeTruthy();
  });

  it("shows the empty state", () => {
    const { getByText } = render(
      <FoodList foods={[]} onAdd={jest.fn()} onDelete={jest.fn()} />
    );
    expect(getByText("No foods match your search")).toBeTruthy();
  });

  it("adds a food and shows the brief confirmation", () => {
    const onAdd = jest.fn();
    const { getByLabelText, getByText } = render(
      <FoodList foods={[seed]} onAdd={onAdd} onDelete={jest.fn()} />
    );
    fireEvent.press(getByLabelText("Add Banana to log"));
    expect(onAdd).toHaveBeenCalledWith(seed);
    expect(getByText("Added ✓")).toBeTruthy();
    act(() => jest.advanceTimersByTime(1200));
    expect(getByText("Add")).toBeTruthy();
  });

  it("renders the custom badge and fires delete", () => {
    const onDelete = jest.fn();
    const { getByText, getByLabelText } = render(
      <FoodList foods={[custom]} onAdd={jest.fn()} onDelete={onDelete} />
    );
    expect(getByText("Custom")).toBeTruthy();
    fireEvent.press(getByLabelText("Delete custom food My Shake"));
    expect(onDelete).toHaveBeenCalledWith(custom);
  });
});
