/**
 * BmiCalculator: computes BMI from entered height/weight in the user's units,
 * shows the category, and emits a recommended goal on "Set goal from BMI".
 */
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import {
  computeBMI,
  recommendedCalorieGoal,
  inToCm,
  lbToKg,
} from "@calorie/core";
import { BmiCalculator } from "@/components/BmiCalculator";

describe("BmiCalculator", () => {
  it("computes and displays BMI + category from metric inputs", () => {
    const { getByLabelText, getByText } = render(
      <BmiCalculator unitSystem="metric" onSetGoalFromBmi={jest.fn()} />
    );

    fireEvent.changeText(getByLabelText("Height"), "170");
    fireEvent.changeText(getByLabelText("Weight"), "68");

    // 68 / 1.7^2 = 23.5 -> "Healthy"
    const bmi = computeBMI(170, 68);
    expect(bmi).toBe(23.5);
    expect(getByLabelText(`BMI ${bmi}, Healthy`)).toBeTruthy();
    expect(getByText("Healthy")).toBeTruthy();
  });

  it("emits the recommended goal (metric) on Set goal from BMI", async () => {
    const onSet = jest.fn().mockResolvedValue(undefined);
    const { getByLabelText, getByText } = render(
      <BmiCalculator unitSystem="metric" onSetGoalFromBmi={onSet} />
    );

    fireEvent.changeText(getByLabelText("Height"), "170");
    fireEvent.changeText(getByLabelText("Weight"), "68");
    fireEvent.press(getByText("Set goal from BMI"));

    await waitFor(() => expect(onSet).toHaveBeenCalledTimes(1));
    expect(onSet).toHaveBeenCalledWith({
      heightCm: 170,
      weightKg: 68,
      goal: recommendedCalorieGoal(170, 68),
    });
  });

  it("converts imperial inputs to metric for storage", async () => {
    const onSet = jest.fn().mockResolvedValue(undefined);
    const { getByLabelText, getByText } = render(
      <BmiCalculator unitSystem="imperial" onSetGoalFromBmi={onSet} />
    );

    fireEvent.changeText(getByLabelText("Height"), "67"); // inches
    fireEvent.changeText(getByLabelText("Weight"), "150"); // lb
    fireEvent.press(getByText("Set goal from BMI"));

    await waitFor(() => expect(onSet).toHaveBeenCalledTimes(1));
    const arg = onSet.mock.calls[0][0];
    expect(arg.heightCm).toBeCloseTo(inToCm(67), 5);
    expect(arg.weightKg).toBeCloseTo(lbToKg(150), 5);
  });

  it("disables Set goal from BMI until both fields are valid", () => {
    const onSet = jest.fn();
    const { getByText } = render(
      <BmiCalculator unitSystem="metric" onSetGoalFromBmi={onSet} />
    );
    // No inputs yet -> pressing does nothing.
    fireEvent.press(getByText("Set goal from BMI"));
    expect(onSet).not.toHaveBeenCalled();
  });
});
