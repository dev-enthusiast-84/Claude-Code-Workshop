# CLAUDE.md

Guidance for working in this repository.

## What this is

A **calorie tracker** delivered as two apps from one monorepo:

- **Web** — Next.js 14 (App Router) + TypeScript + Tailwind CSS, persisting to **SQLite**
  (`better-sqlite3`) via Route Handlers.
- **Mobile** — Expo (React Native, iOS + Android) + TypeScript + NativeWind, persisting to
  **on-device SQLite** (`expo-sqlite`).

Both apps share one logic package (`@calorie/core`) and present the same features:
- **Accounts**: email/password + Google/Apple with email verification, plus **guest mode**
  (try-the-app, minimal features). Per-device; data scoped per user.
- **Tiers**: guests get quick-add + the daily log; **premium** (signed-in) unlocks AI lookup,
  meal-prep planner, history, and custom foods (see `entitlements.ts`).
- **Add food 4 ways**: quick-add, AI **text** description, AI **photo** (Gemini), and **barcode**
  (camera scan on mobile / entry on web, via Open Food Facts).
- **Daily view**: a **calorie-goal ring** (green/amber/red by status), a **macro bar**
  (protein/carbs/fat), entries **grouped by meal** (Breakfast/Lunch/Dinner/Snack) as cards,
  switchable serving/gram amounts, and a header with the date.
- **History** (last 7 days) and a **weekly meal-prep planner** with a consolidated grocery list.
- **Reminders (Phase 1)**: local scheduled notifications on mobile + in-app banners & on-demand
  email digests on web, from per-user settings (`@calorie/core/reminders`). Phases 2–3 (web push,
  scheduler, remote push) are documented in `docs/notifications-roadmap.md`.

## Project rules (IMPORTANT)

1. **Every new feature must be built into BOTH the web app and the mobile app.** Shared logic
   goes in `packages/core`; each app gets the corresponding UI + storage wiring. A feature is not
   "done" until it works on both platforms (or the gap is explicitly documented).
2. **Every feature ships with its docs AND tests.** In the same change: update `README.md`,
   `CLAUDE.md`, the `docs/` site (a dated decision log + the `docs/index.md` link), and add/update
   relevant unit/integration/e2e tests. Keep `README.md` in sync with the code at all times.
3. A feature is complete only when **code (web + mobile) + docs (README/CLAUDE/site) + tests** are
   all updated together.

## Tech stack

| Area        | Choice                                                        |
|-------------|---------------------------------------------------------------|
| Monorepo    | **yarn workspaces** (`packages/*`, `apps/*`)                   |
| Shared core | TypeScript package `@calorie/core` (consumed as TS source)    |
| Web         | Next.js 14, React 18, Tailwind CSS v3, `better-sqlite3`       |
| Mobile      | Expo SDK 51, React Native 0.74, expo-router, NativeWind v4, `expo-sqlite`, `expo-image-picker` |
| AI          | Google **Gemini** (`gemini-2.5-flash`) via REST (`@calorie/core/nutrition`) |
| Language    | TypeScript (strict) everywhere                                |

### Environment / secrets

- `GEMINI_API_KEY` — read by the **web** server (loaded from the monorepo-root `.env` via
  `apps/web/next.config.mjs`).
- `EXPO_PUBLIC_GEMINI_API_KEY` — read by the **mobile** app (`apps/mobile/.env`); Expo inlines
  `EXPO_PUBLIC_*` at build time. Mobile calls Gemini directly (no server).
- Auth: `AUTH_SECRET` (web session signing); `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` +
  `EXPO_PUBLIC_GOOGLE_CLIENT_ID`; `APPLE_CLIENT_ID`/`APPLE_CLIENT_SECRET`; optional `SMTP_URL`.
  Email/password + verification work without any of these (dev shows the code).

## How to run

Install once at the repo root (yarn workspaces hoist dependencies):

```bash
yarn install
```

**Web** (runs at http://localhost:3000):

```bash
yarn dev                      # = yarn workspace @calorie/web dev
yarn build                    # production build of the web app
```

**Mobile** (Expo dev server; needs Xcode for iOS Simulator / Android Studio for the emulator,
or the Expo Go app on a device):

```bash
yarn dev:mobile               # = yarn workspace @calorie/mobile start
# then press i (iOS) / a (Android), or scan the QR with Expo Go
```

**Typecheck everything:**

```bash
yarn typecheck                # runs tsc --noEmit in each workspace
```

## Folder structure

```
.
├── package.json              # yarn workspaces root + scripts (dev, dev:mobile, build, typecheck)
├── packages/
│   └── core/                 # @calorie/core — shared, platform-agnostic logic
│       └── src/
│           ├── types.ts          # Food, LogEntry, Unit, Totals, DayTotal, NewFoodInput
│           ├── foods.ts          # SEED_FOODS (24 common foods)
│           ├── totals.ts         # serving/gram scaling + computeTotals
│           ├── date.ts           # today(), last7Days(), shortLabel()
│           ├── validation.ts     # validateFood(), normalizeFood()
│           ├── storage.ts        # StorageAdapter contract (implemented per platform)
│           ├── schema.ts         # SCHEMA_SQL (shared SQLite DDL)
│           └── index.ts
├── apps/
│   ├── web/                  # @calorie/web — Next.js
│   │   └── src/
│   │       ├── app/              # layout, page (single-page UI), api/* Route Handlers
│   │       ├── components/       # CalorieSummary, DaySelector, SearchBar, FoodList,
│   │       │                     #   AddFoodForm, QuantityControl, FoodLog
│   │       └── lib/              # db.ts (sqlite singleton), queries.ts, webStorage.ts
│   │   └── data/                 # calorie.db (gitignored, created at runtime)
│   └── mobile/               # @calorie/mobile — Expo
│       ├── app/                  # expo-router: _layout.tsx, index.tsx
│       └── src/
│           ├── components/       # same set, React Native + NativeWind
│           └── lib/              # db.ts (expo-sqlite), nativeStorage.ts
├── docs/                     # dated decision logs
└── CLAUDE.md
```

## Architecture notes

- **Shared contract:** both apps implement `StorageAdapter` from `@calorie/core`. The web
  implementation (`webStorage.ts`) calls Route Handlers over `fetch`; the mobile implementation
  (`nativeStorage.ts`) talks to `expo-sqlite` directly. UI components are written against the
  interface, not a concrete store.
- **Persistence asymmetry (intentional):** web uses **server-side** SQLite (standard Next.js
  pattern); mobile uses **on-device** SQLite. The SQL schema (`SCHEMA_SQL`) and the adapter
  surface are identical, so the difference stays hidden behind the contract.
- **Log entries store a food snapshot**, so editing/deleting a food later does not rewrite
  history.
- **Quantity scaling:** `factor = unit === "serving" ? amount : amount / food.baseGrams`; macros
  are multiplied by `factor`.
- **Node 25 / better-sqlite3:** `web/src/lib/db.ts` loads `better-sqlite3` and falls back to the
  built-in `node:sqlite` if the native module fails to load.

## Web API (Route Handlers, Node runtime)

| Method | Route                      | Purpose                          |
|--------|----------------------------|----------------------------------|
| GET    | `/api/foods`               | list foods (seed + custom)       |
| POST   | `/api/foods`               | create a custom food (validated) |
| DELETE | `/api/foods/[id]`          | delete a custom food             |
| GET    | `/api/log?date=`           | entries for a day                |
| POST   | `/api/log`                 | add a log entry                  |
| DELETE | `/api/log?date=`           | clear a day                      |
| PATCH  | `/api/log/[entryId]`       | update an entry's unit/amount    |
| DELETE | `/api/log/[entryId]`       | remove an entry                  |
| GET    | `/api/log/summary?from=&to=` | per-day calorie totals (7-day strip) |
| GET    | `/api/history?from=&to=`   | per-day calorie + macro totals (30-day trend charts) |
| POST   | `/api/auth/{signup,verify,resend,login,logout,guest}` | email/password auth + verification + guest |
| GET    | `/api/auth/me`             | current session user |
| GET/PUT| `/api/goal`                | read / set the daily calorie goal |
| GET/PATCH | `/api/profile`          | read / update profile (units, height, weight, goal, macro targets, default meal) |
| GET    | `/api/auth/{google,apple}` (+ `/callback`) | OAuth sign-in (env-configured) |
| POST   | `/api/nutrition/text`      | AI nutrition from a text description (JSON `{description}`) |
| POST   | `/api/nutrition/image`     | AI nutrition from a meal photo (`multipart/form-data`, `image` file) |
| GET    | `/api/barcode?code=`       | packaged-food lookup by barcode (Open Food Facts) |
| POST   | `/api/reminders/digest`    | send a daily/weekly email digest on demand (`{type}`) |
| GET    | `/api/meal-plan?from=&to=` | planned meal entries for a date range |
| POST   | `/api/meal-plan`           | add a planned meal entry |
| DELETE | `/api/meal-plan?from=&to=` | clear planned entries in a range |
| DELETE | `/api/meal-plan/[planId]`  | remove a planned entry |

## Next Steps

- **Deploy the web app to Vercel** (set `GEMINI_API_KEY`, `AUTH_SECRET`, OAuth + `SMTP_URL` env).
- **Food-history charts** — trends for calories/macros over time.
- **User preferences** — units, macro targets, theme, default meal category.
- **Barcode scanning** — look up packaged foods by barcode.
- Also: cross-device sync, real email transport, app-store builds, full test coverage.
