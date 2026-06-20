/**
 * Settings screen: the metric/imperial unit toggle calls updateProfile and
 * refreshes the user; the BMI calculator is premium-gated for guests.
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
jest.mock("@/lib/AuthContext", () => ({
  useAuth: () => mockAuth,
}));

const baseUser: PublicUser = {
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
  mockAuth.user = { ...baseUser };
});

describe("SettingsScreen", () => {
  it("switches units via updateProfile and refreshes the user", async () => {
    const { getByLabelText } = render(<SettingsScreen />);

    fireEvent.press(getByLabelText("Imperial (lb/in)"));

    await waitFor(() =>
      expect(mockUpdateProfile).toHaveBeenCalledWith({ unitSystem: "imperial" })
    );
    expect(mockAuth.refreshUser).toHaveBeenCalledTimes(1);
  });

  it("does nothing when re-selecting the current unit system", async () => {
    const { getByLabelText } = render(<SettingsScreen />);
    fireEvent.press(getByLabelText("Metric (kg/cm)"));
    // No write for a no-op selection.
    await waitFor(() => expect(mockUpdateProfile).not.toHaveBeenCalled());
  });

  it("shows account info and the BMI calculator for a full account", () => {
    const { getByText } = render(<SettingsScreen />);
    expect(getByText("a@b.com")).toBeTruthy();
    expect(getByText("BMI calculator")).toBeTruthy();
  });

  it("locks the BMI calculator for guests", () => {
    mockAuth.user = { ...baseUser, provider: "guest", name: undefined };
    const { getByText, queryByText } = render(<SettingsScreen />);
    expect(getByText("The BMI calculator is a member feature")).toBeTruthy();
    expect(queryByText("BMI calculator")).toBeNull();
  });
});
