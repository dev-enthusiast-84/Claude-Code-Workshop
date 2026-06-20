/**
 * Reminders screen: the master toggle requests permission and persists, and
 * per-meal toggles persist via nativeStorage + re-sync local schedules.
 * nativeStorage, AuthContext, and the notifications module are all mocked.
 */
import { render, fireEvent, waitFor, act } from "@testing-library/react-native";
import type { PublicUser } from "@calorie/core";
import { DEFAULT_REMINDER_SETTINGS } from "@calorie/core";
import RemindersScreen from "../reminders";

const mockUpdateProfile = jest.fn().mockResolvedValue(undefined);
jest.mock("@/lib/nativeStorage", () => ({
  nativeStorage: { updateProfile: (...a: unknown[]) => mockUpdateProfile(...a) },
}));

const mockSync = jest.fn().mockResolvedValue(undefined);
const mockRequestPerms = jest.fn().mockResolvedValue(true);
jest.mock("@/lib/notifications", () => ({
  syncReminders: (...a: unknown[]) => mockSync(...a),
  requestReminderPermissions: (...a: unknown[]) => mockRequestPerms(...a),
}));

const mockAuth: { user: PublicUser | null; refreshUser: jest.Mock } = {
  user: null,
  refreshUser: jest.fn().mockResolvedValue(undefined),
};
jest.mock("@/lib/AuthContext", () => ({ useAuth: () => mockAuth }));

const baseUser: PublicUser = {
  id: "u1",
  email: "a@b.com",
  name: "Ada",
  provider: "email",
  emailVerified: true,
  dailyCalorieGoal: 2000,
  unitSystem: "metric",
  reminderSettings: DEFAULT_REMINDER_SETTINGS,
  createdAt: "2026-01-01T00:00:00.000Z",
};

beforeEach(() => {
  jest.clearAllMocks();
  mockRequestPerms.mockResolvedValue(true);
  mockAuth.user = { ...baseUser, reminderSettings: DEFAULT_REMINDER_SETTINGS };
});

describe("RemindersScreen", () => {
  it("enabling reminders requests permission and persists + syncs", async () => {
    const { getByLabelText } = render(<RemindersScreen />);

    await act(async () => {
      fireEvent(getByLabelText("Toggle Reminders"), "valueChange", true);
    });

    expect(mockRequestPerms).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(mockUpdateProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          reminderSettings: expect.objectContaining({ enabled: true }),
        })
      )
    );
    expect(mockAuth.refreshUser).toHaveBeenCalled();
    expect(mockSync).toHaveBeenCalledWith(
      expect.objectContaining({ enabled: true })
    );
  });

  it("does not enable when permission is denied", async () => {
    mockRequestPerms.mockResolvedValue(false);
    const { getByLabelText, getByText } = render(<RemindersScreen />);

    await act(async () => {
      fireEvent(getByLabelText("Toggle Reminders"), "valueChange", true);
    });

    expect(mockRequestPerms).toHaveBeenCalledTimes(1);
    expect(mockUpdateProfile).not.toHaveBeenCalled();
    expect(getByText(/Notifications are turned off/)).toBeTruthy();
  });

  it("a per-meal toggle persists and re-syncs when reminders are on", async () => {
    mockAuth.user = {
      ...baseUser,
      reminderSettings: { ...DEFAULT_REMINDER_SETTINGS, enabled: true },
    };
    const { getByLabelText } = render(<RemindersScreen />);

    // Breakfast defaults to enabled; turning it off should persist.
    await act(async () => {
      fireEvent(getByLabelText("Toggle Breakfast"), "valueChange", false);
    });

    await waitFor(() =>
      expect(mockUpdateProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          reminderSettings: expect.objectContaining({
            breakfast: expect.objectContaining({ enabled: false }),
          }),
        })
      )
    );
    expect(mockSync).toHaveBeenCalled();
  });

  it("hides the detail sections until reminders are enabled", () => {
    const { queryByText, getByText } = render(<RemindersScreen />);
    expect(getByText(/Turn on reminders to choose/)).toBeTruthy();
    expect(queryByText("Quiet hours")).toBeNull();
  });
});
