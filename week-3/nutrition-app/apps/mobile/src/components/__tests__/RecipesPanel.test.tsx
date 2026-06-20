/**
 * RecipesPanel: build a recipe (pick foods, adjust servings), save it, list
 * saved recipes, log a recipe to today, and delete it. nativeStorage recipe +
 * addEntry methods are mocked.
 */
import { render, fireEvent, waitFor, act } from "@testing-library/react-native";
import type { Food, PublicUser, Recipe } from "@calorie/core";
import { RecipesPanel } from "@/components/RecipesPanel";

const mockList = jest.fn();
const mockCreate = jest.fn();
const mockDelete = jest.fn();
const mockAddEntry = jest.fn();
jest.mock("@/lib/nativeStorage", () => ({
  nativeStorage: {
    listRecipes: () => mockList(),
    createRecipe: (...a: unknown[]) => mockCreate(...a),
    deleteRecipe: (...a: unknown[]) => mockDelete(...a),
    addEntry: (...a: unknown[]) => mockAddEntry(...a),
  },
}));

const food: Food = {
  id: "f1",
  name: "Egg",
  servingSize: "1",
  baseGrams: 50,
  calories: 78,
  protein: 6,
  carbs: 1,
  fat: 5,
  isCustom: false,
};

const user: PublicUser = {
  id: "u1",
  email: "a@b.com",
  provider: "email",
  emailVerified: true,
  dailyCalorieGoal: 2000,
  unitSystem: "metric",
  createdAt: "2026-01-01T00:00:00.000Z",
};

beforeEach(() => {
  jest.clearAllMocks();
  mockList.mockResolvedValue([]);
  mockCreate.mockResolvedValue(undefined);
  mockDelete.mockResolvedValue(undefined);
  mockAddEntry.mockResolvedValue(undefined);
});

describe("RecipesPanel", () => {
  it("shows the empty state with no saved recipes", async () => {
    const { getByText } = render(<RecipesPanel foods={[food]} user={user} />);
    await waitFor(() => expect(mockList).toHaveBeenCalled());
    expect(getByText("No saved recipes yet")).toBeTruthy();
  });

  it("builds and saves a recipe", async () => {
    const { getByText, getByLabelText } = render(
      <RecipesPanel foods={[food]} user={user} />
    );
    await waitFor(() => expect(mockList).toHaveBeenCalled());

    fireEvent.changeText(getByLabelText("Recipe name"), "Omelette");
    fireEvent.press(getByText("Add foods"));
    fireEvent.press(getByLabelText("Add Egg to recipe"));
    // Adjust servings up then down (net change exercises both handlers).
    fireEvent.press(getByLabelText("More servings of Egg"));
    fireEvent.press(getByLabelText("Fewer servings of Egg"));

    await act(async () => {
      fireEvent.press(getByText("Save recipe"));
    });
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Omelette" })
    );
  });

  it("removes an item from the draft", async () => {
    const { getByText, getByLabelText, queryByLabelText } = render(
      <RecipesPanel foods={[food]} user={user} />
    );
    await waitFor(() => expect(mockList).toHaveBeenCalled());
    fireEvent.press(getByText("Add foods"));
    fireEvent.press(getByLabelText("Add Egg to recipe"));
    fireEvent.press(getByLabelText("Remove Egg"));
    expect(queryByLabelText("More servings of Egg")).toBeNull();
  });

  it("logs a saved recipe to today and deletes it", async () => {
    const recipe: Recipe = {
      id: "r1",
      name: "Breakfast",
      createdAt: "2026-06-01T00:00:00.000Z",
      items: [{ food, servings: 2 }],
    };
    mockList.mockResolvedValue([recipe]);
    const { getByText, getByLabelText } = render(
      <RecipesPanel foods={[food]} user={user} />
    );
    await waitFor(() => expect(getByText("Breakfast")).toBeTruthy());

    await act(async () => {
      fireEvent.press(getByText("Log to today"));
    });
    expect(mockAddEntry).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.press(getByLabelText("Delete recipe Breakfast"));
    });
    expect(mockDelete).toHaveBeenCalledWith("r1");
  });
});
