# NutriTrack — Plan

A calorie & macro tracker shipped as a **web app** (Next.js) and a **native mobile app** (Expo)
from one yarn-workspaces monorepo, sharing a `@calorie/core` logic package.

## What We Built

- **Monorepo** (`packages/core`, `apps/web`, `apps/mobile`) with a shared `StorageAdapter`
  contract; web persists via server-side SQLite (`better-sqlite3`), mobile via on-device
  `expo-sqlite`. Identical schema, hidden behind the contract.
- **Food logging** — 24 seed foods + custom foods, a daily log with a **switchable serving/gram**
  quantity, and a running calorie + protein/carbs/fat total.
- **AI food lookup (Gemini `gemini-2.5-flash`)** — add food by **text description** or **meal
  photo**; structured JSON output; web routes keep the key server-side, mobile calls Gemini
  directly.
- **7-day history** and a **weekly meal-prep planner** that aggregates a consolidated grocery list.
- **Accounts** — email/password + Google/Apple with an email-verification step, plus **guest
  mode**. Per-device, data scoped per user. **Tiers**: guests get quick-add + the daily log;
  premium unlocks AI, planner, history, custom foods.
- **Product polish** — calorie-goal **progress ring** (green/amber/red), **macro breakdown**
  bar, **meal-category grouping** (Breakfast/Lunch/Dinner/Snack) as **cards**, and a header with
  the app name + today's date.
- **Docs** — `CLAUDE.md`, `README.md`, dated decision logs, and a **GitHub Pages** site.

## What We Improved

- **Design system pass** ("enterprise-grade UX") establishing reusable `ui/` primitives, then a
  **professional redesign** to the green-forward **NutriTrack** identity: a warm **oat** canvas
  (`#F4F2EC`) with white cards, a single brand **green** (`#15663C`) for all primary/active states
  with **red reserved strictly for danger / over-goal**, green/amber/red goal states, AAA-minded
  contrast, and **Montserrat + Open Sans** typography — applied consistently across web and mobile
  and guided by the frontend-design skill.
- **Ralph design loop** — an iterative review→verify loop that **synced the mobile palette to the
  web green system** (one source of truth across platforms) and **retuned card elevation for the
  light canvas** (soft, green-charcoal-tinted shadows replacing dark-theme near-black), with the
  frontend-design skill re-verifying quality each round and `yarn typecheck` kept green on both apps.
- **User preferences** — per-user **custom macro targets** (protein/carbs/fat goals, with
  calorie-goal-derived defaults and progress bars in the macro breakdown), a **default meal
  category** for the add flow (modeled in `@calorie/core` `preferences.ts`, shipped on web +
  mobile with persistence, settings UIs, and unit tests), and a **theme** control: **Light / Dark /
  System** on **both** platforms (web via a no-flash head script; mobile via a NativeWind
  `vars()` token migration), defaulting to the **oat (light)** theme. Units shipped earlier.
- **Security / performance / memory audit** — a three-track audit (OWASP, performance, memory)
  with fixes: Apple `id_token` **signature verification** (was a takeover risk), prod
  `AUTH_SECRET` enforcement, **CSPRNG** verification codes, **rate limiting** + upload/payload caps
  + write-validation on the API, security headers, no upstream-error leakage; **N+1** eliminations
  (`listRecipes`, mobile Health via a new `getEntriesInRange`) + a `foods(is_custom,user_id)`
  index; and lifecycle fixes (timer/listener cleanup, async-unmount guards, base64 release). See
  `docs/2026-06-20-security-perf-memory-audit.md`.
- **Performance** — memoized derived data, `React.memo`/`useCallback` on list rows, debounced
  search.
- **Accessibility** — semantic landmarks, labels, ARIA on tabs/toggles, focus rings,
  reduced-motion support.
- **States that matter** — loading **skeletons**, helpful **empty states**, toast/inline
  feedback, friendly **error messages**, and tasteful **locked-feature** treatments for guests.
- **Engineering** — package manager moved to yarn workspaces; `better-sqlite3` Node-25 fallback
  to `node:sqlite`; per-user data scoping added without changing the `StorageAdapter` signatures.

## Future Roadmap

### ✅ Delivered (both web + mobile unless noted, with tests)

1. **Deploy config** — `vercel.json` (web) + `apps/mobile/eas.json` (mobile). *(Actual cloud
   deploys need the operator's Vercel/Expo accounts.)*
2. **Food-history charts** — 30-day calorie/macro trend charts, backed by `getMacroSummary` +
   `@calorie/core/history`.
3. **User preferences** — units, custom macro targets, default meal category, and **theme**
   (Light/Dark/System on both platforms; mobile dark mode via NativeWind `vars()`; oat = default).
4. **Barcode scanning** — Open Food Facts lookup (mobile camera scan + web entry), shared
   `@calorie/core/barcode`.
5. **Real email transport** — nodemailer via `SMTP_URL`, with a dev-console fallback.
6. **Streaks & insights** — logging streaks + week-over-week deltas, from `@calorie/core/insights`.
7. **Recipes & multi-ingredient foods** — named recipes (servings each) logged in one tap;
   `recipes`/`recipe_items`.
8. **Water tracking** — per-day hydration (ml) with goal + quick-add (`water_log`).
9. **Energy units (kcal/kJ)** — a profile preference applied to the prominent calorie figures.
10. **Reminders & notifications** — `@calorie/core/reminders` (meal/water/recap/weekly + quiet
    hours); **mobile** schedules local notifications (Expo Notifications) with a dedicated
    Reminders screen; **web** shows in-app reminder banners + sends **email digests**
    (`/api/reminders/digest`). *(Browser push via service worker/VAPID is the remaining variant —
    see Pending.)*
11. **CI pipeline** — `.github/workflows/ci.yml` runs typecheck + core tests + web build on
    pushes/PRs.
12. **Security / performance / memory audit + fixes** — Apple `id_token` verification, prod
    `AUTH_SECRET` enforcement, CSPRNG codes, rate limiting + payload caps + write-validation,
    security headers, N+1 eliminations, lifecycle cleanup. See the audit doc.

### ⏳ Pending

**Out of scope (deferred by request)**
- **Hosted database migration** — prerequisite for durable Vercel persistence and cross-device sync.
- **Cross-device sync** — designed (`docs/2026-06-20-cross-device-sync-design.md`) but **blocked**
  on the hosted DB above; needs sync endpoints + change-tracking columns + a mobile offline queue.

**Needs devices / external infra**
- **Wearable / health-platform integration** — Apple Health & Google Fit (native modules + device).
- **Web push notifications** — browser push (service worker + VAPID); web currently uses in-app
  banners + email digests instead.
- **Integration + e2e tests** — unit coverage (**222** core tests) + CI are in place; Playwright
  (web) and Detox/Maestro (mobile) e2e still need running apps/devices.

**Buildable next**
- **Micronutrient tracking** (fiber / sugar / sodium) ✅ — threaded through `Food`/`Totals`/
  `NutritionItem`, the SQLite schema (all food-bearing tables), AI + barcode capture, the custom-
  food form, and a daily totals row on both apps. Sodium in mg; fiber/sugar in g. (230 core tests.)
- **Full i18n / localization** — string translation + locale formatting. *(kcal/kJ energy units
  already shipped.)* **Still pending** (see scope note below).

**Security & hardening follow-ups (from the audit)** — ✅ all delivered:
- **OAuth PKCE + server-bound `state`** ✅ — Google PKCE (S256) + HMAC-signed, cookie-bound state
  on Google **and** Apple.
- **Shared-store rate limiter** ✅ — pluggable store: in-memory default + **Upstash Redis REST**
  adapter (auto-selected when `UPSTASH_REDIS_REST_*` env is set).
- **Strict Content-Security-Policy** ✅ — per-request nonce via `middleware.ts`; the inline theme
  script is nonce'd. (`style-src` keeps `'unsafe-inline'` for Tailwind/Next.)
- **Prepared-statement caching** ✅ for the `node:sqlite` fallback; **mobile theme moved to
  `AsyncStorage`** ✅ (with the jest mock wired).
