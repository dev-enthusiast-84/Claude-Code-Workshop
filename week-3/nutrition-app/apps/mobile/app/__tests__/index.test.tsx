/**
 * Home screen: initial load, mode switching (Log / Meal Prep / Health), the
 * guest gating of Meal Prep, logout + settings navigation, and a representative
 * mutation (add food). nativeStorage, AuthContext, and heavy child panels are
 * mocked so this focuses on the screen's own orchestration.
 */
import { render, fireEvent, waitFor, act } from "@testing-library/react-native";
import { router } from "expo-router";
import type { Food, PublicUser } from "@calorie/core";
import HomeScreen from "../index";

jest.mock("@/lib/nativeStorage", () => ({
  nativeStorage: {
    listFoods: jest.fn(),
    getLog: jest.fn(),
    getSummary: jest.fn(),
    getCalorieGoal: jest.fn(),
    getMacroSummary: jest.fn(),
    addEntry: jest.fn(),
    createFood: jest.fn(),
    deleteFood: jest.fn(),
    updateEntry: jest.fn(),
    removeEntry: jest.fn(),
    clearDay: jest.fn(),
    setCalorieGoal: jest.fn(),
    getMealPlan: jest.fn(),
  },
}));
const { nativeStorage: mockStorage } = jest.requireMock("@/lib/nativeStorage") as {
  nativeStorage: Record<string, jest.Mock>;
};

const mockAuth: {
  user: PublicUser | null;
  logout: jest.Mock;
  refreshUser: jest.Mock;
} = {
  user: null,
  logout: jest.fn().mockResolvedValue(undefined),
  refreshUser: jest.fn().mockResolvedValue(undefined),
};
jest.mock("@/lib/AuthContext", () => ({ useAuth: () => mockAuth }));

const FOOD = {
  id: "f1",
  name: "Apple",
  servingSize: "1",
  baseGrams: 100,
  calories: 52,
  protein: 0,
  carbs: 14,
  fat: 0,
  isCustom: false,
};

// Keep child panels light so we test the screen, not their internals. The mock
// surfaces add/create/delete so the screen's mutation handlers run.
jest.mock("@/components/AddFoodPanel", () => ({
  AddFoodPanel: ({
    onAddFood,
    onCreateFood,
    onDeleteFood,
  }: {
    onAddFood: (f: Food, c: string) => void;
    onCreateFood: (i: unknown) => void;
    onDeleteFood: (f: Food) => void;
  }) => {
    const { Text, Pressable } = require("react-native");
    const food = {
      id: "f1",
      name: "Apple",
      servingSize: "1",
      baseGrams: 100,
      calories: 52,
      protein: 0,
      carbs: 14,
      fat: 0,
      isCustom: false,
    };
    return (
      <>
        <Pressable accessibilityLabel="add-food" onPress={() => onAddFood(food, "snack")}>
          <Text>AddFoodPanel</Text>
        </Pressable>
        <Pressable
          accessibilityLabel="create-food"
          onPress={() => onCreateFood({ name: "X" })}
        >
          <Text>create</Text>
        </Pressable>
        <Pressable accessibilityLabel="delete-food" onPress={() => onDeleteFood(food)}>
          <Text>delete</Text>
        </Pressable>
      </>
    );
  },
}));
jest.mock("@/components/MealPlanner", () => ({
  MealPlanner: () => {
    const { Text } = require("react-native");
    return <Text>MealPlannerPanel</Text>;
  },
}));
jest.mock("@/components/HealthView", () => ({
  HealthView: () => {
    const { Text } = require("react-native");
    return <Text>HealthViewPanel</Text>;
  },
}));

const member: PublicUser = {
  id: "u1",
  email: "a@b.com",
  provider: "email",
  emailVerified: true,
  dailyCalorieGoal: 2000,
  unitSystem: "metric",
  createdAt: "2026-01-01T00:00:00.000Z",
};
const guest: PublicUser = { ...member, provider: "guest" };

beforeEach(() => {
  jest.clearAllMocks();
  mockAuth.user = { ...member };
  mockStorage.listFoods.mockResolvedValue([]);
  mockStorage.getLog.mockResolvedValue([]);
  mockStorage.getSummary.mockResolvedValue([]);
  mockStorage.getCalorieGoal.mockResolvedValue(2000);
  mockStorage.addEntry.mockResolvedValue(undefined);
});

describe("HomeScreen", () => {
  it("loads data and shows the Log view by default", async () => {
    const { getByText } = render(<HomeScreen />);
    await waitFor(() => expect(mockStorage.getCalorieGoal).toHaveBeenCalled());
    expect(getByText("AddFoodPanel")).toBeTruthy();
  });

  it("switches to Meal Prep (member) and Health views", async () => {
    const { getByLabelText, getByText } = render(<HomeScreen />);
    await waitFor(() => expect(mockStorage.getCalorieGoal).toHaveBeenCalled());

    fireEvent.press(getByLabelText("Meal Prep"));
    expect(getByText("MealPlannerPanel")).toBeTruthy();

    fireEvent.press(getByLabelText("Health"));
    expect(getByText("HealthViewPanel")).toBeTruthy();
  });

  it("gates Meal Prep for guests with the lock banner", async () => {
    mockAuth.user = { ...guest };
    const { getByLabelText, getByText } = render(<HomeScreen />);
    await waitFor(() => expect(mockStorage.getCalorieGoal).toHaveBeenCalled());
    fireEvent.press(getByLabelText("Meal Prep"));
    expect(getByText("Meal Prep is a member feature")).toBeTruthy();
  });

  it("adds a food through the panel", async () => {
    const { getByLabelText } = render(<HomeScreen />);
    await waitFor(() => expect(mockStorage.getCalorieGoal).toHaveBeenCalled());
    await act(async () => {
      fireEvent.press(getByLabelText("add-food"));
    });
    expect(mockStorage.addEntry).toHaveBeenCalledTimes(1);
  });

  it("shows the guest 'Create account' chip and navigates to signup", async () => {
    mockAuth.user = { ...guest };
    const { getByLabelText } = render(<HomeScreen />);
    await waitFor(() => expect(mockStorage.getCalorieGoal).toHaveBeenCalled());
    fireEvent.press(getByLabelText("Create an account"));
    expect(router.push).toHaveBeenCalledWith("/auth/signup");
  });

  it("creates and deletes custom foods through the panel", async () => {
    mockStorage.createFood.mockResolvedValue(undefined);
    mockStorage.deleteFood.mockResolvedValue(undefined);
    const { getByLabelText } = render(<HomeScreen />);
    await waitFor(() => expect(mockStorage.getCalorieGoal).toHaveBeenCalled());

    await act(async () => {
      fireEvent.press(getByLabelText("create-food"));
    });
    expect(mockStorage.createFood).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.press(getByLabelText("delete-food"));
    });
    expect(mockStorage.deleteFood).toHaveBeenCalledWith("f1");
  });

  it("updates, removes, and clears entries via the meal log", async () => {
    mockStorage.getLog.mockResolvedValue([
      {
        entryId: "e1",
        logDate: "2026-06-20",
        food: FOOD,
        unit: "serving",
        amount: 1,
        category: "snack",
        addedAt: "2026-06-20T10:00:00.000Z",
      },
    ]);
    mockStorage.updateEntry.mockResolvedValue(undefined);
    mockStorage.removeEntry.mockResolvedValue(undefined);
    mockStorage.clearDay.mockResolvedValue(undefined);

    const { getByLabelText, getAllByLabelText } = render(<HomeScreen />);
    await waitFor(() => expect(mockStorage.getLog).toHaveBeenCalled());

    // Change amount (QuantityControl inside the real MealLog).
    await act(async () => {
      fireEvent.changeText(getByLabelText("Amount for Apple"), "3");
    });
    expect(mockStorage.updateEntry).toHaveBeenCalled();

    // Move to a different category.
    await act(async () => {
      fireEvent.press(getAllByLabelText("Move to Dinner")[0]);
    });
    expect(mockStorage.updateEntry).toHaveBeenCalled();

    // Remove the entry.
    await act(async () => {
      fireEvent.press(getByLabelText("Remove Apple from log"));
    });
    expect(mockStorage.removeEntry).toHaveBeenCalledWith("e1");

    // Clear the whole day.
    await act(async () => {
      fireEvent.press(getByLabelText("Clear all entries for this day"));
    });
    expect(mockStorage.clearDay).toHaveBeenCalled();
  });
});
