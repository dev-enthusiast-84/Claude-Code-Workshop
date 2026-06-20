---
title: 2026-06-20 — Login / sign-up (per-device accounts)
layout: default
---

# 2026-06-20 — Login / sign-up experience

## Summary

Added **email/password + Google + Apple** authentication with an **email-verification step**, on
both platforms. This reverses the original "no accounts" stance. Data is now **scoped per user**.

## Decisions (chosen with the user)

- **Per-device local accounts** — each platform keeps its own SQLite users + data scoped by
  `user_id`; no cross-device sync. Consistent with the existing local-first architecture.
- **Full flows + dev fallback** — email/password + verification work fully now (dev mode surfaces
  the 6-digit code instead of sending real email); Google/Apple are wired via env-configured
  credentials and degrade gracefully ("not configured") when env vars are absent.

## What was built

### Shared core (`@calorie/core`)
- `users` table + `user_id` columns on `foods` / `log_entries` / `meal_plan_entries` in
  `SCHEMA_SQL`, plus `USER_COLUMN_MIGRATIONS` (defensive ALTERs for pre-existing DBs).
- `User` / `PublicUser` / `AuthProvider` types; `auth.ts` helpers: `normalizeEmail`,
  `isValidEmail`, `checkEmail`, `checkPassword`, `checkSignup`, `generateVerificationCode`,
  `verificationExpiry`, `isVerificationExpired`, `OAUTH_PROVIDERS`, policy constants. Password
  **hashing is platform-specific** (node:crypto vs expo-crypto) by design.

### Web (`apps/web`)
- `auth-db.ts` (scrypt + salt, `salt:hash`, `timingSafeEqual`), `session.ts` (stateless
  HMAC-signed httpOnly cookie keyed by `AUTH_SECRET`), `email.ts` (dev transport logs the code;
  SMTP hook TODO), `requireUser.ts`.
- Auth routes: `signup`, `verify`, `resend`, `login`, `logout`, `me`, and OAuth
  `google` + `google/callback`, `apple` + `apple/callback` (auth-code flow via `fetch`, CSRF
  state cookie; unconfigured → `/?authError=...`).
- **All data routes** now `requireUser()` (401 if no session) and pass `userId` into
  `queries.ts`, which filters/stamps every row (`listFoods` = global seed `OR user_id`). The
  `webStorage` adapter is unchanged — the server derives the user from the cookie.
- UI: `AuthProvider` (calls `/api/auth/me`), `AuthScreen` (tabbed login/sign-up + verify + social
  buttons, built on the `ui/` design system), `AccountMenu` (email + Log out). The app is gated
  behind auth.

### Mobile (`apps/mobile`)
- `auth-db.ts` (expo-crypto SHA-256 + salt), `authStore.ts` (session persisted in
  **expo-secure-store**, mirrored in memory so `nativeStorage` scopes synchronously via
  `getCurrentUserId()`), `AuthContext`, `useGoogleAuth` (expo-auth-session), Apple via
  `expo-apple-authentication` (iOS-only, `isAvailableAsync`).
- `nativeStorage` queries all scoped to the current user (signatures unchanged).
- expo-router auth gate (`app/auth/{login,signup,verify}`), account control with Log out;
  `app.json` gains the Apple plugin + `ios.usesAppleSignIn`.

## Verification (live, web)

1. Unauthenticated `GET /api/foods` → **401**.
2. `signup` → `{ needsVerification, devCode }`.
3. `verify` with the dev code → session set, `emailVerified: true`.
4. `me` → the user; `foods` → 24 seed foods.
5. Added 3× Egg → the user has 1 entry.
6. A **second** freshly-verified user sees **0** entries → per-user isolation confirmed.

Mobile typechecks; a simulator run needs Xcode/Android Studio.

## Env vars

`AUTH_SECRET` (session signing); `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (+
`EXPO_PUBLIC_GOOGLE_CLIENT_ID` on mobile); `APPLE_CLIENT_ID`/`APPLE_CLIENT_SECRET`; optional
`SMTP_URL` for real verification email.

## Follow-ups

- Real email transport (SMTP/provider) behind `SMTP_URL`.
- Apple callback verifies the `id_token` signature at deploy time (needs the `.p8` key).
- Web sessions are unverified-signed cookies (fine for local dev); consider rotating secrets/JWT
  for production.
