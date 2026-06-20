---
title: 2026-06-20 — Initial build
layout: default
---

# 2026-06-20 — Initial build: web + mobile calorie tracker

## Summary

Built a calorie tracker from an empty folder as a **yarn-workspaces monorepo** with two apps and
one shared logic package:

- `packages/core` (`@calorie/core`) — shared, platform-agnostic logic.
- `apps/web` (`@calorie/web`) — Next.js 14 + Tailwind + `better-sqlite3`.
- `apps/mobile` (`@calorie/mobile`) — Expo SDK 51 + NativeWind + `expo-sqlite`.

Features delivered on both platforms: search 24 seed foods + user-created custom foods,
quick-add to a daily log, **switchable serving/gram** quantity per entry, **last-7-days** history
with per-day calorie totals, and a running calorie + protein/carbs/fat summary. Persistence is
**SQLite** on each platform. No login/accounts.

## What was built

- **Shared core**: `types`, `SEED_FOODS` (24 foods with `baseGrams` + per-serving macros),
  `totals` (serving/gram scaling + `computeTotals`), `date` helpers (`today`, `last7Days`,
  `shortLabel`), `validation` (`validateFood`/`normalizeFood`), the `StorageAdapter` contract,
  and the canonical `SCHEMA_SQL`.
- **Web**: SQLite singleton + queries, Route Handlers (`/api/foods`, `/api/foods/[id]`,
  `/api/log`, `/api/log/[entryId]`, `/api/log/summary`), a `StorageAdapter` over `fetch`, and a
  single-page Tailwind UI (`CalorieSummary`, `DaySelector`, `SearchBar`, `FoodList`,
  `AddFoodForm`, `QuantityControl`, `FoodLog`).
- **Mobile**: `expo-sqlite` DB + a `StorageAdapter` over it, expo-router screens, and the same
  component set in React Native + NativeWind.

## Key decisions & rationale

### Monorepo with a shared core, two app packages
Expo/React Native can't reuse DOM/Tailwind components or a Node server, so the **UI** and the
**DB engine** must differ per platform. We pushed everything non-visual (types, seed data,
scaling math, date logic, validation, schema) into `@calorie/core`, and made both apps implement
the same `StorageAdapter` interface. This maximizes reuse while keeping platform UIs idiomatic.

### Package manager: yarn workspaces
Switched from the initial npm-workspaces setup to **yarn classic workspaces** at the user's
request, keeping web and mobile as two independent packages (`@calorie/web`, `@calorie/mobile`)
under one monorepo. Root scripts (`dev`, `dev:mobile`, `build`, `typecheck`) delegate via
`yarn workspace`. Yarn was installed globally via npm (Corepack was unavailable on this machine).

### Persistence: SQLite on both, but asymmetric implementation
The user asked for a "local database." We use SQLite on both platforms with an **identical
schema**, but:
- **Web** uses **server-side** SQLite (`better-sqlite3`) inside Route Handlers — the standard
  Next.js pattern; the browser never touches the DB directly.
- **Mobile** uses **on-device** SQLite (`expo-sqlite`) — there is no server on the device.

The difference is hidden behind `StorageAdapter`, so UI code is unaware of it. This was chosen
over a single shared backend because a no-login app's data is inherently per-device, and each
platform's idiomatic SQLite path is simplest and most robust.

### Node 25 / better-sqlite3 native-build risk + fallback
`better-sqlite3` needs a native binary. On the very new Node 25 runtime a prebuilt binary may be
missing, forcing a source build. `web/src/lib/db.ts` loads `better-sqlite3` first and **falls
back to the built-in `node:sqlite`** module (via a thin compatible shim) if the native module
fails to load. In this build the native install **succeeded**, so the primary path is active; the
fallback remains as insurance and is isolated to one file.

### Quantity model: per-entry serving ⇄ gram toggle
Each `Food` carries `baseGrams` (grams in one serving). A log entry stores `unit` + `amount`;
totals scale by `factor = unit === "serving" ? amount : amount / baseGrams`. This supports both
"2 servings" and "150 g" without separate data paths.

### Food snapshots in the log
`log_entries` copy the food's macros at add time, so later edits/deletes to a food don't alter
historical days.

### Tailwind v3 (web) and NativeWind v4 (mobile)
Chose stable Tailwind v3 for the web (simpler config than v4) and NativeWind v4 for React Native
so both UIs use a Tailwind-style API. Mobile required `expo-constants` + `expo-linking` as
`expo-router` peers (added after install surfaced the warnings).

## Verification

- `yarn typecheck` passes for **all** workspaces.
- `yarn build` (web) compiles successfully; all five API routes register.
- Live API smoke test against `http://localhost:3000`: 24 seed foods served; added 2 servings of
  chicken (330 cal) → reflected in the day log and the 7-day summary; switched the entry to 200 g
  → still 330 cal (scaling correct); created a custom food; cleared the day. The SQLite file is
  created at `apps/web/data/calorie.db`.
- Mobile typechecks; a full simulator run requires Xcode / Android Studio (not exercised here).

## Known follow-ups

- ESLint in the web build logs a non-fatal "Failed to load parser" warning due to monorepo
  hoisting of `eslint-config-next`; the build itself passes. Worth pinning/resolving later.
- A full mobile bundle (`expo export`) / simulator run was not executed in this environment.

## Project rules established

1. **Every new feature must ship to both web and mobile.**
2. **README must stay in sync with the code.**
3. Each meaningful change updates `CLAUDE.md` and adds a dated `docs/` entry.
