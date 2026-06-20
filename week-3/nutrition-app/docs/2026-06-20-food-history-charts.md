---
title: 2026-06-20 — Food-history trend charts (30-day)
layout: default
---

# 2026-06-20 — Food-history trend charts (calories + macros, 30-day)

## Summary

Adds a **30-day food-history trends chart** to the Health view on **both** apps. Users toggle
between **Calories / Protein / Carbs / Fat** and see a daily bar trend over the last month, with a
dashed **average** reference line and **avg-per-day / days-logged / total** summary tiles. Built on
a shared `@calorie/core` foundation so the two platforms stay in lockstep.

This phase was built by **fanning out parallel subagents** on disjoint file sets (web chart,
mobile chart) after the core foundation was laid centrally.

## Core (`@calorie/core`)

- `types.ts` — new `DayMacroTotal { date, calories, protein, carbs, fat }`.
- `storage.ts` — `StorageAdapter` gained an optional `getMacroSummary(from, to)` (optional so the
  two platforms could be implemented independently/in parallel).
- `date.ts` — `lastNDays(n)` and `monthDayLabel(dateKey)` helpers.
- `history.ts` (new) — `HISTORY_METRICS`, `HistoryMetric`, `buildHistorySeries` (zero-fills gaps),
  `metricValue`, and `historyStats` (average over logged days, max, total, days-logged). Unit
  tested in `__tests__/history.test.ts` (9 cases, incl. `lastNDays`/`monthDayLabel`).

## Web

- `lib/queries.ts` — `getMacroSummary(userId, from, to)` mirrors `getSummary`'s serving/gram
  scaling CASE, applied to calories + each macro.
- `app/api/history/route.ts` (new) — `GET /api/history?from=&to=` (Node runtime, `requireUser`).
- `lib/webStorage.ts` — implements `getMacroSummary` against the new route.
- `components/FoodHistoryChart.tsx` (new) — metric toggle, average line, stat tiles, thinned axis
  labels, per-bar tooltips, loading skeleton + empty state, `role="img"` chart. Design tokens only.
- `components/HealthView.tsx` — fetches `lastNDays(30)` and renders the chart.

## Mobile

- `lib/nativeStorage.ts` — `getMacroSummary` summing scaled calories + macros per day from
  on-device SQLite (same factor as `getSummary`), user-scoped.
- `components/FoodHistoryChart.tsx` (new) — `SegmentedControl` metric toggle, View-based bars
  colored per metric (`macroColors`), stat row, thinned labels, Skeleton loading + empty state.
- `components/HealthView.tsx` — loads `lastNDays(30)` and renders the chart after the existing
  history strip.

## Verification

- `yarn typecheck` green for core / web / mobile; `yarn workspace @calorie/web build` succeeds
  (the new `/api/history` route is registered).
- `yarn workspace @calorie/core test` — **175 passed** (9 new history tests).
