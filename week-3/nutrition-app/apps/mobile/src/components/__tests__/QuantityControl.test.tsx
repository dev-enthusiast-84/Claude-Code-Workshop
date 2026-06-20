/**
 * QuantityControl: unit toggle (serving/gram), numeric commit with validation,
 * and unit-aware display (g for metric, oz for imperial) with storage conversion.
 */
import { render, fireEvent } from "@testing-library/react-native";
import { QuantityControl } from "@/components/QuantityControl";

describe("QuantityControl", () => {
  it("commits a valid numeric amount in serving mode", () => {
    const onChange = jest.fn();
    const { getByLabelText } = render(
      <QuantityControl unit="serving" amount={1} label="Apple" onChange={onChange} />
    );
    fireEvent.changeText(getByLabelText("Amount for Apple"), "3");
    expect(onChange).toHaveBeenCalledWith("serving", 3);
  });

  it("ignores empty / non-numeric / negative input", () => {
    const onChange = jest.fn();
    const { getByLabelText } = render(
      <QuantityControl unit="serving" amount={1} onChange={onChange} />
    );
    const input = getByLabelText("Amount");
    fireEvent.changeText(input, "");
    fireEvent.changeText(input, "abc");
    fireEvent.changeText(input, "-2");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("switching to gram mode converts the current amount to storage grams", () => {
    const onChange = jest.fn();
    const { getByLabelText } = render(
      <QuantityControl unit="serving" amount={2} onChange={onChange} />
    );
    fireEvent.press(getByLabelText("Gram"));
    // metric: display grams == storage grams
    expect(onChange).toHaveBeenCalledWith("gram", 2);
  });

  it("shows the gram-unit label per system and converts oz→g on imperial", () => {
    const onChange = jest.fn();
    const { getByText, getByLabelText } = render(
      <QuantityControl
        unit="gram"
        amount={28}
        unitSystem="imperial"
        onChange={onChange}
      />
    );
    // Imperial gram-mode shows "oz".
    expect(getByText("oz")).toBeTruthy();
    fireEvent.changeText(getByLabelText("Amount"), "2");
    // 2 oz -> grams (~56.7), so the stored value is > 2.
    const [, grams] = onChange.mock.calls.at(-1)!;
    expect(grams).toBeGreaterThan(2);
  });

  it("re-selecting the active unit is a no-op", () => {
    const onChange = jest.fn();
    const { getByLabelText } = render(
      <QuantityControl unit="serving" amount={1} onChange={onChange} />
    );
    fireEvent.press(getByLabelText("Serving"));
    expect(onChange).not.toHaveBeenCalled();
  });
});
