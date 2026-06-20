---
title: 2026-06-20 — Weekly meal-prep grocery planner
layout: default
---

# 2026-06-20 — Weekly meal-prep grocery planner

## Summary

Added a **meal-prep planner** to both apps: plan foods across the **upcoming 7 days** and get an
auto-generated, consolidated **grocery list** (aggregated by food, with totals). Implemented as a
second view ("Log" ↔ "Meal Prep") so the existing tracker is untouched.

## What was built

### Shared core (`@calorie/core`)
- Types `MealPlanEntry` (planId, planDate, food snapshot, unit, amount) and `GroceryItem`
  (name, servingSize, totalServings, totalGrams, calories, entryCount).
- `date.upcomingWeek()` — 7 forward day-keys from today.
- `grocery.buildGroceryList(entries)` — aggregates planned entries into one line per food
  (case-insensitive), summing servings/grams/calories; sorted by name. **Shared by both apps** so
  the grocery list is identical everywhere.
- `schema.SCHEMA_SQL` gained a `meal_plan_entries` table (+ `idx_plan_date`), auto-created on
  startup (idempotent `CREATE TABLE IF NOT EXISTS`).
- `StorageAdapter` extended with `getMealPlan`, `addMealPlanEntry`, `removeMealPlanEntry`,
  `clearMealPlan` (+ `AddMealPlanInput`). `entryTotals` was generalized to accept a `ScalableEntry`
  (`Pick<LogEntry,"food"|"unit"|"amount">`) so it works for both logged and planned entries.

### Web (`apps/web`)
- `queries.ts` meal-plan CRUD on `meal_plan_entries` (mirrors the log mappers); Route Handlers
  `GET/POST/DELETE /api/meal-plan` and `DELETE /api/meal-plan/[planId]`; `webStorage` implements
  the new adapter methods via fetch.
- UI: a top-level **Log / Meal Prep** tab switch; `MealPlanner` (upcoming-week strip with per-day
  planned-calorie subtotals, add/remove planned foods) and `GroceryList` (consolidated list +
  totals + "Clear week").

### Mobile (`apps/mobile`)
- `nativeStorage` implements the new adapter methods over `expo-sqlite`; same `MealPlanner` +
  `GroceryList` components in React Native + NativeWind, behind a Log / Meal Prep switch on the
  main screen.

## Key decisions & rationale

- **Planner is a separate table, not the log** — planned meals are intentionally distinct from
  what you actually ate. `meal_plan_entries` mirrors `log_entries` (snapshot columns) so the same
  food/unit/amount model and scaling apply.
- **Aggregation lives in core** (`buildGroceryList`), fed by the adapter's `getMealPlan`. Keeping
  the rollup in shared code (rather than per-platform SQL) guarantees the web and mobile grocery
  lists match exactly and keeps the SQL simple.
- **"Upcoming week" = today + next 6 days** — matches the existing 7-day history convention,
  forward instead of backward.
- **Generalized `entryTotals`** to a structural type instead of duplicating the scaling math for
  planned entries.

## Verification

- Core, web, and mobile all typecheck clean.
- Live web API: added 2× Chicken Breast (today + in 2 days) and 1× White Rice (today) to the
  plan → `GET /api/meal-plan` returned all 3 across the correct dates. (The client aggregates
  these via `buildGroceryList`: e.g. chicken rolls up to 2 servings / 200 g / 330 kcal.)
- Mobile: typecheck clean; on-device run needs Xcode/Android Studio.

## Follow-ups

- Could let users set planned `amount`/`unit` (currently quick-add as 1 serving).
- A "copy day" / "duplicate week" shortcut would speed up real meal prep.
