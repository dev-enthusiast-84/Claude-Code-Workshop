# Calorie Tracker

A calorie & macro tracker delivered as **two apps from one monorepo**:

- **Web** — Next.js 14 + TypeScript + Tailwind CSS, backed by SQLite (`better-sqlite3`).
- **Mobile** — Expo (React Native, iOS + Android) + NativeWind, backed by on-device SQLite
  (`expo-sqlite`).

Both share a single logic package (`@calorie/core`) and offer the same features:

- **Accounts** — email/password + Google/Apple with email verification, plus a one-tap **guest
  mode** (minimal features). Per-device; data scoped per user.
- **Tiers** — guests get quick-add + the daily log; **premium** (signed-in) unlocks AI lookup,
  meal-prep planner, history, and custom foods.
- **Add food 4 ways** — quick-add, AI **text description**, AI **meal photo** (Google Gemini), or
  **barcode** (camera scan on mobile / barcode entry on web, via Open Food Facts).
- **Daily view** — a **calorie-goal ring** (green/amber/red), a **macro breakdown** bar, entries
  **grouped by meal** (Breakfast/Lunch/Dinner/Snack) as cards, switchable serving/gram amounts, and
  a header with today's date.
- **History** (last 7 days) plus a **30-day trends chart** (calories + protein/carbs/fat, with
  average and per-day stats), **streaks & weekly insights**, and a **weekly meal-prep planner**
  with a consolidated grocery list.
- **Preferences** — metric/imperial units, **custom macro targets** (protein/carbs/fat goals with
  progress bars; default to a split of your calorie goal), a **default meal category**, and a
  **theme** (web: Light / Dark / System, defaulting to the oat light theme).
- **Reminders (Phase 1)** — local scheduled notifications on mobile + in-app banners and on-demand
  email digests on web, from per-user settings (meal times, water, daily recap, weekly summary,
  quiet hours). Later phases (push, auto-scheduling) are in `docs/notifications-roadmap.md`.

Data lives in a local SQLite database on each platform.

> This README is kept in sync with the code. See [`CLAUDE.md`](./CLAUDE.md) for contributor
> guidance and [`docs/`](./docs) for dated decision logs.

## Quick start (local dev)

```bash
yarn install          # install all workspaces (run once, at the repo root)

yarn dev              # web app  → http://localhost:3000
yarn dev:mobile       # mobile app (Expo dev server) — press i / a, or scan with Expo Go
```

Requirements: **Node 18+** and **Yarn 1.x** (Yarn Classic workspaces). Running the mobile app on a
simulator needs **Xcode** (iOS) or **Android Studio** (Android); or use **Expo Go** on a device.

### Environment / secrets

Copy the example env files and fill in real values (never commit the real ones — they're
gitignored):

```bash
cp .env.example .env                       # web server: GEMINI_API_KEY, AUTH_SECRET, OAuth, SMTP_URL
cp apps/mobile/.env.example apps/mobile/.env   # mobile: EXPO_PUBLIC_GEMINI_API_KEY, EXPO_PUBLIC_GOOGLE_*
```

- **AI (Gemini `gemini-2.5-flash`):** web reads `GEMINI_API_KEY` server-side; mobile reads
  `EXPO_PUBLIC_GEMINI_API_KEY` (inlined at build time). Get a key from Google AI Studio.
- **Auth:** set `AUTH_SECRET` (`openssl rand -hex 32`) — required in production. Email/password +
  guest mode work without OAuth/SMTP.

## Scripts

Run from the repo root (`yarn <script>`):

| Script | What it does |
|--------|--------------|
| `dev` / `dev:mobile` | Start the web / mobile dev server |
| `typecheck` | `tsc --noEmit` across core + web + mobile |
| `test` | Unit tests for all workspaces (`test:core`, `test:web`, `test:mobile`) |
| `e2e` | Web end-to-end tests (Playwright) |
| `build` / `build:web` | Production build of the web app (`.next`) |
| `build:mobile` | Static export of the mobile bundle (`expo export`) |
| `verify` | CI-equivalent gate: typecheck → core tests → web build |
| `package:android` / `package:ios` / `package:mobile` | EAS native builds (APK/AAB / IPA / both) |
| `deploy:web` / `deploy:web:preview` | Vercel production / preview deploy |
| `deploy:mobile` | EAS Submit to the app stores |
| `deploy:mobile:ota` | Ship an over-the-air JS update (`eas update`) |

## Build & package

```bash
# Web — production build (output: apps/web/.next)
yarn build:web
yarn start                     # serve the production build locally

# Mobile — JS bundle export (output: apps/mobile/dist)
yarn build:mobile

# Mobile — native binaries via EAS (cloud build; needs an Expo account + eas-cli)
npm i -g eas-cli && eas login
yarn package:android           # → Android .aab (production profile)
yarn package:ios               # → iOS .ipa
yarn build:preview             # internal-distribution build for QA (both platforms)
```

EAS build profiles (`development` / `preview` / `production`) live in `apps/mobile/eas.json`.

## Test

```bash
yarn typecheck                 # type safety across all workspaces
yarn test                      # all unit tests (core: vitest, web: vitest, mobile: jest)
yarn test:core                 # shared logic only (fast)
yarn e2e                       # web Playwright e2e
yarn verify                    # typecheck + core tests + web build (mirrors CI)
```

**CI:** `.github/workflows/ci.yml` runs typecheck + core tests + web build on every push/PR.

## Deploy

### Web → Vercel

`vercel.json` (repo root) is preconfigured for the monorepo (build = `yarn workspace @calorie/web
build`, output = `apps/web/.next`). Keep the Vercel project **Root Directory at the repo root**.

```bash
npm i -g vercel
yarn deploy:web:preview        # preview deploy
yarn deploy:web                # production deploy (vercel --prod)
```

Set these in the Vercel dashboard (Project → Settings → Environment Variables): `GEMINI_API_KEY`,
`AUTH_SECRET`, `GOOGLE_CLIENT_ID/SECRET`, `APPLE_CLIENT_ID/SECRET`, `SMTP_URL`. Note: the local
SQLite file is ephemeral on serverless — migrate to a hosted DB for durable web persistence.

### Mobile → EAS Build & Submit

```bash
eas login
yarn package:mobile            # cloud-build iOS + Android (production)
yarn deploy:mobile             # submit the builds to the App Store / Play Store
yarn deploy:mobile:ota         # push a JS-only over-the-air update to existing installs
```

Store `EXPO_PUBLIC_GEMINI_API_KEY` and `EXPO_PUBLIC_GOOGLE_CLIENT_ID` as **EAS secrets**
(`eas secret:create`) — `EXPO_PUBLIC_*` values are baked into the client bundle, so restrict those
keys by bundle id.

### Run & test on a real device

**1. Quickest — Expo Go (JS-only, dev):**

```bash
yarn dev:mobile                # then scan the QR with the Expo Go app (iOS Camera / Android Expo Go)
yarn dev:mobile --tunnel       # use a tunnel if phone & computer aren't on the same Wi-Fi
```

Phone and computer should share a network (or use `--tunnel`). Expo Go runs the JS bundle without a
native build — great for fast iteration, but it can't load custom native modules.

**2. Development build (full native — needed for the camera/barcode, notifications, etc.):**

```bash
eas build --profile development --platform ios     # or android
# Install the resulting build on your device (scan the EAS QR / link), then:
yarn dev:mobile --dev-client                        # the dev client connects to the Metro server
```

Or build & install over USB locally with `yarn ios` / `yarn android` (needs Xcode / Android Studio).

**3. Internal distribution (share a real build with testers, no store review):**

```bash
yarn build:preview             # eas build --profile preview (both platforms)
```

EAS returns an install **QR/link**; on iOS the device's UDID must be registered (`eas device:create`).
Good for QA on real hardware before submitting to the stores.

**4. Beta via the stores (real-device beta testing):**

- **iOS — TestFlight:** `yarn package:ios` then `yarn submit:ios` (or `eas submit -p ios`); add
  testers in App Store Connect → TestFlight.
- **Android — Play internal testing:** `yarn package:android` then `yarn submit:android`; upload
  lands on the Play Console *Internal testing* track; share the opt-in link with testers.

Then ship JS-only fixes to installed devices instantly with `yarn deploy:mobile:ota`
(`eas update`) — no rebuild/resubmit needed.

## Monorepo layout

```
packages/core   @calorie/core — shared types, seed foods, scaling math, date helpers,
                validation, the StorageAdapter contract, and the SQLite schema
apps/web        @calorie/web   — Next.js app (Tailwind UI + better-sqlite3 Route Handlers)
apps/mobile     @calorie/mobile — Expo app (NativeWind UI + expo-sqlite)
docs/           dated decision logs
```

## How it works

- UI components are written against the `StorageAdapter` interface from `@calorie/core`.
  The web app implements it over `fetch` to its API routes; the mobile app implements it
  directly over `expo-sqlite`. The SQL schema is shared, so the two persistence backends stay
  interchangeable behind one contract.
- Log entries store a **snapshot** of the food, so later edits/deletes to a food don't rewrite
  past history.
- Quantity scales as `factor = unit === "serving" ? amount : amount / baseGrams`.

## Project rules

1. **Every new feature ships to both the web and mobile apps.**
2. **README stays in sync with the code.**
3. Each meaningful change updates `CLAUDE.md` and adds a dated entry under `docs/`.

## Roadmap

See [`PLAN.md`](./PLAN.md) for what's built, what was improved, and the future roadmap
(cross-device sync, hosted DB, reminders, wearables, i18n, and the security/hardening backlog).
