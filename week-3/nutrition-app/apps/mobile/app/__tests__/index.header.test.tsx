/**
 * Home screen header (AccountControl): rendered by invoking the Stack.Screen
 * `headerRight` option. Covers the email display (members), the guest "Exit"
 * label, settings navigation, and logout — the header isn't mounted by the
 * default Stack.Screen stub, so this file renders the option output directly.
 */
import { render, fireEvent, waitFor, act } from "@testing-library/react-native";
import type { PublicUser } from "@calorie/core";

// Stack.Screen renders the headerRight() option so AccountControl mounts.
jest.mock("expo-router", () => {
  const React = require("react");
  return {
    router: { replace: jest.fn(), push: jest.fn(), back: jest.fn() },
    Stack: Object.assign(
      ({ children }: { children: React.ReactNode }) =>
        React.createElement(React.Fragment, null, children),
      {
        Screen: ({ options }: { options?: { headerRight?: () => unknown } }) =>
          options?.headerRight ? options.headerRight() : null,
      }
    ),
  };
});

jest.mock("@/lib/nativeStorage", () => ({
  nativeStorage: {
    listFoods: jest.fn().mockResolvedValue([]),
    getLog: jest.fn().mockResolvedValue([]),
    getSummary: jest.fn().mockResolvedValue([]),
    getCalorieGoal: jest.fn().mockResolvedValue(2000),
  },
}));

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

jest.mock("@/components/AddFoodPanel", () => ({ AddFoodPanel: () => null }));
jest.mock("@/components/MealPlanner", () => ({ MealPlanner: () => null }));
jest.mock("@/components/HealthView", () => ({ HealthView: () => null }));
jest.mock("@/components/MealLog", () => ({ MealLog: () => null }));
jest.mock("@/components/CalorieGoalHero", () => ({ CalorieGoalHero: () => null }));
jest.mock("@/components/DaySelector", () => ({ DaySelector: () => null }));

import HomeScreen from "../index";

const { router: mockRouter } = jest.requireMock("expo-router") as {
  router: { replace: jest.Mock; push: jest.Mock; back: jest.Mock };
};

const member: PublicUser = {
  id: "u1",
  email: "member@b.com",
  provider: "email",
  emailVerified: true,
  dailyCalorieGoal: 2000,
  unitSystem: "metric",
  createdAt: "2026-01-01T00:00:00.000Z",
};

beforeEach(() => {
  jest.clearAllMocks();
  mockAuth.user = { ...member };
});

describe("HomeScreen header (AccountControl)", () => {
  it("shows the email + Log out for members and navigates", async () => {
    const { getByText, getByLabelText } = render(<HomeScreen />);
    await waitFor(() => expect(getByText("member@b.com")).toBeTruthy());

    fireEvent.press(getByLabelText("Open settings"));
    expect(mockRouter.push).toHaveBeenCalledWith("/settings");

    await act(async () => {
      fireEvent.press(getByLabelText("Log out"));
    });
    expect(mockAuth.logout).toHaveBeenCalled();
    expect(mockRouter.replace).toHaveBeenCalledWith("/auth/login");
  });

  it("shows the guest 'Exit' control and hides the email", async () => {
    mockAuth.user = { ...member, provider: "guest" };
    const { getByLabelText, queryByText } = render(<HomeScreen />);
    await waitFor(() =>
      expect(getByLabelText("Exit guest session")).toBeTruthy()
    );
    expect(queryByText("member@b.com")).toBeNull();
  });
});
