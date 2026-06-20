import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MealLog from "@/components/MealLog";
import type { Food, LogEntry, MealCategory } from "@calorie/core";

afterEach(cleanup);

const food: Food = {
  id: "f1",
  name: "Chicken Breast",
  servingSize: "100 g",
  baseGrams: 100,
  calories: 165,
  protein: 31,
  carbs: 0,
  fat: 3.6,
  isCustom: false,
};

function entry(category: MealCategory, name = food.name): LogEntry {
  return {
    entryId: `e-${category}-${name}`,
    logDate: "2026-06-01",
    food: { ...food, name },
    unit: "serving",
    amount: 1,
    category,
    addedAt: new Date().toISOString(),
  };
}

const noop = () => {};

describe("MealLog", () => {
  it("renders the empty state when there are no entries", () => {
    render(
      <MealLog entries={[]} onUpdate={noop} onRemove={noop} onClearDay={noop} />
    );
    expect(screen.getByText("Nothing logged yet")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Clear day" })).toBeNull();
  });

  it("renders all four meal categories", () => {
    render(
      <MealLog entries={[entry("lunch")]} onUpdate={noop} onRemove={noop} onClearDay={noop} />
    );
    expect(screen.getByRole("heading", { name: "Breakfast" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Lunch" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Dinner" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Snack" })).toBeInTheDocument();
  });

  it("groups entries under their category and shows the food", () => {
    render(
      <MealLog
        entries={[entry("breakfast", "Oatmeal"), entry("dinner", "Salmon")]}
        onUpdate={noop}
        onRemove={noop}
        onClearDay={noop}
      />
    );
    expect(screen.getByText("Oatmeal")).toBeInTheDocument();
    expect(screen.getByText("Salmon")).toBeInTheDocument();
  });

  it("calls onRemove for the right entry", async () => {
    const onRemove = vi.fn();
    const e = entry("lunch");
    render(
      <MealLog entries={[e]} onUpdate={noop} onRemove={onRemove} onClearDay={noop} />
    );
    await userEvent.click(
      screen.getByRole("button", { name: `Remove ${e.food.name}` })
    );
    expect(onRemove).toHaveBeenCalledWith(e.entryId);
  });

  it("calls onClearDay from the header button when entries exist", async () => {
    const onClearDay = vi.fn();
    render(
      <MealLog
        entries={[entry("snack")]}
        onUpdate={noop}
        onRemove={noop}
        onClearDay={onClearDay}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "Clear day" }));
    expect(onClearDay).toHaveBeenCalledOnce();
  });

  it("offers a per-category add affordance when onAddTo is provided", async () => {
    const onAddTo = vi.fn();
    render(
      <MealLog
        entries={[entry("lunch")]}
        onUpdate={noop}
        onRemove={noop}
        onClearDay={noop}
        onAddTo={onAddTo}
      />
    );
    // With entries present, empty categories show a "No <meal> logged" prompt.
    await userEvent.click(
      screen.getByRole("button", { name: /no breakfast logged/i })
    );
    expect(onAddTo).toHaveBeenCalledWith("breakfast");
  });

  it("calls onUpdate when an entry's unit is toggled", async () => {
    const onUpdate = vi.fn();
    const e = entry("lunch");
    render(
      <MealLog entries={[e]} onUpdate={onUpdate} onRemove={noop} onClearDay={noop} />
    );
    const lunch = screen.getByRole("heading", { name: "Lunch" }).closest("section")!;
    await userEvent.click(within(lunch).getByRole("button", { name: "Gram" }));
    expect(onUpdate).toHaveBeenCalledWith(e.entryId, "gram", e.amount);
  });
});
