/**
 * MealPlanner: loads the week's plan, adds/removes entries via nativeStorage,
 * filters the add list by search, and clears the week through the grocery list.
 */
import { render, fireEvent, waitFor, act } from "@testing-library/react-native";
import type { Food, MealPlanEntry } from "@calorie/core";
import { upcomingWeek } from "@calorie/core";
import { MealPlanner } from "@/components/MealPlanner";

const mockGetMealPlan = jest.fn<Promise<MealPlanEntry[]>, [string, string]>();
const mockAdd = jest.fn();
const mockRemove = jest.fn();
const mockClear = jest.fn();
jest.mock("@/lib/nativeStorage", () => ({
  nativeStorage: {
    getMealPlan: (a: string, b: string) => mockGetMealPlan(a, b),
    addMealPlanEntry: (...a: unknown[]) => mockAdd(...a),
    removeMealPlanEntry: (...a: unknown[]) => mockRemove(...a),
    clearMealPlan: (...a: unknown[]) => mockClear(...a),
  },
}));

jest.useFakeTimers();

const food: Food = {
  id: "f1",
  name: "Chicken",
  servingSize: "100 g",
  baseGrams: 100,
  calories: 165,
  protein: 31,
  carbs: 0,
  fat: 3.6,
  isCustom: false,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockGetMealPlan.mockResolvedValue([]);
  mockAdd.mockResolvedValue(undefined);
  mockRemove.mockResolvedValue(undefined);
  mockClear.mockResolvedValue(undefined);
});

describe("MealPlanner", () => {
  it("renders the empty plan and adds a food to the active day", async () => {
    const { getByLabelText, getByText } = render(<MealPlanner foods={[food]} />);
    await waitFor(() => expect(mockGetMealPlan).toHaveBeenCalled());
    expect(getByText("Nothing planned yet")).toBeTruthy();

    await act(async () => {
      fireEvent.press(getByLabelText("Add Chicken to plan"));
    });
    expect(mockAdd).toHaveBeenCalledTimes(1);
  });

  it("renders existing entries and removes one", async () => {
    const week = upcomingWeek();
    const entry: MealPlanEntry = {
      planId: "p1",
      planDate: week[0],
      food,
      unit: "serving",
      amount: 1,
    };
    mockGetMealPlan.mockResolvedValue([entry]);
    const { getByLabelText, getAllByText } = render(<MealPlanner foods={[food]} />);
    await waitFor(() => expect(getAllByText("Chicken").length).toBeGreaterThan(0));

    await act(async () => {
      fireEvent.press(getByLabelText("Remove Chicken from plan"));
    });
    expect(mockRemove).toHaveBeenCalledWith("p1");
  });

  it("filters the add list by search and shows a no-match state", async () => {
    const { getByLabelText, getByText } = render(<MealPlanner foods={[food]} />);
    await waitFor(() => expect(mockGetMealPlan).toHaveBeenCalled());

    fireEvent.changeText(getByLabelText("Search foods"), "zzz");
    act(() => jest.advanceTimersByTime(250));
    await waitFor(() =>
      expect(getByText("No foods match your search")).toBeTruthy()
    );
  });

  it("clears the week from the grocery list when entries exist", async () => {
    const week = upcomingWeek();
    mockGetMealPlan.mockResolvedValue([
      { planId: "p1", planDate: week[0], food, unit: "serving", amount: 1 },
    ]);
    const { getByLabelText } = render(<MealPlanner foods={[food]} />);
    await waitFor(() =>
      expect(
        getByLabelText("Clear the week's plan and grocery list")
      ).toBeTruthy()
    );
    await act(async () => {
      fireEvent.press(getByLabelText("Clear the week's plan and grocery list"));
    });
    expect(mockClear).toHaveBeenCalled();
  });
});
