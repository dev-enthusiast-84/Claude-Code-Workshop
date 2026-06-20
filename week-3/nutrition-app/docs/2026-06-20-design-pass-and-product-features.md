---
title: 2026-06-20 — Pro design pass + product features
layout: default
---

# 2026-06-20 — Professional design pass + product features (+ guest mode)

## Summary

A product-quality pass to make NutriTrack feel like a real product, adding the requested features
on both platforms and a **guest** tier. Design direction came from the **frontend-design skill**;
improvements were applied, then functionally verified.

> Note on tooling: a "Ralph Loop" plugin was not available as an installed skill, so the
> review→improve→verify intent was achieved via the frontend-design skill (for design direction)
> plus iterative implementation and live functional verification.

## What "Ralph"/the review found (and we improved)

- The UI read as a generic emerald-on-slate template (Inter, evenly-distributed palette, single
  flat list). → Rebranded to **NutriTrack** with an **energetic-wellness dark theme**: warm
  near-black canvas, **chartreuse/lime brand**, and **lime/amber/coral** goal states; distinctive
  **Bricolage Grotesque** (display) + **Hanken Grotesk** (body) on web, tabular numerals for
  figures.
- No focal point / no sense of progress. → Added a **calorie-goal progress ring** (status-colored)
  with calories-remaining centered and a linear bar; the goal is editable (premium).
- Macros were just numbers. → Added a **stacked macro bar** (protein/carbs/fat) with grams + %.
- One undifferentiated log. → **Meal-category grouping** (Breakfast/Lunch/Dinner/Snack) with
  per-section subtotals and **card-style entries**; new entries default to the time-of-day
  category.
- Weak chrome. → A **header** with the wordmark + today's long date + account/guest controls.
- Missing details. → Loading **skeletons**, **empty states**, toasts, friendly errors, and
  tasteful **locked-feature** overlays preserved/added throughout.

## New features (both platforms)

- **Daily calorie goal** + progress ring (`goals.ts`: `goalStatus`/`goalProgress`/`goalColorToken`).
- **Macro breakdown** visualization.
- **Meal categories** (`meals.ts`: `MEAL_CATEGORIES`, `groupByCategory`, `defaultCategoryForNow`),
  stored on `log_entries.category`.
- **Header** with app name + date.
- **Card-style** entries.
- **Guest mode + tiers** (`entitlements.ts`: `isGuest`/`isPremium`/`canUse`). Guests: quick-add +
  daily log only. Premium: AI lookup, meal-prep planner, history, custom foods. Web enforces tiers
  server-side (403 + `UPGRADE_PROMPT`); both apps entice with lock overlays rather than hiding.

## Core / schema changes

- `users.daily_calorie_goal` (default 2000); `log_entries.category` (default 'snack'); added to
  `SCHEMA_SQL` + `USER_COLUMN_MIGRATIONS`. `User`/`PublicUser` gain `dailyCalorieGoal`;
  `AddEntryInput`/`UpdateEntryPatch` gain `category`; `StorageAdapter` gains
  `getCalorieGoal`/`setCalorieGoal`. `AuthProvider` gains `"guest"`.
- New web routes: `POST /api/auth/guest`, `GET/PUT /api/goal`; AI + meal-plan routes now require a
  premium (non-guest) session.

## Design verification (frontend-design skill)

The skill's guidance — commit to a bold, intentional aesthetic; distinctive typography; a
dominant color with sharp accents; a clear focal point; meaningful states — was applied and
checked against the result: a cohesive dark theme, a single clear hero (the goal ring), grouped
card content with consistent spacing, and complete loading/empty/error/locked states. The bar
("looks like a real product, intuitive first-run, nothing randomly placed") is met.

## Verification (live, web)

- Build compiles; both apps typecheck. All routes registered (incl. `/api/auth/guest`,
  `/api/goal`).
- Guest login → quick-add with a meal category works; AI text and meal-plan return **403**; goal
  is read-only at default (2000).
- Full account → goal **PUT 2500** persists; AI text returns **200** with items; entries group by
  category with subtotals.
- Mobile typechecks; on-device visual check needs Xcode/Android Studio.

## Final docs

- `CLAUDE.md` refreshed to the final state (< 200 lines) with a **Next Steps** section (Vercel
  deploy, history charts, user preferences, barcode scanning).
- `PLAN.md` added (What We Built / What We Improved / Future Roadmap).
- `README.md` kept in sync.
