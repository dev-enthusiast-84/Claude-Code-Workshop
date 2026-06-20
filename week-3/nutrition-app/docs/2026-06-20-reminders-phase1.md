---
title: 2026-06-20 — Reminders & notifications (Phase 1)
layout: default
---

# 2026-06-20 — Reminders & notifications (Phase 1)

## Summary

Shipped **Phase 1** of reminders/notifications on both platforms, chosen because it delivers real
value with **no new backend infrastructure** (a deliberate fit for our serverless-mobile,
local-first architecture). Phases 2–3 are documented in
[Notifications roadmap](./notifications-roadmap.html) for a later decision.

**Phase 1 = local scheduled notifications (mobile) + in-app banners & on-demand email digests
(web), driven by shared reminder logic + per-user settings.**

## Shared core (`@calorie/core/reminders`) — pure + tested (16 tests)
- `ReminderSettings` (master switch, per-meal times, water window, daily recap, weekly summary,
  quiet hours, email-digest opt-ins) + `DEFAULT_REMINDER_SETTINGS` (opt-in: off by default).
- `mergeReminderSettings` / `parseReminderSettings` (safe JSON load with defaults).
- `reminderContent(kind)` copy, `isWithinQuietHours` (overnight-aware),
  `expandScheduledReminders(settings)` (→ daily/weekly items for local scheduling, quiet-hours
  filtered, water expanded across its window), `dueInAppReminders(settings, ctx)` (→ the most
  overdue, unlogged meal for in-app banners), `nextOccurrence`.
- Persisted per-user as JSON in `users.reminder_settings` (schema + migration); surfaced on
  `PublicUser.reminderSettings` and `ProfilePatch.reminderSettings`.

## Mobile (`apps/mobile`) — local notifications
- `expo-notifications` added. `src/lib/notifications.ts`: `requestReminderPermissions()` +
  `syncReminders(settings)` ("cancel-all then reschedule" from `expandScheduledReminders`; daily →
  `{hour,minute,repeats}`, weekly → `{weekday: core+1, …}` mapping to Expo's 1=Sunday). Foreground
  handler set; all calls defensive (no-op if permission denied / module missing).
- `app/reminders.tsx`: a settings screen (master toggle with permission priming, per-meal +
  water + recap + weekly + quiet-hours controls; simple steppers — no datetimepicker dep). Every
  change persists via `nativeStorage.updateProfile` and re-syncs. Entry points from the header 🔔
  and Settings. `app.json` gained the `expo-notifications` plugin.

## Web (`apps/web`) — in-app banners + email digests
- `ReminderBanner` (uses `dueInAppReminders` + today's logged categories) surfaces a dismissible
  nudge with a "Log it" action.
- `digest.ts` builds daily/weekly digest HTML; `email.sendDigestEmail` reuses the existing
  nodemailer transport (dev logs). `POST /api/reminders/digest` (auth-gated) sends a daily or
  weekly digest on demand; the Settings panel adds a full Reminders section + a "Send me a test
  digest" button. (Scheduled/automatic delivery is Phase 2.)

## Decisions & rationale
- **Local-first delivery** matches the app: mobile schedules entirely on-device (works offline, no
  push servers, privacy-friendly); web reuses the in-app surface + the email transport we already
  had. Zero new infrastructure.
- **Opt-in** (master switch defaults off) + **quiet hours** + at-most-one in-app banner to avoid
  nagging.
- **Settings as JSON** keep the nested preference object simple (one column, one contract field)
  rather than a dozen new columns.
- **Shared logic in core** so web and mobile compute identical schedules/quiet-hours/content.

## Verification
- Core 222, web 411 (+ build), mobile 248 tests — **all green**; all three typecheck.
- This pass also fixed pre-existing test drift unrelated to reminders: a module-level auth
  rate-limiter cascading across `auth.test.ts` (added a `__resetRateLimits()` test hook), the
  Apple-OAuth tests (rewritten for the new RS256 JWKS signature verification with a real
  signed-token + mocked JWKS, plus a forged-token-rejected test), and a mobile `HealthView` mock
  missing `getEntriesInRange`.

## Known follow-ups (Phase 2+)
See [Notifications roadmap](./notifications-roadmap.html): web push, server scheduler for
automatic emails/push, mobile remote push, AI-timed nudges, streaks, cross-device prefs.
