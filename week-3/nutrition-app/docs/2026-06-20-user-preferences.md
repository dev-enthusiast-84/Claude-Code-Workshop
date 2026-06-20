---
title: 2026-06-20 — User preferences: macro targets + default meal
layout: default
---

# 2026-06-20 — User preferences: custom macro targets + default meal category

## Summary

First slice of the **User preferences** roadmap item. Adds two persisted, per-user
preferences across **both** apps (web + mobile), wired through the shared `@calorie/core`
model so the two platforms stay in lockstep:

- **Custom macro targets** — daily protein / carbs / fat goals in grams. When unset, targets
  are derived from the calorie goal via a balanced default split (30 / 40 / 30 of calories;
  4 / 4 / 9 kcal per gram). Surfaced as **progress bars** in the day's macro breakdown.
- **Default meal category** — the meal (Breakfast / Lunch / Dinner / Snack) preselected when
  adding food. When unset, the app keeps its time-of-day guess.

(Units — metric/imperial — already shipped earlier and remain a preference.)

## What changed

**Core (`@calorie/core`)**

- `types.ts` — `User` / `PublicUser` / `ProfilePatch` gained `proteinTargetG`, `carbsTargetG`,
  `fatTargetG`, and `defaultMealCategory`.
- `preferences.ts` (new) — `defaultMacroTargets`, `resolveMacroTargets`, `hasCustomMacroTargets`,
  `normalizeMacroTarget`, `macroProgress` / `macroProgressForTotals`, and
  `resolveDefaultMealCategory`. Fully unit-tested (`__tests__/preferences.test.ts`, 15 cases).
- `schema.ts` — four new `users` columns plus idempotent `ALTER TABLE` migrations so existing
  databases upgrade in place.

**Web** — `auth-db.ts` row mapper + `updateProfile` persist the new columns; `/api/profile`
already forwards a `ProfilePatch`. `SettingsPanel` gained a **Macro targets** editor
(members-only, with "Use defaults") and a **Default meal** picker. The day view threads resolved
targets into `CalorieGoalHero` → `MacroBar`, and the add panel preselects the saved meal.

**Mobile** — `auth-db.ts` mapper + `nativeStorage.updateProfile` persist the new columns; the
Settings screen mirrors the web editor (macro targets card + default-meal buttons); `MacroBar`
shows the same per-macro progress; `AddFoodPanel` preselects the saved meal.

## Design / behavior notes

- A macro target of **0 (or blank) clears** the custom value and falls back to the calorie-goal
  default — so "Use defaults" is just saving zeros.
- Custom macro targets share the **calorie-goal entitlement** (members-only); the default-meal
  preference is available to everyone.
- `MacroBar` is backward compatible: without a `targets` prop it still shows each macro's share
  of total weight.

## Theme (web)

Added a **Light / Dark / System** theme control on web, surfaced in Settings:

- Per-device preference stored in `localStorage`; applied by toggling the `light`/`dark` class on
  `<html>`. A small blocking script in `<head>` (`ThemeScript`) sets the class before first paint
  so there's **no flash**; `ThemeProvider` then manages it and tracks the OS when set to "System".
- **Default is the oat (light) theme** — the brand's primary surface — with dark/system opt-in.
- Mobile currently ships the oat theme; a mobile dark mode is a follow-up (it requires migrating
  the NativeWind hex tokens to CSS variables so the palette can switch at runtime).

## Verification

- `yarn typecheck` green for core, web, and mobile; `yarn workspace @calorie/web build` succeeds
  (validates the theme provider / no-flash script).
- `yarn workspace @calorie/core test` — **166 passed** (15 new).
