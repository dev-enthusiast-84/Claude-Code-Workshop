import { describe, it, expect } from "vitest";
import {
  DEFAULT_REMINDER_SETTINGS,
  mergeReminderSettings,
  parseReminderSettings,
  reminderContent,
  isWithinQuietHours,
  expandScheduledReminders,
  dueInAppReminders,
  nextOccurrence,
  type ReminderSettings,
} from "../reminders";

function on(overrides: Partial<ReminderSettings> = {}): ReminderSettings {
  return mergeReminderSettings({ enabled: true, ...overrides });
}

describe("merge/parse reminder settings", () => {
  it("fills defaults for missing fields", () => {
    const m = mergeReminderSettings({ enabled: true, breakfast: { enabled: false, hour: 9, minute: 15 } });
    expect(m.enabled).toBe(true);
    expect(m.breakfast).toEqual({ enabled: false, hour: 9, minute: 15 });
    expect(m.lunch).toEqual(DEFAULT_REMINDER_SETTINGS.lunch);
  });
  it("parse handles null + bad JSON safely", () => {
    expect(parseReminderSettings(null)).toEqual(DEFAULT_REMINDER_SETTINGS);
    expect(parseReminderSettings("{not json")).toEqual(DEFAULT_REMINDER_SETTINGS);
    expect(parseReminderSettings(JSON.stringify({ enabled: true })).enabled).toBe(true);
  });
});

describe("reminderContent", () => {
  it("has copy for every kind", () => {
    for (const k of ["breakfast", "lunch", "dinner", "water", "dailyRecap", "weeklySummary"] as const) {
      const c = reminderContent(k);
      expect(c.title.length).toBeGreaterThan(0);
      expect(c.body.length).toBeGreaterThan(0);
    }
  });
});

describe("isWithinQuietHours", () => {
  const overnight = { enabled: true, startHour: 22, endHour: 7 };
  it("overnight wrap window", () => {
    expect(isWithinQuietHours(23, 0, overnight)).toBe(true);
    expect(isWithinQuietHours(3, 0, overnight)).toBe(true);
    expect(isWithinQuietHours(12, 0, overnight)).toBe(false);
  });
  it("same-day window", () => {
    const day = { enabled: true, startHour: 9, endHour: 17 };
    expect(isWithinQuietHours(12, 0, day)).toBe(true);
    expect(isWithinQuietHours(8, 0, day)).toBe(false);
  });
  it("disabled or empty window → never quiet", () => {
    expect(isWithinQuietHours(23, 0, { enabled: false, startHour: 22, endHour: 7 })).toBe(false);
    expect(isWithinQuietHours(5, 0, { enabled: true, startHour: 6, endHour: 6 })).toBe(false);
  });
});

describe("expandScheduledReminders", () => {
  it("returns nothing when master switch is off", () => {
    expect(expandScheduledReminders(DEFAULT_REMINDER_SETTINGS)).toEqual([]);
  });
  it("expands enabled daily meals + recap", () => {
    const r = expandScheduledReminders(on({ water: { enabled: false, startHour: 9, endHour: 21, everyHours: 3 } }));
    const kinds = r.map((x) => x.kind);
    expect(kinds).toContain("breakfast");
    expect(kinds).toContain("lunch");
    expect(kinds).toContain("dinner");
    expect(kinds).toContain("dailyRecap");
    expect(r.every((x) => x.repeats === "daily")).toBe(true);
  });
  it("expands water into a series across the window", () => {
    const r = expandScheduledReminders(
      on({ water: { enabled: true, startHour: 9, endHour: 21, everyHours: 3 } })
    );
    const water = r.filter((x) => x.kind === "water");
    expect(water.length).toBeGreaterThanOrEqual(4); // 9,12,15,18,21
  });
  it("drops reminders inside quiet hours", () => {
    const r = expandScheduledReminders(
      on({
        dailyRecap: { enabled: true, hour: 23, minute: 0 },
        quietHours: { enabled: true, startHour: 22, endHour: 7 },
      })
    );
    expect(r.find((x) => x.kind === "dailyRecap")).toBeUndefined();
  });
  it("includes a weekly reminder with weekday", () => {
    const r = expandScheduledReminders(
      on({ weeklySummary: { enabled: true, weekday: 0, hour: 18, minute: 0 } })
    );
    const w = r.find((x) => x.kind === "weeklySummary");
    expect(w?.repeats).toBe("weekly");
    expect(w?.weekday).toBe(0);
  });
});

describe("dueInAppReminders", () => {
  const base = on();
  it("null when disabled", () => {
    expect(dueInAppReminders(DEFAULT_REMINDER_SETTINGS, { now: new Date(), loggedToday: [] })).toBeNull();
  });
  it("flags an overdue, unlogged meal", () => {
    const now = new Date(2026, 5, 20, 13, 0); // 13:00, after lunch (12:30)
    const due = dueInAppReminders(base, { now, loggedToday: ["breakfast"] });
    expect(due?.kind).toBe("lunch");
  });
  it("does not flag a logged meal", () => {
    const now = new Date(2026, 5, 20, 13, 0);
    const due = dueInAppReminders(base, { now, loggedToday: ["breakfast", "lunch"] });
    expect(due).toBeNull();
  });
  it("respects quiet hours", () => {
    const now = new Date(2026, 5, 20, 23, 30);
    expect(dueInAppReminders(base, { now, loggedToday: [] })).toBeNull();
  });
});

describe("nextOccurrence", () => {
  it("returns today if time is later, else tomorrow", () => {
    const from = new Date(2026, 5, 20, 10, 0);
    expect(nextOccurrence(18, 0, from).getDate()).toBe(20);
    expect(nextOccurrence(8, 0, from).getDate()).toBe(21);
  });
});
