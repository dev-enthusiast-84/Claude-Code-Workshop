/**
 * AddFoodForm: collapsed CTA opens the form; invalid input surfaces errors and
 * blocks submit; a valid food calls onCreate (normalized) and collapses; cancel
 * closes the form.
 */
import { render, fireEvent } from "@testing-library/react-native";
import { AddFoodForm } from "@/components/AddFoodForm";

describe("AddFoodForm", () => {
  it("opens from the collapsed CTA", () => {
    const { getByLabelText, getByText } = render(
      <AddFoodForm onCreate={jest.fn()} />
    );
    fireEvent.press(getByLabelText("Add a custom food"));
    expect(getByText("New custom food")).toBeTruthy();
  });

  it("validates and blocks submit on empty input", () => {
    const onCreate = jest.fn();
    const { getByLabelText, getByText } = render(
      <AddFoodForm onCreate={onCreate} />
    );
    fireEvent.press(getByLabelText("Add a custom food"));
    fireEvent.press(getByText("Save food"));
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("creates a valid food and collapses", () => {
    const onCreate = jest.fn();
    const { getByLabelText, getByPlaceholderText, getByText, queryByText } =
      render(<AddFoodForm onCreate={onCreate} />);
    fireEvent.press(getByLabelText("Add a custom food"));

    fireEvent.changeText(getByPlaceholderText("Name"), "Oats");
    fireEvent.changeText(
      getByPlaceholderText("Serving size (e.g. 1 cup (100 g))"),
      "1 cup"
    );
    fireEvent.changeText(getByPlaceholderText("Base grams"), "100");
    fireEvent.changeText(getByPlaceholderText("Calories"), "389");
    fireEvent.changeText(getByPlaceholderText("Protein (g)"), "17");
    fireEvent.changeText(getByPlaceholderText("Carbs (g)"), "66");
    fireEvent.changeText(getByPlaceholderText("Fat (g)"), "7");
    // Optional micronutrients round-trip through normalizeFood.
    fireEvent.changeText(getByPlaceholderText("Fiber (g)"), "10");
    fireEvent.changeText(getByPlaceholderText("Sugar (g)"), "1");
    fireEvent.changeText(getByPlaceholderText("Sodium (mg)"), "5");
    fireEvent.press(getByText("Save food"));

    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onCreate.mock.calls[0][0]).toMatchObject({
      name: "Oats",
      calories: 389,
      fiber: 10,
      sugar: 1,
      sodium: 5,
    });
    // Collapsed back to the CTA.
    expect(queryByText("New custom food")).toBeNull();
  });

  it("omits blank optional micronutrients (left undefined)", () => {
    const onCreate = jest.fn();
    const { getByLabelText, getByPlaceholderText, getByText } = render(
      <AddFoodForm onCreate={onCreate} />
    );
    fireEvent.press(getByLabelText("Add a custom food"));

    fireEvent.changeText(getByPlaceholderText("Name"), "Rice");
    fireEvent.changeText(
      getByPlaceholderText("Serving size (e.g. 1 cup (100 g))"),
      "1 cup"
    );
    fireEvent.changeText(getByPlaceholderText("Base grams"), "100");
    fireEvent.changeText(getByPlaceholderText("Calories"), "130");
    fireEvent.changeText(getByPlaceholderText("Protein (g)"), "2");
    fireEvent.changeText(getByPlaceholderText("Carbs (g)"), "28");
    fireEvent.changeText(getByPlaceholderText("Fat (g)"), "0");
    fireEvent.press(getByText("Save food"));

    expect(onCreate).toHaveBeenCalledTimes(1);
    const created = onCreate.mock.calls[0][0];
    expect(created.fiber).toBeUndefined();
    expect(created.sugar).toBeUndefined();
    expect(created.sodium).toBeUndefined();
  });

  it("cancel closes the form", () => {
    const { getByLabelText, getByText, queryByText } = render(
      <AddFoodForm onCreate={jest.fn()} />
    );
    fireEvent.press(getByLabelText("Add a custom food"));
    fireEvent.press(getByText("Cancel"));
    expect(queryByText("New custom food")).toBeNull();
  });
});
