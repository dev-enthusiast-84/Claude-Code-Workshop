/**
 * Local notification scheduler. Asserts syncReminders cancels everything then
 * schedules exactly the reminders core expands, with the correct daily/weekly
 * trigger shape (incl. expo's 1=Sunday weekday mapping) and quiet-hours
 * exclusion. expo-notifications is mocked in jest.setup.ts.
 */
import * as Notifications from "expo-notifications";
import {
  mergeReminderSettings,
  expandScheduledReminders,
  type ReminderSettings,
} from "@calorie/core";
import {
  syncReminders,
  requestReminderPermissions,
} from "../notifications";

const scheduleMock = Notifications.scheduleNotificationAsync as jest.Mock;
const cancelMock =
  Notifications.cancelAllScheduledNotificationsAsync as jest.Mock;
const getPermsMock = Notifications.getPermissionsAsync as jest.Mock;
const reqPermsMock = Notifications.requestPermissionsAsync as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  scheduleMock.mockResolvedValue("notif-id");
  cancelMock.mockResolvedValue(undefined);
  getPermsMock.mockResolvedValue({ granted: true, canAskAgain: true });
  reqPermsMock.mockResolvedValue({ granted: true, canAskAgain: true });
});

describe("syncReminders", () => {
  it("cancels all and schedules nothing when disabled", async () => {
    await syncReminders(mergeReminderSettings({ enabled: false }));
    expect(cancelMock).toHaveBeenCalledTimes(1);
    expect(scheduleMock).not.toHaveBeenCalled();
  });

  it("schedules exactly the reminders core expands", async () => {
    const settings: ReminderSettings = mergeReminderSettings({
      enabled: true,
      water: { enabled: false, startHour: 9, endHour: 21, everyHours: 3 },
      weeklySummary: { enabled: false, weekday: 0, hour: 18, minute: 0 },
      quietHours: { enabled: false, startHour: 22, endHour: 7 },
    });
    const expected = expandScheduledReminders(settings);

    await syncReminders(settings);

    expect(cancelMock).toHaveBeenCalledTimes(1);
    expect(scheduleMock).toHaveBeenCalledTimes(expected.length);
    // Default meals + dailyRecap are enabled.
    expect(expected.length).toBeGreaterThan(0);
  });

  it("maps a weekly reminder to expo weekday (1=Sunday) and daily shape", async () => {
    const settings = mergeReminderSettings({
      enabled: true,
      breakfast: { enabled: true, hour: 8, minute: 0 },
      lunch: { enabled: false, hour: 12, minute: 30 },
      dinner: { enabled: false, hour: 19, minute: 0 },
      dailyRecap: { enabled: false, hour: 21, minute: 0 },
      water: { enabled: false, startHour: 9, endHour: 21, everyHours: 3 },
      weeklySummary: { enabled: true, weekday: 0, hour: 18, minute: 0 }, // Sunday
      quietHours: { enabled: false, startHour: 22, endHour: 7 },
    });

    await syncReminders(settings);

    const triggers = scheduleMock.mock.calls.map((c) => c[0].trigger);
    // The daily breakfast trigger.
    expect(triggers).toContainEqual({ hour: 8, minute: 0, repeats: true });
    // The weekly trigger: core weekday 0 (Sunday) -> expo weekday 1.
    expect(triggers).toContainEqual({
      weekday: 1,
      hour: 18,
      minute: 0,
      repeats: true,
    });
  });

  it("excludes reminders that fall inside quiet hours (via core)", async () => {
    // Quiet hours 20:00-08:00 should drop the 21:00 daily recap and 8:00
    // breakfast; lunch at 12:30 survives.
    const settings = mergeReminderSettings({
      enabled: true,
      breakfast: { enabled: true, hour: 8, minute: 0 },
      lunch: { enabled: true, hour: 12, minute: 30 },
      dinner: { enabled: false, hour: 19, minute: 0 },
      dailyRecap: { enabled: true, hour: 21, minute: 0 },
      water: { enabled: false, startHour: 9, endHour: 21, everyHours: 3 },
      weeklySummary: { enabled: false, weekday: 0, hour: 18, minute: 0 },
      quietHours: { enabled: true, startHour: 20, endHour: 9 },
    });

    await syncReminders(settings);

    const triggers = scheduleMock.mock.calls.map((c) => c[0].trigger);
    // Only the lunch reminder remains.
    expect(triggers).toEqual([{ hour: 12, minute: 30, repeats: true }]);
  });

  it("passes title/body content to scheduleNotificationAsync", async () => {
    const settings = mergeReminderSettings({
      enabled: true,
      breakfast: { enabled: true, hour: 8, minute: 0 },
      lunch: { enabled: false, hour: 12, minute: 30 },
      dinner: { enabled: false, hour: 19, minute: 0 },
      dailyRecap: { enabled: false, hour: 21, minute: 0 },
      water: { enabled: false, startHour: 9, endHour: 21, everyHours: 3 },
      weeklySummary: { enabled: false, weekday: 0, hour: 18, minute: 0 },
      quietHours: { enabled: false, startHour: 22, endHour: 7 },
    });

    await syncReminders(settings);

    expect(scheduleMock).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.objectContaining({
          title: expect.any(String),
          body: expect.any(String),
        }),
      })
    );
  });

  it("swallows scheduling errors", async () => {
    scheduleMock.mockRejectedValueOnce(new Error("boom"));
    await expect(
      syncReminders(mergeReminderSettings({ enabled: true }))
    ).resolves.toBeUndefined();
  });
});

describe("requestReminderPermissions", () => {
  it("returns true immediately when already granted", async () => {
    getPermsMock.mockResolvedValue({ granted: true, canAskAgain: true });
    await expect(requestReminderPermissions()).resolves.toBe(true);
    expect(reqPermsMock).not.toHaveBeenCalled();
  });

  it("requests when undecided and reflects the result", async () => {
    getPermsMock.mockResolvedValue({ granted: false, canAskAgain: true });
    reqPermsMock.mockResolvedValue({ granted: true });
    await expect(requestReminderPermissions()).resolves.toBe(true);
    expect(reqPermsMock).toHaveBeenCalledTimes(1);
  });

  it("does not re-prompt when the user previously denied", async () => {
    getPermsMock.mockResolvedValue({ granted: false, canAskAgain: false });
    await expect(requestReminderPermissions()).resolves.toBe(false);
    expect(reqPermsMock).not.toHaveBeenCalled();
  });

  it("returns false if the API throws", async () => {
    getPermsMock.mockRejectedValueOnce(new Error("nope"));
    await expect(requestReminderPermissions()).resolves.toBe(false);
  });
});
