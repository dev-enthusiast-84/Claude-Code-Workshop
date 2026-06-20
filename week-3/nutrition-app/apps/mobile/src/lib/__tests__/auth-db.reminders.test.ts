/**
 * Reminder-settings persistence: drives the `reminder_settings` JSON column
 * through nativeStorage.updateProfile (write) and getProfile / mapUser (read),
 * asserting a faithful round-trip and a sensible default for a fresh user.
 */
jest.mock("../db");

import {
  DEFAULT_REMINDER_SETTINGS,
  mergeReminderSettings,
} from "@calorie/core";
import { nativeStorage } from "../nativeStorage";
import { continueAsGuest, logout } from "../authStore";
import { __resetDb } from "../dbTestUtils";

beforeEach(async () => {
  __resetDb();
  await logout();
  await continueAsGuest();
});

describe("reminderSettings persistence", () => {
  it("defaults to DEFAULT_REMINDER_SETTINGS for a fresh user", async () => {
    const profile = await nativeStorage.getProfile!();
    expect(profile.reminderSettings).toEqual(DEFAULT_REMINDER_SETTINGS);
  });

  it("round-trips a full reminder settings object", async () => {
    const next = mergeReminderSettings({
      enabled: true,
      breakfast: { enabled: true, hour: 7, minute: 15 },
      water: { enabled: true, startHour: 9, endHour: 18, everyHours: 2 },
      weeklySummary: { enabled: true, weekday: 3, hour: 17, minute: 30 },
      quietHours: { enabled: false, startHour: 22, endHour: 7 },
    });

    const updated = await nativeStorage.updateProfile!({ reminderSettings: next });
    expect(updated.reminderSettings).toEqual(next);

    // Re-read confirms persistence + JSON parse on the way out.
    const reread = await nativeStorage.getProfile!();
    expect(reread.reminderSettings).toEqual(next);
    expect(reread.reminderSettings?.enabled).toBe(true);
    expect(reread.reminderSettings?.breakfast.hour).toBe(7);
    expect(reread.reminderSettings?.weeklySummary.weekday).toBe(3);
  });

  it("preserves reminderSettings when updating an unrelated field", async () => {
    const next = mergeReminderSettings({ enabled: true });
    await nativeStorage.updateProfile!({ reminderSettings: next });

    // A patch that does not touch reminderSettings must not clobber it.
    await nativeStorage.updateProfile!({ dailyCalorieGoal: 2200 });
    const reread = await nativeStorage.getProfile!();
    expect(reread.reminderSettings?.enabled).toBe(true);
  });
});
