---
title: 2026-06-20 — Unified AAA color palette
layout: default
---

# 2026-06-20 — Unified, AAA-accessible color palette

## Problem

The UI mixed competing accents on a single screen — a **blue** active tab, a **red** primary
button, and navy text — so it didn't read as one coherent product, and several pairings weren't
accessible.

## Fix

Retuned the semantic design tokens (web `globals.css` + `tailwind.config.ts`; mobile
`tailwind.config.js` + `ui/tokens.ts`) to **one green-forward "nutrition" system**, shared across
both apps so they look like one product:

- **Single primary brand** `#15663C` (green) for ALL primary actions + active/selected states
  (the blue tab + red button mismatch is gone — both are brand green now).
- **Red `#B3261E` reserved strictly for danger / over-goal** (and the "fat" macro accent).
- Warm-neutral canvas/surfaces; distinct macro accents (protein green / carbs amber / fat red).
- A coherent **dark** variant of the same hues (brighter brand green for dark backgrounds).

## Accessibility (WCAG AAA-minded)

Body text meets AAA (≥7:1): fg ~15.6:1, fg-muted ~8.4:1, brand-fg ~10.3:1, danger/success/warning
"ink" text 8–9:1. UI/large text + button labels meet ≥4.5:1 (e.g. white on brand green ~5.3:1).
Inline error/success text uses darker `-ink` tokens to clear AAA. `fg-subtle` (~5.3:1) is reserved
for placeholders/large-only.

All hardcoded blue/red/sky/navy utility classes were audited out of components so everything flows
through the tokens; the official multi-color Google logo SVG is intentionally preserved.

## Verification

Web `tsc` clean + **168 tests** (added `palette.test.ts`); mobile `tsc` clean + **89 tests**
(added `tokens.test.ts`). A guest-login runtime error seen during review was a **stale dev server
on a pre-migration DB** — `db.ts` runs `USER_COLUMN_MIGRATIONS` idempotently on startup, so a
restart self-heals it; guest login verified returning 201 + session.
