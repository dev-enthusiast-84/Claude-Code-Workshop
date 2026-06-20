---
title: 2026-06-20 — Barcode scanning (packaged foods)
layout: default
---

# 2026-06-20 — Barcode scanning for packaged foods

## Summary

Adds a fourth way to add food — **by barcode** — on both apps, backed by the free
[Open Food Facts](https://world.openfoodfacts.org) database (no API key, no per-lookup cost). It is
available to **all** users (including guests). Built by fanning out parallel web + mobile subagents
on a shared core foundation.

## Core (`@calorie/core`)

- `barcode.ts` (new) — `lookupBarcode(code, opts?): Promise<NutritionItem | null>` (throws a typed
  `NutritionError` on invalid/network/server failures, resolves `null` when not found),
  `offProductToItem` (pure mapper: prefers per-serving nutriments, falls back to per-100 g),
  `isValidBarcode`, `normalizeBarcode`. The result is a `NutritionItem`, so a scanned product flows
  through the existing `nutritionItemToFood` → add-to-log path unchanged. `fetchImpl` is injectable
  for testing. Covered by `__tests__/barcode.test.ts` (12 cases).

## Web

- `app/api/barcode/route.ts` (new) — `GET /api/barcode?code=` (Node runtime, `requireUser`) calls
  `lookupBarcode` **server-side** to avoid browser CORS; returns `{ item }` (nullable) or maps a
  `NutritionError` to its status + `{ error }`.
- `components/BarcodeLookup.tsx` (new) — numeric barcode input (gated by `isValidBarcode`), loading
  state, "No product found" empty state, friendly errors, and a result card with macros + "Add to
  log" (via the existing `onAddItem`).
- `components/AddFoodPanel.tsx` — new **Barcode** tab (ungated).

## Mobile

- `components/BarcodeScanner.tsx` (new) — `expo-camera` `CameraView` scanning EAN-13/8 + UPC-A/E
  with a debounced single-fire handler, `useCameraPermissions()` with a rationale + grant button,
  and a **manual-entry fallback** so it works without the camera. Looks up via `lookupBarcode`,
  shows the product, then adds it (`nutritionItemToFood`). Handles loading / not-found / error.
- `components/AddFoodPanel.tsx` — new **Scan** mode (ungated).
- `app.json` — `expo-camera` config plugin with a camera-permission string. (`expo-camera@~15`,
  SDK 51-compatible, added.)

## Verification

- `yarn typecheck` green for core / web / mobile; `yarn workspace @calorie/web build` compiles with
  `/api/barcode` registered; `app.json` valid JSON.
- `yarn workspace @calorie/core test` — **187 passed** (12 new barcode tests).
- Live scanning needs a physical device / simulator with a camera (mobile typecheck-verified here).
