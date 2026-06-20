---
title: 2026-06-20 — Deployment config + real email transport
layout: default
---

# 2026-06-20 — Deployment config (Vercel + EAS) + real email transport

Two infrastructure roadmap items, built in parallel with the food-history charts.

## Vercel (web) — `vercel.json` (repo root)

Deploys the Next.js app from the monorepo root:

- `framework: nextjs`, `installCommand: yarn install --frozen-lockfile`,
  `buildCommand: yarn workspace @calorie/web build`, `outputDirectory: apps/web/.next`.
- Keep the Vercel project **Root Directory at the repo root** so the workspace build and root
  lockfile resolve. `better-sqlite3` stays external (native module) and builds against Vercel's
  Node runtime.
- ⚠️ `apps/web/data/calorie.db` is created at runtime and is **ephemeral** on Vercel's serverless
  filesystem (resets between invocations) — migrate to a hosted database before relying on
  persistence (tracked under "cross-device sync").
- Set in the Vercel dashboard (never committed): `GEMINI_API_KEY`, `AUTH_SECRET`,
  `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET`, `SMTP_URL`.

## EAS Build (mobile) — `apps/mobile/eas.json`

Three standard profiles (`cli.appVersionSource: remote`):

- **development** — `developmentClient`, internal distribution, iOS simulator build / Android APK.
- **preview** — internal distribution, iOS device build / Android APK (QA).
- **production** — store distribution, `autoIncrement`, Android app-bundle; `submit.production`
  stub for `eas submit`.

App identifiers come from the existing `app.json` (slug `calorie-tracker`, bundle
`com.calorietracker.app`). Store `EXPO_PUBLIC_GEMINI_API_KEY` and `EXPO_PUBLIC_GOOGLE_CLIENT_ID`
as **EAS secrets** (`eas secret:create`); because `EXPO_PUBLIC_*` is baked into the client bundle,
restrict those keys to the app's bundle identifiers.

## Real email transport — `apps/web/src/lib/email.ts`

`sendVerificationEmail` now sends a real message via **nodemailer** when `SMTP_URL` is set
(an SMTP connection string, e.g. `smtps://user:pass@smtp.host:465`):

- Subject "Verify your email", a plain-text body with the 6-digit code, and a simple branded HTML
  body. From address is `EMAIL_FROM` (default `"NutriTrack <no-reply@nutritrack.app>"`).
- Sends are wrapped in try/catch and **never throw** — on misconfiguration/failure it logs and
  falls back to the existing dev-console transport, so signup/verification never breaks.
- `devLastCode()` recording is preserved, so local/dev flows are unchanged when `SMTP_URL` is
  unset.

## Verification

- `vercel.json` and `apps/mobile/eas.json` validated as pure JSON.
- `yarn workspace @calorie/web typecheck` green (nodemailer + `@types/nodemailer` added).
- Actual cloud deploys / live email sending require the operator's Vercel + Expo accounts and SMTP
  credentials.
