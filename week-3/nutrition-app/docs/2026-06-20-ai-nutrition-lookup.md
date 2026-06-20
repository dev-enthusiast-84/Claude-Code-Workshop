---
title: 2026-06-20 — AI nutrition lookup (Gemini)
layout: default
---

# 2026-06-20 — AI nutrition lookup (Gemini): backend + frontend

## Summary

Added **Gemini-powered nutrition lookup** to both apps, giving users **three ways to add food**:
1. **Quick-add** from the existing seed/custom food list (unchanged).
2. **Describe (text)** — type a meal in plain English; Gemini returns per-food nutrition.
3. **Photo** — upload/take a meal photo; Gemini identifies the foods and estimates nutrition.

All added items persist to the existing SQLite log. Loading spinners and friendly error
messages are shown on both platforms.

## What was built

### Shared core (`@calorie/core`)
- `nutrition.ts` — a platform-agnostic Gemini client over the **REST API via `fetch`** (works in
  Node and React Native, no SDK):
  - `lookupNutritionByText(apiKey, description)` and
    `lookupNutritionByImage(apiKey, base64Data, mimeType)` → `NutritionResult { items, note? }`.
  - `NutritionItem` (name, servingSize, baseGrams, calories, protein, carbs, fat),
    `NutritionError`, `GEMINI_MODEL`, and `nutritionItemToFood(item)` (→ a `Food` snapshot usable
    by `addEntry`, id prefixed `ai-`, not written to the foods table).
  - Uses a structured `responseSchema` + `responseMimeType: "application/json"` so Gemini returns
    strict JSON; numbers are normalized/clamped after parsing.
- `ids.ts` — `genId()` (crypto.randomUUID with a Hermes-safe fallback).

### Web (`apps/web`)
- `next.config.mjs` now loads the **monorepo-root `.env`** (Next only auto-loads app-dir env), so
  `process.env.GEMINI_API_KEY` is available to server routes. Also set
  `eslint.ignoreDuringBuilds` (type safety is enforced via `tsc` separately; the bundled
  eslint-next parser doesn't resolve under workspace hoisting).
- Route Handlers (Node runtime): `POST /api/nutrition/text` (JSON `{description}`) and
  `POST /api/nutrition/image` (`multipart/form-data` with an `image` file → base64). Errors map to
  `NutritionError.status` (or 400/500/502) with `{ error }`.
- UI: `AddFoodPanel` (tabs: Quick / Describe / Photo), `TextLookup`, `PhotoLookup` (with image
  preview + multi-item checkboxes to confirm before adding), and a shared `Spinner`.

### Mobile (`apps/mobile`)
- Calls Gemini **directly** (no server) via the core functions, key from
  `EXPO_PUBLIC_GEMINI_API_KEY` (`src/lib/aiKey.ts`; `.env` + `.env.example` added). Uses
  `expo-image-picker` (library/camera, `base64: true`) for photos; `app.json` gained the
  `expo-image-picker` plugin with permission strings.
- UI mirrors web: `AddFoodPanel` + `TextLookup` + `PhotoLookup` with `ActivityIndicator`
  spinners and inline error text.

## Key decisions & rationale

- **Model: `gemini-2.5-flash`** — fast, multimodal (handles text + image), supports structured
  JSON output. Kept as a single `GEMINI_MODEL` constant for easy swapping. (The account also
  exposes 3.x preview models; 2.5-flash chosen as a stable default.)
- **REST + fetch in shared core, not an SDK** — one implementation runs on both Node (web routes)
  and React Native (mobile), keeping the logic truly shared and dependency-light.
- **Structured output via `responseSchema`** — guarantees parseable JSON and avoids brittle
  free-text parsing; we still defensively normalize/clamp the numbers.
- **Where the key lives (intentional asymmetry, mirrors the storage split):**
  - Web keeps the key **server-side** (`GEMINI_API_KEY`, loaded from root `.env`); the browser
    only talks to our routes.
  - Mobile has no server, so it calls Gemini directly with `EXPO_PUBLIC_GEMINI_API_KEY`. This is
    acceptable for a local, no-account app; a production app would proxy through a backend.
- **AI items don't pollute the foods table** — `nutritionItemToFood` builds an ephemeral `Food`;
  `addEntry` stores it as a log **snapshot**, so AI lookups persist as log entries without
  creating permanent food rows.
- **Confirm-before-add for photos** — Gemini often returns multiple items from one photo, so the
  UI shows all of them with checkboxes (default selected) and an explicit "Add selected".

## Verification

- Core typechecks; web typechecks; web `build` compiles with both nutrition routes registered.
- **Live Gemini calls against the running server:**
  - Text: "two scrambled eggs and a slice of whole wheat toast with butter" → 2 structured items.
  - Image: posted a real JPEG → 2 items returned with a model `note`; the route surfaced Gemini's
    own 400 gracefully when sent a non-image.
  - `/api/nutrition/image` returns 400 when no file is supplied.
- Mobile typechecks; a simulator run requires Xcode/Android Studio (not exercised here).

## Follow-ups

- Mobile embeds the key in the app bundle (`EXPO_PUBLIC_*`); revisit with a proxy if this ships.
- Consider letting users tweak AI estimates (serving/amount) before adding.
