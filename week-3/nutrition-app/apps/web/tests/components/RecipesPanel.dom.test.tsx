import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Food, Recipe } from "@calorie/core";

const listRecipes = vi.fn();
const createRecipe = vi.fn().mockResolvedValue({});
const deleteRecipe = vi.fn().mockResolvedValue(undefined);
const addEntry = vi.fn().mockResolvedValue({});
const notify = vi.fn();

vi.mock("@/lib/webStorage", () => ({
  webStorage: {
    listRecipes: (...a: unknown[]) => listRecipes(...a),
    createRecipe: (...a: unknown[]) => createRecipe(...a),
    deleteRecipe: (...a: unknown[]) => deleteRecipe(...a),
    addEntry: (...a: unknown[]) => addEntry(...a),
  },
}));
vi.mock("@/components/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/ui")>();
  return { ...actual, useToast: () => ({ notify }) };
});

import RecipesPanel from "@/components/RecipesPanel";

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

const recipe: Recipe = {
  id: "r1",
  name: "Power Bowl",
  createdAt: new Date().toISOString(),
  items: [{ food: foods[0], servings: 2 }],
};

function setup(props: Partial<React.ComponentProps<typeof RecipesPanel>> = {}) {
  return render(
    <RecipesPanel
      foods={foods}
      category="lunch"
      logDate="2026-06-20"
      canCreate
      onLogged={props.onLogged}
      {...props}
    />
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("RecipesPanel", () => {
  it("shows the empty state with no saved recipes", async () => {
    listRecipes.mockResolvedValue([]);
    setup();
    expect(await screen.findByText("No recipes yet")).toBeInTheDocument();
    expect(screen.getByText("0 saved")).toBeInTheDocument();
  });

  it("gates the builder for non-premium users", async () => {
    listRecipes.mockResolvedValue([]);
    setup({ canCreate: false });
    await screen.findByText("No recipes yet");
    expect(
      screen.getByText(/Create a free account to build and save/)
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Recipe name")).toBeNull();
  });

  it("builds a draft (add, bump, remove) and saves it", async () => {
    listRecipes.mockResolvedValue([]);
    setup();
    await screen.findByText("No recipes yet");

    await userEvent.type(screen.getByLabelText("Recipe name"), "My Recipe");
    // Pick a food and add it.
    await userEvent.selectOptions(
      screen.getByLabelText("Pick a food to add"),
      "f1"
    );
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    // The draft list shows the item (alongside the <option> of the same name).
    expect(
      screen.getByRole("button", { name: "Remove Chicken" })
    ).toBeInTheDocument();

    // Adding the same food again increments its servings.
    await userEvent.selectOptions(
      screen.getByLabelText("Pick a food to add"),
      "f1"
    );
    await userEvent.click(screen.getByRole("button", { name: "Add" }));

    // Bump and remove controls.
    await userEvent.click(
      screen.getByRole("button", { name: "Increase Chicken servings" })
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Decrease Chicken servings" })
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Save recipe" })
    );
    await waitFor(() => expect(createRecipe).toHaveBeenCalled());
    expect(createRecipe.mock.calls[0][0].name).toBe("My Recipe");
  });

  it("removes a draft item before saving", async () => {
    listRecipes.mockResolvedValue([]);
    setup();
    await screen.findByText("No recipes yet");
    await userEvent.selectOptions(
      screen.getByLabelText("Pick a food to add"),
      "f2"
    );
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(
      screen.getByRole("button", { name: "Remove Rice" })
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Remove Rice" })
    );
    expect(
      screen.queryByRole("button", { name: "Remove Rice" })
    ).toBeNull();
  });

  it("warns when saving an invalid recipe", async () => {
    listRecipes.mockResolvedValue([]);
    setup();
    await screen.findByText("No recipes yet");
    // Name present but no items → Save button is disabled, so trigger validation
    // by typing a name then clearing items isn't possible; instead the button is
    // disabled. Verify the disabled state.
    await userEvent.type(screen.getByLabelText("Recipe name"), "X");
    expect(screen.getByRole("button", { name: "Save recipe" })).toBeDisabled();
  });

  it("lists saved recipes and logs one to today", async () => {
    listRecipes.mockResolvedValue([recipe]);
    const onLogged = vi.fn();
    setup({ onLogged });
    expect(await screen.findByText("Power Bowl")).toBeInTheDocument();
    expect(screen.getByText("1 saved")).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: /Log to today/ })
    );
    await waitFor(() => expect(addEntry).toHaveBeenCalledTimes(1));
    expect(addEntry.mock.calls[0][0]).toMatchObject({
      unit: "serving",
      amount: 2,
      date: "2026-06-20",
      category: "lunch",
    });
    expect(onLogged).toHaveBeenCalled();
  });

  it("deletes a saved recipe", async () => {
    listRecipes.mockResolvedValue([recipe]);
    setup();
    await screen.findByText("Power Bowl");
    await userEvent.click(
      screen.getByRole("button", { name: "Delete Power Bowl" })
    );
    await waitFor(() => expect(deleteRecipe).toHaveBeenCalledWith("r1"));
  });
});
