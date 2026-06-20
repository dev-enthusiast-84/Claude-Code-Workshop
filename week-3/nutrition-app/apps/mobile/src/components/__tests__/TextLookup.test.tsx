/**
 * TextLookup: describe-a-meal flow. The Gemini call (lookupNutritionByText) is
 * mocked; other core helpers stay real. Covers disabled state, success items,
 * per-item add, and the error branch.
 */
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { TextLookup } from "@/components/TextLookup";

const mockLookup = jest.fn();
jest.mock("@calorie/core", () => ({
  ...jest.requireActual("@calorie/core"),
  lookupNutritionByText: (...a: unknown[]) => mockLookup(...a),
}));

beforeEach(() => jest.clearAllMocks());

describe("TextLookup", () => {
  it("disables look up until text is entered", () => {
    const { getByLabelText } = render(<TextLookup onAdd={jest.fn()} />);
    const btn = getByLabelText("Look up nutrition for your description");
    expect(btn.props.accessibilityState.disabled).toBe(true);
  });

  it("looks up, lists items, and adds one", async () => {
    mockLookup.mockResolvedValue({
      note: "approximate",
      items: [
        {
          name: "Banana",
          servingSize: "1 medium",
          baseGrams: 118,
          calories: 105,
          protein: 1,
          carbs: 27,
          fat: 0.3,
        },
      ],
    });
    const onAdd = jest.fn().mockResolvedValue(undefined);
    const { getByLabelText, getByText } = render(<TextLookup onAdd={onAdd} />);

    fireEvent.changeText(getByLabelText("Describe your meal"), "a banana");
    fireEvent.press(getByLabelText("Look up nutrition for your description"));

    await waitFor(() => expect(getByText("Banana")).toBeTruthy());
    expect(getByText("approximate")).toBeTruthy();

    fireEvent.press(getByLabelText("Add Banana to log"));
    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(1));
    expect(getByText("Added ✓")).toBeTruthy();
  });

  it("surfaces a lookup error", async () => {
    mockLookup.mockRejectedValue(new Error("network down"));
    const { getByLabelText, getByText } = render(<TextLookup onAdd={jest.fn()} />);
    fireEvent.changeText(getByLabelText("Describe your meal"), "x");
    fireEvent.press(getByLabelText("Look up nutrition for your description"));
    await waitFor(() => expect(getByText("network down")).toBeTruthy());
  });
});
