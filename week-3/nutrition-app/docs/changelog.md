---
title: Release notes & decision log
layout: default
---

# Release notes & decision log

Dated logs of meaningful features and architectural decisions (newest topics last). This is the
**build history for contributors** — if you're here to *use* the app, see the
**[User guide](./user-guide.html)** instead. ← [Back to overview](./index.html)

## Build & feature log

- [Initial build: web + mobile calorie tracker](./2026-06-20-initial-build.html)
- [AI nutrition lookup (Gemini): backend + frontend](./2026-06-20-ai-nutrition-lookup.html)
- [Weekly meal-prep grocery planner](./2026-06-20-meal-prep-grocery-planner.html)
- [Login / sign-up (per-device accounts)](./2026-06-20-auth-login-signup.html)
- [Profile, units & BMI-based goals](./2026-06-20-profile-units-bmi.html)
- [User preferences: macro targets + default meal](./2026-06-20-user-preferences.html)
- [Food-history trend charts (30-day)](./2026-06-20-food-history-charts.html)
- [Barcode scanning (packaged foods)](./2026-06-20-barcode-scanning.html)
- [Streaks & insights + CI pipeline](./2026-06-20-insights-and-ci.html)
- [Deployment config (Vercel + EAS) + real email transport](./2026-06-20-deployment-and-email.html)
- [Cross-device sync (design)](./2026-06-20-cross-device-sync-design.html)
- [Security / performance / memory audit + fixes](./2026-06-20-security-perf-memory-audit.html)
- [Reminders & notifications (Phase 1)](./2026-06-20-reminders-phase1.html) · [roadmap (Phases 2–3)](./notifications-roadmap.html)

## Design & UX log

- [Enterprise UX polish + docs site](./2026-06-20-ux-and-docs-site.html)
- [Pro design pass + product features](./2026-06-20-design-pass-and-product-features.html)
- [Unified AAA color palette](./2026-06-20-color-palette-aaa.html)
- [Clouducate "oat" rebrand](./2026-06-20-clouducate-oat-rebrand.html)
- [Ralph design loop: professional polish + cross-platform theme sync](./2026-06-20-ralph-design-loop.html)

---

## For contributors

**Add a new entry:** drop a `docs/YYYY-MM-DD-slug.md` file (with the same front matter as the
existing logs) and add one bullet linking to its `.html` page above. Keep the **user-facing**
[Feature guide](./user-guide.html) in sync when a change affects how the app is used.

**Publishing the site (GitHub Pages):**

1. **Deploy from a branch** — Settings → Pages → *Deploy from a branch* → branch `main`, folder
   `/docs`. GitHub builds the Jekyll site automatically.
2. **GitHub Actions** — Settings → Pages → *Source: GitHub Actions*; the workflow at
   `.github/workflows/pages.yml` builds from `./docs` on every push to `main`.

See [`docs/README.md`](./README.html) for details.
