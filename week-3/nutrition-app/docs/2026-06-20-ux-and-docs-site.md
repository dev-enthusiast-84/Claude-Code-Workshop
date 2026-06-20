---
title: 2026-06-20 — Enterprise UX polish + docs site
layout: default
---

# 2026-06-20 — Enterprise-grade UX polish + GitHub Pages docs site

## Summary

Two parallel quality features:
1. **Enterprise-grade UX** across both apps — a shared design-system, responsive premium layouts,
   performance work, and accessibility — without changing any feature or data flow.
2. **GitHub Pages documentation site** generated from `docs/`.

## UX polish (web + mobile)

Both apps were rebranded to **"NutriTrack"** and refactored onto a cohesive design system. Built
in parallel by separate agents (disjoint app directories).

- **Design system:** semantic Tailwind/NativeWind tokens (canvas/surface/border/foreground/
  brand/danger/etc., radii, shadows, type scale) + reusable primitives in `src/components/ui/`
  (Button, Card, Input/Field, Badge, Tabs/SegmentedControl, Skeleton, EmptyState; web also adds
  Toast). All existing components refactored to use them.
- **Layout:** app-shell header with brand mark; web widens to `max-w-6xl` with two-column layouts
  on large screens (food list + sticky log; planner + grocery side by side); mobile gains a
  branded header, safe-area + keyboard-aware scrolling, and a polished segmented control.
- **Interactions/a11y:** loading **skeletons** (not just spinners), helpful empty states, toast/
  inline feedback, focus-visible rings, `prefers-reduced-motion`, semantic landmarks, labels,
  and ARIA on tabs/toggles/alerts. Light theme variables wired (dark default).
- **Performance:** `useMemo` for filtered foods/totals/grocery aggregation, `React.memo` +
  `useCallback` on list rows/handlers, and a **debounced search** input. No UI/icon libraries
  added — bundle stays lean.

Verification: web + mobile `tsc --noEmit` clean; web `build` compiles; the live web UI renders as
"NutriTrack". Mobile is type-correct/bundleable (simulator needs Xcode/Android Studio).

## Docs site (GitHub Pages)

- Jekyll site served from `/docs` using the Cayman remote theme: `docs/_config.yml`,
  `docs/index.md` (overview, features, stack, run, architecture, an extensible **Decision log**
  index), `docs/architecture.md`, and front matter added to each dated log.
- `.github/workflows/pages.yml` deploys the site via GitHub Actions (artifact = built `_site`).
- **Enable Pages** either way: Settings → Pages → *Deploy from a branch* (`main`, `/docs`) **or**
  *Source: GitHub Actions*.

## Decision: build the design system once, refactor onto it

Rather than restyling components ad hoc, each app got a small `ui/` primitive layer + tokens so
future features (e.g. auth screens) inherit a consistent, premium look automatically. UX polish
was sequenced before login so the upcoming auth screens adopt the new system.
