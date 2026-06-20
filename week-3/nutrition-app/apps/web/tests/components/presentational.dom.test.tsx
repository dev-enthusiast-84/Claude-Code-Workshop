import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Food, LogEntry, MealPlanEntry, Totals } from "@calorie/core";
import QuantityControl from "@/components/QuantityControl";
import CategorySelector from "@/components/CategorySelector";
import DaySelector from "@/components/DaySelector";
import SearchBar from "@/components/SearchBar";
import FoodList from "@/components/FoodList";
import FoodLog from "@/components/FoodLog";
import MealPrepLocked from "@/components/MealPrepLocked";
import CalorieSummary from "@/components/CalorieSummary";
import GroceryList from "@/components/GroceryList";
import { last7Days, today } from "@calorie/core";

afterEach(cleanup);

const food: Food = {
  id: "f1",
  name: "Apple",
  servingSize: "1 medium (182 g)",
  baseGrams: 182,
  calories: 95,
  protein: 0.5,
  carbs: 25,
  fat: 0.3,
  isCustom: false,
};

const customFood: Food = { ...food, id: "f2", name: "My Snack", isCustom: true };

describe("QuantityControl", () => {
  it("toggles unit and edits amount", async () => {
    const onChange = vi.fn();
    render(<QuantityControl unit="serving" amount={2} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Gram" }));
    expect(onChange).toHaveBeenCalledWith("gram", 2);

    const input = screen.getByLabelText(/Amount in/);
    await userEvent.clear(input);
    expect(onChange).toHaveBeenLastCalledWith("serving", 0);
    onChange.mockClear();
    await userEvent.type(input, "5");
    // Controlled value stays 2 (parent doesn't update), so input value is "25".
    expect(onChange).toHaveBeenLastCalledWith("serving", 25);
  });

  it("shows empty when amount is not finite", () => {
    render(
      <QuantityControl unit="gram" amount={NaN} onChange={() => {}} />
    );
    expect(screen.getByLabelText(/Amount in grams/)).toHaveValue(null);
  });
});

describe("CategorySelector", () => {
  it("renders all categories and reports changes", async () => {
    const onChange = vi.fn();
    render(<CategorySelector value="breakfast" onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: /Dinner/ }));
    expect(onChange).toHaveBeenCalledWith("dinner");
  });
});

describe("DaySelector", () => {
  it("renders 7 days, shows Today and calories, selects a day", async () => {
    const days = last7Days();
    const onSelect = vi.fn();
    render(
      <DaySelector
        activeDate={today()}
        summary={[{ date: today(), calories: 1234 }]}
        onSelect={onSelect}
      />
    );
    expect(screen.getByText("Today")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: new RegExp(`${1234} kcal`) })
    );
    expect(onSelect).toHaveBeenCalledWith(today());
    expect(days.length).toBe(7);
  });
});

describe("SearchBar", () => {
  it("types, clears, and uses custom placeholder", async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <SearchBar value="" onChange={onChange} placeholder="Find" />
    );
    await userEvent.type(screen.getByPlaceholderText("Find"), "a");
    expect(onChange).toHaveBeenCalledWith("a");
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();

    rerender(<SearchBar value="abc" onChange={onChange} placeholder="Find" />);
    await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(onChange).toHaveBeenLastCalledWith("");
  });
});

describe("FoodList", () => {
  it("renders the empty state (not searching)", () => {
    render(
      <FoodList foods={[]} onAdd={() => {}} onDeleteFood={() => {}} />
    );
    expect(screen.getByText("No foods yet")).toBeInTheDocument();
  });

  it("renders the searching empty state", () => {
    render(
      <FoodList foods={[]} onAdd={() => {}} onDeleteFood={() => {}} searching />
    );
    expect(screen.getByText("No matching foods")).toBeInTheDocument();
  });

  it("renders cards, adds, and deletes custom foods", async () => {
    const onAdd = vi.fn();
    const onDeleteFood = vi.fn();
    render(
      <FoodList
        foods={[food, customFood]}
        onAdd={onAdd}
        onDeleteFood={onDeleteFood}
      />
    );
    expect(screen.getByText("Apple")).toBeInTheDocument();
    expect(screen.getByText("custom")).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("button", { name: "Add" })[0]);
    expect(onAdd).toHaveBeenCalledWith(food);
    await userEvent.click(
      screen.getByRole("button", { name: "Delete My Snack" })
    );
    expect(onDeleteFood).toHaveBeenCalledWith("f2");
  });
});

describe("FoodLog", () => {
  const entry: LogEntry = {
    entryId: "e1",
    logDate: today(),
    food,
    unit: "serving",
    amount: 1,
    category: "lunch",
    addedAt: new Date().toISOString(),
  };

  it("renders the empty state with default title", () => {
    render(
      <FoodLog
        entries={[]}
        onUpdate={() => {}}
        onRemove={() => {}}
        onClearDay={() => {}}
      />
    );
    expect(screen.getByText("Today's log")).toBeInTheDocument();
    expect(screen.getByText("Nothing logged yet")).toBeInTheDocument();
  });

  it("renders rows and fires update/remove/clear", async () => {
    const onUpdate = vi.fn();
    const onRemove = vi.fn();
    const onClearDay = vi.fn();
    render(
      <FoodLog
        entries={[entry]}
        onUpdate={onUpdate}
        onRemove={onRemove}
        onClearDay={onClearDay}
        title="Custom title"
      />
    );
    expect(screen.getByText("Custom title")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Gram" }));
    expect(onUpdate).toHaveBeenCalledWith("e1", "gram", 1);
    await userEvent.click(screen.getByRole("button", { name: "Remove Apple" }));
    expect(onRemove).toHaveBeenCalledWith("e1");
    await userEvent.click(screen.getByRole("button", { name: "Clear day" }));
    expect(onClearDay).toHaveBeenCalledOnce();
  });
});

describe("MealPrepLocked", () => {
  it("renders the locked preview and fires onUpgrade", async () => {
    const onUpgrade = vi.fn();
    render(<MealPrepLocked onUpgrade={onUpgrade} />);
    expect(
      screen.getByText("Meal Prep is a premium feature")
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: /Create a free account/ })
    );
    expect(onUpgrade).toHaveBeenCalledOnce();
  });
});

describe("CalorieSummary", () => {
  it("renders totals", () => {
    const totals: Totals = {
      calories: 1500.6,
      protein: 90.4,
      carbs: 120.2,
      fat: 50.9,
    };
    render(<CalorieSummary totals={totals} />);
    expect(screen.getByText("1501")).toBeInTheDocument();
    expect(screen.getByText("Protein")).toBeInTheDocument();
  });
});

describe("GroceryList", () => {
  const planEntry: MealPlanEntry = {
    planId: "p1",
    planDate: today(),
    food,
    unit: "serving",
    amount: 2,
  };

  it("renders the empty state", () => {
    render(<GroceryList entries={[]} onClearWeek={() => {}} />);
    expect(screen.getByText("No groceries yet")).toBeInTheDocument();
  });

  it("renders items and clears the week", async () => {
    const onClearWeek = vi.fn();
    render(<GroceryList entries={[planEntry]} onClearWeek={onClearWeek} />);
    expect(screen.getByText("Apple")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear week" }));
    expect(onClearWeek).toHaveBeenCalledOnce();
  });
});
