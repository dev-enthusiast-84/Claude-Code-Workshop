import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CalorieGoalHero from "@/components/CalorieGoalHero";
import type { Totals } from "@calorie/core";

afterEach(cleanup);

const totals = (calories: number): Totals => ({
  calories,
  protein: 10,
  carbs: 20,
  fat: 5,
});

describe("CalorieGoalHero", () => {
  it("colors the ring green (success) when well under the goal", () => {
    render(
      <CalorieGoalHero totals={totals(500)} goal={2000} canEditGoal onSaveGoal={() => {}} />
    );
    const ring = screen.getByRole("img", { name: /of 2000 kcal consumed/ });
    const progress = ring.querySelectorAll("circle")[1];
    expect(progress.getAttribute("class")).toContain("stroke-success");
  });

  it("colors the ring amber (warning) when near the goal", () => {
    render(
      <CalorieGoalHero totals={totals(1900)} goal={2000} canEditGoal onSaveGoal={() => {}} />
    );
    const ring = screen.getByRole("img", { name: /of 2000 kcal consumed/ });
    const progress = ring.querySelectorAll("circle")[1];
    expect(progress.getAttribute("class")).toContain("stroke-warning");
  });

  it("colors the ring red (danger) and shows 'over' when above the goal", () => {
    render(
      <CalorieGoalHero totals={totals(2500)} goal={2000} canEditGoal onSaveGoal={() => {}} />
    );
    const ring = screen.getByRole("img", { name: /of 2000 kcal consumed/ });
    const progress = ring.querySelectorAll("circle")[1];
    expect(progress.getAttribute("class")).toContain("stroke-danger");
    expect(screen.getByText("kcal over")).toBeInTheDocument();
  });

  it("shows 'Goal locked' for a guest and hides the edit button", () => {
    render(
      <CalorieGoalHero
        totals={totals(500)}
        goal={2000}
        canEditGoal={false}
        onSaveGoal={() => {}}
      />
    );
    expect(screen.getByText("Goal locked")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /edit goal/i })).toBeNull();
  });

  it("opens the editor and calls onSaveGoal with the value", async () => {
    const onSaveGoal = vi.fn().mockResolvedValue(undefined);
    render(
      <CalorieGoalHero totals={totals(500)} goal={2000} canEditGoal onSaveGoal={onSaveGoal} />
    );
    await userEvent.click(screen.getByRole("button", { name: /edit goal/i }));

    const input = screen.getByLabelText("Daily calorie goal");
    await userEvent.clear(input);
    await userEvent.type(input, "1800");
    await userEvent.click(screen.getByRole("button", { name: "Save goal" }));

    expect(onSaveGoal).toHaveBeenCalledWith(1800);
  });

  it("increments the goal with the + control before saving", async () => {
    const onSaveGoal = vi.fn().mockResolvedValue(undefined);
    render(
      <CalorieGoalHero totals={totals(500)} goal={2000} canEditGoal onSaveGoal={onSaveGoal} />
    );
    await userEvent.click(screen.getByRole("button", { name: /edit goal/i }));
    await userEvent.click(screen.getByRole("button", { name: "Increase goal" }));
    await userEvent.click(screen.getByRole("button", { name: "Save goal" }));
    expect(onSaveGoal).toHaveBeenCalledWith(2050);
  });

  it("decreases the goal and cancels the editor without saving", async () => {
    const onSaveGoal = vi.fn();
    render(
      <CalorieGoalHero totals={totals(500)} goal={2000} canEditGoal onSaveGoal={onSaveGoal} />
    );
    await userEvent.click(screen.getByRole("button", { name: /edit goal/i }));
    await userEvent.click(screen.getByRole("button", { name: "Decrease goal" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onSaveGoal).not.toHaveBeenCalled();
    // Editor closed: the Edit goal button is back.
    expect(
      screen.getByRole("button", { name: /edit goal/i })
    ).toBeInTheDocument();
  });

  it("renders the consumed/goal summary", () => {
    render(
      <CalorieGoalHero totals={totals(750)} goal={2000} canEditGoal onSaveGoal={() => {}} />
    );
    const today = screen.getByText("Today").closest("div")!;
    expect(within(today).getByText("750")).toBeInTheDocument();
    expect(within(today).getByText(/\/ 2000 kcal/)).toBeInTheDocument();
  });
});
