---
title: 2026-06-20 — Streaks & insights + CI pipeline
layout: default
---

# 2026-06-20 — Streaks & insights + CI pipeline

## Streaks & insights (both apps)

A "Streaks & insights" card on the Health view, derived from the **same 30-day macro series** the
history chart already loads — so it adds **no extra I/O**.

- **Core** — `insights.ts` (new): `loggingStreaks(series)` → `{ current, longest }` (a day counts
  when calories > 0; the current streak tolerates an unlogged "today"), and `weeklyInsights(series)`
  → per-metric `{ thisWeekAvg, lastWeekAvg, deltaPct }` (last 7 days vs the prior 7; `deltaPct` is
  null when last week had no data). Unit-tested in `__tests__/insights.test.ts` (8 cases).
- **Web** — `components/InsightsCard.tsx`, rendered in `HealthView` below the history chart.
- **Mobile** — `components/InsightsCard.tsx`, rendered in `HealthView` after the chart.
- Both show a 🔥 streak headline (with an encouraging hint at zero) and a neutral, directional
  this-week-vs-last-week delta per metric (▲/▼ %, "new" when there's no prior week) — deltas are
  deliberately **not** colored good/bad, since "up/down" means different things per nutrient.

Built by fanning out parallel web + mobile UI subagents over the shared core helper.

## CI pipeline

`.github/workflows/ci.yml` runs on every push to `main` and on PRs: `yarn install --frozen-lockfile`
→ `yarn typecheck` (core + web + mobile) → `yarn workspace @calorie/core test` → `yarn workspace
@calorie/web build`. This enforces the repo's "code + tests stay green" rule automatically.

## Also in this change

- **Default-meal clearing** — `ProfilePatch.defaultMealCategory` now accepts `null` to clear the
  saved default (revert to the time-of-day guess), tightening the preferences API.
- **Mobile test fixes** — repaired two type errors in newly added mobile tests
  (`auth-db.profile.test.ts` clearing via `null`; `db.test.ts` mock spread signature).

## Verification

- `yarn typecheck` green for core / web / mobile; `yarn workspace @calorie/web build` compiles.
- `yarn workspace @calorie/core test` — **195 passed** (8 new insights tests).
