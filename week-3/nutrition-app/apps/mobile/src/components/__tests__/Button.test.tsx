/** Button primitive: press handling, disabled/loading gating, label/leading. */
import { render, fireEvent } from "@testing-library/react-native";
import { Button } from "@/components/ui";

describe("Button", () => {
  it("renders its label and fires onPress", () => {
    const onPress = jest.fn();
    const { getByText, getByRole } = render(
      <Button label="Sign in" onPress={onPress} />
    );
    expect(getByText("Sign in")).toBeTruthy();
    fireEvent.press(getByRole("button"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("does not fire onPress when disabled", () => {
    const onPress = jest.fn();
    const { getByRole } = render(
      <Button label="Disabled" disabled onPress={onPress} />
    );
    fireEvent.press(getByRole("button"));
    expect(onPress).not.toHaveBeenCalled();
  });

  it("does not fire onPress and shows busy state when loading", () => {
    const onPress = jest.fn();
    const { getByRole, queryByText } = render(
      <Button label="Saving" loading onPress={onPress} />
    );
    fireEvent.press(getByRole("button"));
    expect(onPress).not.toHaveBeenCalled();
    // Label is replaced by the spinner while loading.
    expect(queryByText("Saving")).toBeNull();
    expect(getByRole("button").props.accessibilityState).toMatchObject({
      busy: true,
      disabled: true,
    });
  });

  it("renders a leading glyph when provided", () => {
    const { getByText } = render(<Button label="Add" leading="+" />);
    expect(getByText("+")).toBeTruthy();
    expect(getByText("Add")).toBeTruthy();
  });
});
