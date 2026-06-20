import type { MealCategory } from "./types";

/**
 * Shared, platform-agnostic reminder logic (Phase 1).
 *
 * Pure functions + types only — no scheduling side effects. Each platform owns
 * delivery: mobile schedules local notifications from `expandScheduledReminders`
 * (via `expo-notifications`); web shows in-app banners from `dueInAppReminders`
 * and can email digests. Settings persist per-user as JSON (`reminder_settings`).
 */

export type ReminderKind =
  | "breakfast"
  | "lunch"
  | "dinner"
  | "water"
  | "dailyRecap"
  | "weeklySummary";

export interface TimePref {
  enabled: boolean;
  /** 0–23 */
  hour: number;
  /** 0–59 */
  minute: number;
}

export interface WaterPref {
  enabled: boolean;
  /** Inclusive window in which to remind, e.g. 8:00–22:00. */
  startHour: number;
  endHour: number;
  /** Remind every N hours within the window. */
  everyHours: number;
}

export interface WeeklyPref {
  enabled: boolean;
  /** 0 = Sunday … 6 = Saturday. */
  weekday: number;
  hour: number;
  minute: number;
}

export interface QuietHours {
  enabled: boolean;
  /** Window during which reminders are suppressed (supports overnight wrap). */
  startHour: number;
  endHour: number;
}

export interface EmailDigestPref {
  daily: boolean;
  weekly: boolean;
}

export interface ReminderSettings {
  /** Master switch — when false, nothing is scheduled/shown. */
  enabled: boolean;
  breakfast: TimePref;
  lunch: TimePref;
  dinner: TimePref;
  water: WaterPref;
  dailyRecap: TimePref;
  weeklySummary: WeeklyPref;
  quietHours: QuietHours;
  emailDigest: EmailDigestPref;
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: false, // opt-in: off until the user turns reminders on
  breakfast: { enabled: true, hour: 8, minute: 0 },
  lunch: { enabled: true, hour: 12, minute: 30 },
  dinner: { enabled: true, hour: 19, minute: 0 },
  water: { enabled: false, startHour: 9, endHour: 21, everyHours: 3 },
  dailyRecap: { enabled: true, hour: 21, minute: 0 },
  weeklySummary: { enabled: false, weekday: 0, hour: 18, minute: 0 },
  quietHours: { enabled: true, startHour: 22, endHour: 7 },
  emailDigest: { daily: false, weekly: false },
};

/** Deep-merge stored (possibly partial/old) settings onto the defaults. */
export function mergeReminderSettings(
  partial: Partial<ReminderSettings> | null | undefined
): ReminderSettings {
  const d = DEFAULT_REMINDER_SETTINGS;
  const p = partial ?? {};
  return {
    enabled: p.enabled ?? d.enabled,
    breakfast: { ...d.breakfast, ...p.breakfast },
    lunch: { ...d.lunch, ...p.lunch },
    dinner: { ...d.dinner, ...p.dinner },
    water: { ...d.water, ...p.water },
    dailyRecap: { ...d.dailyRecap, ...p.dailyRecap },
    weeklySummary: { ...d.weeklySummary, ...p.weeklySummary },
    quietHours: { ...d.quietHours, ...p.quietHours },
    emailDigest: { ...d.emailDigest, ...p.emailDigest },
  };
}

/** Parse a JSON string of reminder settings, falling back to defaults safely. */
export function parseReminderSettings(json: string | null | undefined): ReminderSettings {
  if (!json) return DEFAULT_REMINDER_SETTINGS;
  try {
    return mergeReminderSettings(JSON.parse(json) as Partial<ReminderSettings>);
  } catch {
    return DEFAULT_REMINDER_SETTINGS;
  }
}

export interface ReminderContent {
  title: string;
  body: string;
}

/** Notification copy for a reminder kind. */
export function reminderContent(kind: ReminderKind): ReminderContent {
  switch (kind) {
    case "breakfast":
      return { title: "Breakfast time 🌅", body: "Log your breakfast to start the day on track." };
    case "lunch":
      return { title: "Lunch break 🥗", body: "Don't forget to log your lunch." };
    case "dinner":
      return { title: "Dinner time 🍽️", body: "Log your dinner before you wind down." };
    case "water":
      return { title: "Hydrate 💧", body: "Time for a glass of water." };
    case "dailyRecap":
      return { title: "Daily recap 📊", body: "See how today went and close out your log." };
    case "weeklySummary":
      return { title: "Your week in review 📈", body: "Check your weekly nutrition summary." };
  }
}

/** True if hour:minute falls inside the quiet-hours window (overnight-aware). */
export function isWithinQuietHours(hour: number, minute: number, quiet: QuietHours): boolean {
  if (!quiet.enabled) return false;
  const t = hour * 60 + minute;
  const start = quiet.startHour * 60;
  const end = quiet.endHour * 60;
  if (start === end) return false;
  if (start < end) return t >= start && t < end; // same-day window
  return t >= start || t < end; // overnight wrap (e.g. 22:00–07:00)
}

export interface ScheduledReminder {
  /** Stable id per kind/time so the platform can de-dupe / replace. */
  id: string;
  kind: ReminderKind;
  title: string;
  body: string;
  hour: number;
  minute: number;
  /** Present for weekly reminders (0 = Sunday). */
  weekday?: number;
  repeats: "daily" | "weekly";
}

function withinQuiet(s: ReminderSettings, hour: number, minute: number): boolean {
  return isWithinQuietHours(hour, minute, s.quietHours);
}

/**
 * Expand enabled settings into concrete reminders for LOCAL scheduling (mobile).
 * Reminders that land inside quiet hours are dropped.
 */
export function expandScheduledReminders(settings: ReminderSettings): ScheduledReminder[] {
  if (!settings.enabled) return [];
  const out: ScheduledReminder[] = [];
  const addDaily = (kind: ReminderKind, t: TimePref) => {
    if (!t.enabled || withinQuiet(settings, t.hour, t.minute)) return;
    const c = reminderContent(kind);
    out.push({ id: `${kind}`, kind, ...c, hour: t.hour, minute: t.minute, repeats: "daily" });
  };

  addDaily("breakfast", settings.breakfast);
  addDaily("lunch", settings.lunch);
  addDaily("dinner", settings.dinner);
  addDaily("dailyRecap", settings.dailyRecap);

  if (settings.water.enabled) {
    const { startHour, endHour, everyHours } = settings.water;
    const step = Math.max(1, Math.floor(everyHours));
    for (let h = startHour; h <= endHour; h += step) {
      if (withinQuiet(settings, h, 0)) continue;
      const c = reminderContent("water");
      out.push({ id: `water-${h}`, kind: "water", ...c, hour: h, minute: 0, repeats: "daily" });
    }
  }

  const w = settings.weeklySummary;
  if (w.enabled && !withinQuiet(settings, w.hour, w.minute)) {
    const c = reminderContent("weeklySummary");
    out.push({
      id: "weeklySummary",
      kind: "weeklySummary",
      ...c,
      hour: w.hour,
      minute: w.minute,
      weekday: w.weekday,
      repeats: "weekly",
    });
  }

  return out;
}

export interface DueContext {
  now: Date;
  /** Meal categories already logged today (so we don't nag for logged meals). */
  loggedToday: MealCategory[];
}

/**
 * Which reminders are "due" right now for IN-APP banners (web). A meal reminder
 * is due if its time has passed today, the meal isn't logged yet, and we're not
 * in quiet hours. Returns at most one (the most overdue) to avoid banner spam.
 */
export function dueInAppReminders(
  settings: ReminderSettings,
  ctx: DueContext
): ScheduledReminder | null {
  if (!settings.enabled) return null;
  const now = ctx.now;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  if (withinQuiet(settings, now.getHours(), now.getMinutes())) return null;
  const logged = new Set(ctx.loggedToday);

  const meals: { kind: ReminderKind; cat: MealCategory; t: TimePref }[] = [
    { kind: "breakfast", cat: "breakfast", t: settings.breakfast },
    { kind: "lunch", cat: "lunch", t: settings.lunch },
    { kind: "dinner", cat: "dinner", t: settings.dinner },
  ];

  let best: { overdue: number; r: ScheduledReminder } | null = null;
  for (const m of meals) {
    if (!m.t.enabled || logged.has(m.cat)) continue;
    const tMin = m.t.hour * 60 + m.t.minute;
    const overdue = nowMin - tMin;
    if (overdue >= 0 && overdue <= 240) {
      // within 4h after the meal time
      if (!best || overdue < best.overdue) {
        const c = reminderContent(m.kind);
        best = {
          overdue,
          r: { id: m.kind, kind: m.kind, ...c, hour: m.t.hour, minute: m.t.minute, repeats: "daily" },
        };
      }
    }
  }
  return best?.r ?? null;
}

/** The next Date at hour:minute on/after `from` (used for email digest scheduling). */
export function nextOccurrence(hour: number, minute: number, from: Date = new Date()): Date {
  const d = new Date(from);
  d.setSeconds(0, 0);
  d.setHours(hour, minute, 0, 0);
  if (d.getTime() <= from.getTime()) d.setDate(d.getDate() + 1);
  return d;
}
