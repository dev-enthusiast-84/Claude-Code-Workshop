import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Food, MealPlanEntry } from "@calorie/core";
import { upcomingWeek } from "@calorie/core";

const getMealPlan = vi.fn();
const addMealPlanEntry = vi.fn().mockResolvedValue({});
const removeMealPlanEntry = vi.fn().mockResolvedValue(undefined);
const clearMealPlan = vi.fn().mockResolvedValue(undefined);

vi.mock("@/lib/webStorage", () => ({
  webStorage: {
    getMealPlan: (...a: unknown[]) => getMealPlan(...a),
    addMealPlanEntry: (...a: unknown[]) => addMealPlanEntry(...a),
    removeMealPlanEntry: (...a: unknown[]) => removeMealPlanEntry(...a),
    clearMealPlan: (...a: unknown[]) => clearMealPlan(...a),
  },
}));

import MealPlanner from "@/components/MealPlanner";
import { ToastProvider } from "@/components/ui/Toast";

const foods: Food[] = [
  {
    id: "f1",
    name: "Chicken",
    servingSize: "100 g",
    baseGrams: 100,
    calories: 165,
    protein: 31,
    carbs: 0,
    fat: 3.6,
    isCustom: false,
  },
  {
    id: "f2",
    name: "Rice",
    servingSize: "1 cup",
    baseGrams: 158,
    calories: 205,
    protein: 4,
    carbs: 45,
    fat: 0.4,
    isCustom: false,
  },
];

function planEntry(date: string): MealPlanEntry {
  return {
    planId: `p-${date}`,
    planDate: date,
    food: foods[0],
    unit: "serving",
    amount: 1,
  };
}

function renderPlanner() {
  return render(
    <ToastProvider>
      <MealPlanner foods={foods} />
    </ToastProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("MealPlanner", () => {
  it("loads the plan and shows the empty day state", async () => {
    getMealPlan.mockResolvedValue([]);
    renderPlanner();
    expect(
      await screen.findByText("Nothing planned for this day")
    ).toBeInTheDocument();
    expect(getMealPlan).toHaveBeenCalled();
  });

  it("shows an error when loading fails", async () => {
    getMealPlan.mockRejectedValueOnce(new Error("load failed"));
    renderPlanner();
    expect(await screen.findByRole("alert")).toHaveTextContent("load failed");
  });

  it("adds a food to the plan", async () => {
    const week = upcomingWeek();
    getMealPlan.mockResolvedValue([]);
    renderPlanner();
    await screen.findByText("Nothing planned for this day");
    // Click the add affordance in the "Add to plan" food grid.
    const chickenBtns = screen.getAllByText("Chicken");
    await userEvent.click(chickenBtns[chickenBtns.length - 1]);
    await waitFor(() =>
      expect(addMealPlanEntry).toHaveBeenCalledWith(
        expect.objectContaining({ date: week[0], amount: 1 })
      )
    );
  });

  it("removes a planned entry", async () => {
    const week = upcomingWeek();
    getMealPlan.mockResolvedValue([planEntry(week[0])]);
    renderPlanner();
    const removeBtn = await screen.findByRole("button", {
      name: "Remove Chicken",
    });
    await userEvent.click(removeBtn);
    await waitFor(() =>
      expect(removeMealPlanEntry).toHaveBeenCalledWith(`p-${week[0]}`)
    );
  });

  it("clears the week and filters foods via search", async () => {
    const week = upcomingWeek();
    getMealPlan.mockResolvedValue([planEntry(week[0])]);
    renderPlanner();
    await screen.findByRole("button", { name: "Remove Chicken" });

    await userEvent.click(screen.getByRole("button", { name: "Clear week" }));
    await waitFor(() =>
      expect(clearMealPlan).toHaveBeenCalledWith(week[0], week[6])
    );

    await userEvent.type(
      screen.getByPlaceholderText("Search foods..."),
      "rice"
    );
    await waitFor(() =>
      expect(screen.queryByText("No matching foods")).toBeNull()
    );
  });

  it("shows the no-foods-available empty state", async () => {
    getMealPlan.mockResolvedValue([]);
    render(
      <ToastProvider>
        <MealPlanner foods={[]} />
      </ToastProvider>
    );
    expect(
      await screen.findByText("No foods available")
    ).toBeInTheDocument();
  });

  it("switches the active plan day", async () => {
    const week = upcomingWeek();
    getMealPlan.mockResolvedValue([]);
    renderPlanner();
    await screen.findByText("Nothing planned for this day");
    const dayStrip = screen.getByRole("group", { name: "Select plan day" });
    const buttons = dayStrip.querySelectorAll("button");
    await userEvent.click(buttons[1]);
    // The second day becomes active (aria-pressed).
    expect(buttons[1].getAttribute("aria-pressed")).toBe("true");
    void week;
  });
});
