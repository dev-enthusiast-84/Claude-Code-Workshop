---
title: Architecture
layout: default
---

# Architecture

[← Back to home](./index.html)

The Calorie Tracker is a **yarn-workspaces monorepo** with two apps and one shared
logic package. Everything platform-agnostic lives in `@calorie/core`; each app supplies
its own idiomatic UI and persistence wiring behind a shared contract.

## Monorepo layout

```
.
├── package.json              # yarn workspaces root + scripts (dev, dev:mobile, build, typecheck)
├── packages/
│   └── core/                 # @calorie/core — shared, platform-agnostic logic
│       └── src/
│           ├── types.ts          # Food, LogEntry, Unit, Totals, DayTotal, NewFoodInput,
│           │                     #   MealPlanEntry, GroceryItem
│           ├── foods.ts          # SEED_FOODS (24 common foods)
│           ├── totals.ts         # serving/gram scaling + computeTotals + entryTotals
│           ├── date.ts           # today(), last7Days(), upcomingWeek(), shortLabel()
│           ├── validation.ts     # validateFood(), normalizeFood()
│           ├── grocery.ts        # buildGroceryList() — aggregates planned entries
│           ├── nutrition.ts      # Gemini REST client (text + image lookup)
│           ├── ids.ts            # genId()
│           ├── storage.ts        # StorageAdapter contract (implemented per platform)
│           ├── schema.ts         # SCHEMA_SQL (shared SQLite DDL)
│           └── index.ts
├── apps/
│   ├── web/                  # @calorie/web — Next.js
│   │   └── src/
│   │       ├── app/              # layout, page (single-page UI), api/* Route Handlers
│   │       ├── components/       # CalorieSummary, DaySelector, SearchBar, FoodList,
│   │       │                     #   AddFoodPanel/TextLookup/PhotoLookup, FoodLog,
│   │       │                     #   MealPlanner, GroceryList
│   │       └── lib/              # db.ts (sqlite singleton), queries.ts, webStorage.ts
│   │   └── data/                 # calorie.db (gitignored, created at runtime)
│   └── mobile/               # @calorie/mobile — Expo
│       ├── app/                  # expo-router: _layout.tsx, index.tsx
│       └── src/
│           ├── components/       # same set, React Native + NativeWind
│           └── lib/              # db.ts (expo-sqlite), nativeStorage.ts, aiKey.ts
├── docs/                     # dated decision logs + this Pages site
└── CLAUDE.md
```

## The `StorageAdapter` contract

Both apps implement `StorageAdapter` from `@calorie/core`. UI components depend on the
interface, never a concrete store — so the same components run on both platforms.

- **Web** (`webStorage.ts`) implements the contract over **`fetch`** to Next.js Route
  Handlers, which use **server-side** SQLite (`better-sqlite3`). The browser never
  touches the database directly.
- **Mobile** (`nativeStorage.ts`) implements the contract directly over **`expo-sqlite`**
  — **on-device** SQLite, since there is no server on the device.

The SQL schema (`SCHEMA_SQL`) and the adapter surface are identical, so this persistence
asymmetry stays fully hidden behind the contract. The Gemini key follows the same split:
web keeps it server-side; mobile inlines an `EXPO_PUBLIC_*` key and calls Gemini directly.

The adapter covers foods (list/create/delete), the daily log (list/add/update/clear/remove,
plus a per-day summary for the 7-day strip), and the meal plan (`getMealPlan`,
`addMealPlanEntry`, `removeMealPlanEntry`, `clearMealPlan`).

## Data model & schema

`SCHEMA_SQL` is the single source of truth for the SQLite DDL, applied idempotently
(`CREATE TABLE IF NOT EXISTS`) on startup for both platforms:

- **`foods`** — seed + user-created custom foods (`baseGrams` + per-serving macros).
- **`log_entries`** — what was actually eaten. Each row stores a **snapshot** of the
  food's macros at add time, so later edits/deletes to a food never rewrite history.
  Carries `unit` + `amount`.
- **`meal_plan_entries`** (+ `idx_plan_date`) — planned meals for the upcoming week,
  intentionally distinct from the log. Mirrors `log_entries` (snapshot columns) so the
  same scaling applies.

**Quantity scaling** is shared math: `factor = unit === "serving" ? amount : amount / food.baseGrams`,
and macros are multiplied by `factor`. The same `entryTotals` (generalized to a structural
`ScalableEntry` type) powers both logged and planned entries; `buildGroceryList` aggregates
planned entries into one line per food so the web and mobile grocery lists match exactly.

## Web API (Route Handlers, Node runtime)

| Method | Route                          | Purpose                                            |
|--------|--------------------------------|----------------------------------------------------|
| GET    | `/api/foods`                   | list foods (seed + custom)                         |
| POST   | `/api/foods`                   | create a custom food (validated)                   |
| DELETE | `/api/foods/[id]`              | delete a custom food                               |
| GET    | `/api/log?date=`               | entries for a day                                  |
| POST   | `/api/log`                     | add a log entry                                    |
| DELETE | `/api/log?date=`               | clear a day                                        |
| PATCH  | `/api/log/[entryId]`           | update an entry's unit/amount                      |
| DELETE | `/api/log/[entryId]`           | remove an entry                                    |
| GET    | `/api/log/summary?from=&to=`   | per-day calorie totals (7-day strip)               |
| POST   | `/api/nutrition/text`          | AI nutrition from a text description (`{description}`) |
| POST   | `/api/nutrition/image`         | AI nutrition from a meal photo (`multipart/form-data`, `image`) |
| GET    | `/api/meal-plan?from=&to=`     | planned meal entries for a date range              |
| POST   | `/api/meal-plan`               | add a planned meal entry                           |
| DELETE | `/api/meal-plan?from=&to=`     | clear planned entries in a range                   |
| DELETE | `/api/meal-plan/[planId]`      | remove a planned entry                             |

Mobile has no equivalent API surface — `nativeStorage.ts` runs the same operations
locally against `expo-sqlite`.

## Notable implementation details

- **Gemini via REST + `fetch` in shared core** (`nutrition.ts`) — one implementation runs
  on both Node (web routes) and React Native (mobile), using a structured `responseSchema`
  so Gemini returns strict JSON; numbers are normalized/clamped after parsing.
- **AI items don't pollute the foods table** — `nutritionItemToFood` builds an ephemeral
  `Food` (id prefixed `ai-`); `addEntry` stores it as a log snapshot.
- **Node 25 / better-sqlite3 fallback** — `web/src/lib/db.ts` loads `better-sqlite3` and
  falls back to the built-in `node:sqlite` if the native module fails to load.

For the full history of these decisions, see the [decision log](./index.html#decision-log).
