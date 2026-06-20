import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Food } from "@calorie/core";
import AddFoodPanel from "@/components/AddFoodPanel";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const food: Food = {
  id: "f1",
  name: "Oats",
  servingSize: "40 g",
  baseGrams: 40,
  calories: 150,
  protein: 5,
  carbs: 27,
  fat: 3,
  isCustom: false,
};

function setup(overrides: Partial<React.ComponentProps<typeof AddFoodPanel>> = {}) {
  const props = {
    foods: [food],
    loading: false,
    searchText: "",
    searching: false,
    category: "breakfast" as const,
    onSearchChange: vi.fn(),
    onCategoryChange: vi.fn(),
    onAdd: vi.fn(),
    onDeleteFood: vi.fn(),
    onCreateFood: vi.fn(),
    onAddItem: vi.fn(),
    onAddItems: vi.fn(),
    onUpgrade: vi.fn(),
    ...overrides,
  };
  render(<AddFoodPanel {...props} />);
  return props;
}

describe("AddFoodPanel", () => {
  it("renders the quick-add tab with the food count and list", () => {
    setup();
    expect(screen.getByText("1 food")).toBeInTheDocument();
    expect(screen.getByText("Oats")).toBeInTheDocument();
  });

  it("pluralizes the count and shows a skeleton while loading", () => {
    setup({ foods: [food, { ...food, id: "f2" }] });
    expect(screen.getByText("2 foods")).toBeInTheDocument();
    cleanup();
    setup({ loading: true });
    // While loading the count is hidden and a skeleton stands in for the list.
    expect(screen.queryByText("1 food")).toBeNull();
    expect(screen.queryByText("Oats")).toBeNull();
  });

  it("changes category and search via callbacks", async () => {
    const props = setup();
    await userEvent.click(screen.getByRole("button", { name: /Dinner/ }));
    expect(props.onCategoryChange).toHaveBeenCalledWith("dinner");
    await userEvent.type(screen.getByPlaceholderText("Search foods..."), "o");
    expect(props.onSearchChange).toHaveBeenCalled();
  });

  it("switches to the describe / photo / barcode tabs", async () => {
    setup();
    await userEvent.click(screen.getByRole("tab", { name: /Describe/ }));
    expect(
      screen.getByPlaceholderText(/grilled chicken/)
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: /Photo/ }));
    expect(screen.getByText("Upload a meal photo")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: /Barcode/ }));
    expect(
      screen.getByPlaceholderText("Enter a barcode number")
    ).toBeInTheDocument();
  });

  it("locks premium tabs for guests and fires upgrade", async () => {
    const props = setup({ isGuest: true });
    await userEvent.click(screen.getByRole("tab", { name: /Describe/ }));
    expect(screen.getByText("AI food lookup is premium")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: /Create a free account/ })
    );
    expect(props.onUpgrade).toHaveBeenCalled();

    await userEvent.click(screen.getByRole("tab", { name: /Photo/ }));
    expect(screen.getByText("Photo lookup is premium")).toBeInTheDocument();
  });
});
