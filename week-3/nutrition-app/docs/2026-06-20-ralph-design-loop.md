---
title: 2026-06-20 — Ralph design loop: professional polish + cross-platform theme sync
layout: default
---

# 2026-06-20 — Ralph design loop: professional polish + cross-platform theme sync

## Summary

An iterative **Ralph Wiggum loop** drove a review→improve→verify cycle to take NutriTrack to a
"built by a real product team" bar across **both** the web and mobile apps. Each round audited
layout, spacing, color, typography, and the small details (loading / empty / error states), made
concrete code changes, and then re-verified quality with the **frontend-design skill**.
`yarn typecheck` was kept green on web and mobile throughout.

## What Ralph found

- **The app was already feature-complete and well-architected.** Every requested feature existed
  on both platforms: calorie-goal **progress ring** (green/amber/red), **macro breakdown** bar,
  **meal-category grouping** (Breakfast/Lunch/Dinner/Snack) as **cards**, a header with the app
  name + today's date, plus loading skeletons, empty states, accessible labels, focus rings, and
  reduced-motion support.
- **The brand had been migrated to a green-forward "NutriTrack" identity** (warm oat canvas,
  single brand green `#15663C`, red reserved strictly for danger / over-goal, Montserrat + Open
  Sans, AAA-minded contrast) — but the migration was **incomplete on mobile**.
- **Cross-platform drift:** the mobile `tokens.ts` and `Button.tsx` had been moved to the green
  system, while the mobile NativeWind `tailwind.config.js` still carried the older Sky-Blue
  palette and a stale oat shade — so class-driven UI rendered with one palette and inline-style
  colors with another. (Resolved during the loop; both now share one source of truth.)
- **Elevation was a "dark-theme leftover":** card shadows used near-black at high opacity
  (`rgb(0 0 0 / 0.25–0.6)` on web; `#000000` @ `0.35` on the mobile hero), which reads muddy on a
  light, warm canvas.

## What was improved

- **Cross-platform theme sync** — mobile `tailwind.config.js` aligned to the web green system and
  `tokens.ts` (brand green, oat `#F4F2EC` canvas, green/amber/red semantics, green-charcoal text),
  so both apps render from one consistent palette. Native splash / adaptive-icon background updated
  to the current oat (`#F4F2EC`).
- **Elevation retune for the light canvas** — soft, **green-charcoal-tinted** layered shadows
  (`rgb(23 39 30 / …)`) replaced the near-black shadow tokens on web (`card`, `elevated`) and the
  harsh mobile hero shadow, giving cards a premium, intentional lift instead of a heavy smudge.
- **Documentation** — `PLAN.md` "What We Improved" updated to describe the real current theme
  (it still referenced the retired chartreuse/Bricolage dark theme); `CLAUDE.md` and `README.md`
  goal-ring wording corrected from "coral" to "red" to match the shipped `#B3261E` over-goal state.

## How the design skill verified quality

The **frontend-design skill** set the bar — a distinctive, non-templated identity executed with
restraint and a solid quality floor — and each round was checked against it:

- **Distinctive identity:** green-forward oat palette + Montserrat/Open Sans reads as a real
  nutrition brand, not an AI default (it deliberately avoids the cream-serif-terracotta /
  black-acid-green clichés the skill calls out).
- **Restraint:** exactly one brand color for all primary/active states; red carries a single,
  honest meaning (danger / over-goal). The signature element — the calorie ring — stays the focal
  point while everything around it is quiet.
- **Quality floor confirmed:** responsive layouts, visible keyboard focus rings, reduced-motion
  support, loading skeletons, directional empty states, and plain-spoken error copy — all present
  on both platforms.

Verdict: the app meets the professional bar on web and mobile; remaining items are genuinely
*next* features (see Next Steps), not polish gaps.
