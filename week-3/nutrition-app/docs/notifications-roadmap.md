---
title: Notifications & reminders — roadmap
layout: default
---

# Notifications & reminders — roadmap

Phase 1 is **done** (see the [Phase 1 decision log](./2026-06-20-reminders-phase1.html)). This
page documents the remaining phases so we can decide later. Each entry notes the **infra cost** —
the dividing line is whether we must notify users **while the app/site is closed**, which requires
servers/keys we don't run today.

## Status: Phase 1 — DONE (no new infra)
- Mobile: local scheduled notifications (`expo-notifications`).
- Web: in-app reminder banners + on-demand email digests (existing `nodemailer`).
- Shared: reminder settings, schedule/quiet-hours/content logic, per-user persistence.

## Phase 2 — closed-app delivery (needs infrastructure)

The big jump: reaching users when the app isn't open.

### 2a. Web Push (site closed)
- **Needs:** a Service Worker, the Web Push API with **VAPID keys**, a **push-subscription store**
  (DB table), and a **sender**. iOS Safari support is limited/works only for installed PWAs.
- **Effort:** medium. **Infra:** VAPID keys (env) + a subscription table + a send path.

### 2b. Scheduled email/push delivery (the digests fire automatically)
- Phase 1 built the digest *content* + an on-demand route. Automatic 8am daily / weekly sends need
  a **scheduler**. Options: **Vercel Cron** (already on the deploy roadmap) hitting a protected
  route that iterates opted-in users; or an external scheduler/queue.
- **Needs:** a cron trigger + a way to enumerate due users by timezone + idempotency.
- **Effort:** low–medium **if** we deploy to Vercel (Cron is built in). **Infra:** cron + a
  per-user "last sent" marker.

### 2c. Mobile remote push (re-engagement when local won't do)
- Local notifications can't fire event-driven "we miss you" nudges decided server-side. Remote push
  = **Expo Push** → APNs/FCM, an **Expo push-token store**, and a **sender**.
- **Needs:** push tokens persisted, FCM/APNs creds (via EAS), a send path.
- **Effort:** medium. **Infra:** token store + Expo push sender + store credentials.

### Cross-cutting for Phase 2
A real **server scheduler/worker** and a **per-user subscription/token + timezone store** are the
shared prerequisites. Today mobile is fully serverless and web has no background worker, so this is
the main architectural investment.

## Phase 3 — smart & delightful (after Phase 2)
- **AI-timed / personalized nudges** (Gemini): "swap suggestion of the day", smart send-time, copy
  tuned to the user's week. Premium-gated (consistent with our tiers).
- **Streaks & gamification:** streak tracking + milestone notifications.
- **Cross-device preference sync:** today reminder settings are per-device (matches our local-first
  accounts); syncing needs the shared backend from Phase 2.
- **Richer channels:** SMS (Twilio), notification center / history in-app, per-reminder snooze.

## Suggested decision points
1. **Are we deploying the web app to Vercel?** If yes, Phase 2b (scheduled emails) is cheap — do it
   first.
2. **Do we need closed-app mobile nudges**, or is on-device local scheduling enough for now?
3. **Premium scope:** should AI-timed nudges + weekly AI summaries be premium-only (likely yes)?

## Tiering note
Phase 1 reminders are available to all signed-in users. Phase 3 AI-personalized reminders are the
natural premium upsell, consistent with `entitlements.ts`.
