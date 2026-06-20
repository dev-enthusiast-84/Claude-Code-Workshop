import * as Notifications from "expo-notifications";
import {
  expandScheduledReminders,
  type ReminderSettings,
} from "@calorie/core";

/**
 * Local (no-server) scheduled notifications for Phase 1 reminders.
 *
 * The shared core (`expandScheduledReminders`) turns the user's reminder
 * settings into concrete, quiet-hours-filtered `ScheduledReminder`s. This
 * module is the thin mobile-only bridge that maps each of those onto an
 * `expo-notifications` calendar trigger and (re)schedules them on the device.
 *
 * Delivery only actually happens on a device/simulator with notification
 * permission granted; under tests the whole `expo-notifications` surface is
 * mocked (see `jest.setup.ts`).
 */

// Foreground presentation: show the alert (and play sound) even when the app is
// open, so meal/water reminders aren't silently swallowed.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Ensure we have permission to post local notifications, requesting it if it
 * hasn't been decided yet. Returns whether notifications are ultimately allowed.
 */
export async function requestReminderPermissions(): Promise<boolean> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    // Only re-prompt when the user hasn't explicitly denied (iOS won't show the
    // sheet twice anyway; this keeps Android behavior sane too).
    if (current.canAskAgain === false) return false;
    const requested = await Notifications.requestPermissionsAsync();
    return !!requested.granted;
  } catch {
    return false;
  }
}

/**
 * Reconcile the device's scheduled notifications with the user's settings.
 *
 * Strategy is "cancel all, then reschedule": it's simple, idempotent, and the
 * reminder volume is tiny (a handful per day). When reminders are disabled we
 * just clear everything.
 */
export async function syncReminders(settings: ReminderSettings): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!settings.enabled) return;

    for (const r of expandScheduledReminders(settings)) {
      const trigger =
        r.repeats === "weekly"
          ? {
              // expo weekdays are 1=Sunday..7=Saturday; core uses 0=Sunday.
              weekday: (r.weekday ?? 0) + 1,
              hour: r.hour,
              minute: r.minute,
              repeats: true as const,
            }
          : { hour: r.hour, minute: r.minute, repeats: true as const };

      await Notifications.scheduleNotificationAsync({
        content: { title: r.title, body: r.body },
        trigger,
      });
    }
  } catch {
    // Scheduling can fail if permission was revoked or the native module is
    // unavailable; reminders are best-effort, so fail quietly.
  }
}
