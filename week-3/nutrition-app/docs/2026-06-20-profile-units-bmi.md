---
title: 2026-06-20 — Profile, units & BMI-based goals
layout: default
---

# 2026-06-20 — Profile section, unit system & BMI-based goals

## Summary

Added a **profile & settings** experience plus the shared foundation for unit preferences, a
**BMI calculator that sets the calorie goal**, a **weekly health profile**, and **AI healthy
alternatives**. The shared core is complete and fully tested; the **web** profile/settings UI is
implemented and verified. **Mobile parity + the health-profile view + imagery + history chart are
still pending** (the parallel build agents were blocked by a transient Anthropic API 529 overload).

## Shared core (`@calorie/core`) — complete + tested (151 core tests, ~99.8%)
- `units.ts` — `UnitSystem` + metric/imperial conversions and formatters (`formatBodyWeight`,
  `formatHeight`, `formatFoodWeight`, `foodAmountUnitLabel`, `foodAmountToGrams`,
  `gramsToFoodAmount`).
- `bmi.ts` — `computeBMI`, `bmiCategory`, `recommendedCalorieGoal` (Mifflin–St Jeor with
  documented sex-neutral/age/activity assumptions, nudged by BMI category).
- `health.ts` — `buildHealthProfile(entries, goal)` (avg calories, macro split, insights, top
  foods) and `recommendGoalFromProfile(...)` (blends BMI rec + recent intake).
- `nutrition.ts` — `suggestHealthyAlternatives(apiKey, summary)` (Gemini, premium).
- Types: `User`/`PublicUser` gained optional `unitSystem`/`heightCm`/`weightKg`; `ProfilePatch`.
  `StorageAdapter` gained optional `getProfile`/`updateProfile`. Schema: `users.unit_system`,
  `height_cm`, `weight_kg` (+ migrations).

## Web — implemented + tested
- `auth-db.ts` maps the new profile columns; `getProfile`/`updateProfile` added.
- `GET`/`PATCH /api/profile` (auth-gated); `webStorage` implements `getProfile`/`updateProfile`.
- **Header → "Profile & settings"** modal (`SettingsPanel`): account info, a **metric/imperial
  unit toggle**, and a **BMI calculator** (height/weight in the user's units → BMI + category →
  "Set my daily goal from BMI" → `recommendedCalorieGoal` → persisted). BMI editing is
  premium-gated for guests.
- Tests: `tests/api/profile.test.ts` + `auth-db.updateProfile` (142 web tests pass); build clean.

## Decisions
- **`updateProfile` is a partial PATCH** (only provided fields change); goal clamped via
  `normalizeGoal`; unit system normalized to metric/imperial.
- **`getProfile`/`updateProfile` are optional on `StorageAdapter`** so the apps stayed green while
  the UI lands incrementally (the methods are implemented concretely where wired).
- **"g vs lb" = a unit-system preference**: metric shows g/kg/cm, imperial shows oz/lb/in; food
  gram-mode amounts convert on entry/display while grams stay the storage unit.

## Pending (next, when the build agents are available)
- Mobile: `nativeStorage` profile methods + a settings screen mirroring web.
- Both: the **health-profile view** (insights, top foods, "suggest healthy swaps", "adjust goal")
  and the `/api/health-profile` + `/api/health/alternatives` web routes.
- **Imagery** (curated food photos) + a **7-day history chart** on both platforms.
