/**
 * Settings screen, premium branches: macro-target save/reset, default-meal
 * selection, and applying a BMI-derived goal — all via updateProfile + refresh.
 */
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import type { PublicUser } from "@calorie/core";
import SettingsScreen from "../settings";

const mockUpdateProfile = jest.fn().mockResolvedValue(undefined);
jest.mock("@/lib/nativeStorage", () => ({
  nativeStorage: { updateProfile: (...a: unknown[]) => mockUpdateProfile(...a) },
}));

const mockAuth: { user: PublicUser | null; refreshUser: jest.Mock } = {
  user: null,
  refreshUser: jest.fn().mockResolvedValue(undefined),
};
jest.mock("@/lib/AuthContext", () => ({ useAuth: () => mockAuth }));

const member: PublicUser = {
  id: "u1",
  email: "a@b.com",
  name: "Ada",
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

describe("SettingsScreen premium prefs", () => {
  it("saves custom macro targets", async () => {
    const { getByLabelText, getByText } = render(<SettingsScreen />);
    fireEvent.changeText(getByLabelText("Protein target in grams"), "150");
    fireEvent.changeText(getByLabelText("Carbs target in grams"), "200");
    fireEvent.changeText(getByLabelText("Fat target in grams"), "60");
    fireEvent.press(getByText("Save targets"));
    await waitFor(() =>
      expect(mockUpdateProfile).toHaveBeenCalledWith({
        proteinTargetG: 150,
        carbsTargetG: 200,
        fatTargetG: 60,
      })
    );
  });

  it("resets macro targets to defaults when custom targets exist", async () => {
    mockAuth.user = { ...member, proteinTargetG: 150 };
    const { getByText } = render(<SettingsScreen />);
    fireEvent.press(getByText("Use defaults"));
    await waitFor(() =>
      expect(mockUpdateProfile).toHaveBeenCalledWith({
        proteinTargetG: 0,
        carbsTargetG: 0,
        fatTargetG: 0,
      })
    );
  });

  it("sets a default meal category", async () => {
    const { getByText } = render(<SettingsScreen />);
    fireEvent.press(getByText(/Breakfast/));
    await waitFor(() =>
      expect(mockUpdateProfile).toHaveBeenCalledWith({
        defaultMealCategory: "breakfast",
      })
    );
  });

  it("applies a goal from the BMI calculator", async () => {
    const { getByLabelText, getByText } = render(<SettingsScreen />);
    fireEvent.changeText(getByLabelText("Height"), "175");
    fireEvent.changeText(getByLabelText("Weight"), "72");
    fireEvent.press(getByText("Set goal from BMI"));
    await waitFor(() =>
      expect(mockUpdateProfile).toHaveBeenCalledWith(
        expect.objectContaining({ heightCm: 175, weightKg: 72 })
      )
    );
  });

  it("locks macro targets for guests", () => {
    mockAuth.user = { ...member, provider: "guest", name: undefined };
    const { getByText } = render(<SettingsScreen />);
    expect(
      getByText("Custom macro targets are a member feature")
    ).toBeTruthy();
  });
});
