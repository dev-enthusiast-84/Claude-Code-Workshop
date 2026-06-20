/**
 * CalorieGoalHero: status label by goalStatus, remaining-calorie readout,
 * guest-locked vs editable goal affordance, and the save flow.
 */
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { CalorieGoalHero } from "@/components/CalorieGoalHero";
import type { Totals } from "@calorie/core";

const baseTotals: Totals = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 };

describe("CalorieGoalHero", () => {
  it("shows 'On track' and the 'remaining' readout when under goal", () => {
    const { getByText, getAllByText } = render(
      <CalorieGoalHero
        totals={{ ...baseTotals, calories: 1000 }}
        dateLabel="Today"
        goal={2000}
        canEditGoal
        onSaveGoal={jest.fn()}
      />
    );
    expect(getByText("On track")).toBeTruthy();
    expect(getByText("kcal left")).toBeTruthy();
    // remaining (1000) and consumed (1000) both render this number (locale-formatted).
    expect(
      getAllByText((1000).toLocaleString()).length
    ).toBeGreaterThanOrEqual(1);
  });

  it("shows 'Over budget' and an 'over' readout when above goal", () => {
    const { getByText } = render(
      <CalorieGoalHero
        totals={{ ...baseTotals, calories: 2500 }}
        dateLabel="Today"
        goal={2000}
        canEditGoal
        onSaveGoal={jest.fn()}
      />
    );
    expect(getByText("Over budget")).toBeTruthy();
    expect(getByText("kcal over")).toBeTruthy();
    expect(getByText("500")).toBeTruthy(); // |remaining|
  });

  it("shows the locked 'Members only' affordance for guests and calls onLockedEdit", () => {
    const onLockedEdit = jest.fn();
    const { getByText, getByLabelText } = render(
      <CalorieGoalHero
        totals={baseTotals}
        dateLabel="Today"
        goal={2000}
        canEditGoal={false}
        onSaveGoal={jest.fn()}
        onLockedEdit={onLockedEdit}
      />
    );
    expect(getByText("🔒 Members only")).toBeTruthy();
    fireEvent.press(getByLabelText("Sign up to edit your goal"));
    expect(onLockedEdit).toHaveBeenCalledTimes(1);
  });

  it("lets a premium user edit and save a new goal (clamped)", async () => {
    const onSaveGoal = jest.fn().mockResolvedValue(undefined);
    const { getByLabelText, getByText } = render(
      <CalorieGoalHero
        totals={baseTotals}
        dateLabel="Today"
        goal={2000}
        canEditGoal
        onSaveGoal={onSaveGoal}
      />
    );
    fireEvent.press(getByLabelText("Edit daily calorie goal"));
    fireEvent.changeText(getByLabelText("Daily calorie goal"), "2400");
    fireEvent.press(getByText("Save goal"));
    await waitFor(() => expect(onSaveGoal).toHaveBeenCalledWith(2400));
  });
});
