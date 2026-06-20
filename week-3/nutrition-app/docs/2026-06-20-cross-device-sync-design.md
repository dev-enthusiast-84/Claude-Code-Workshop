---
title: 2026-06-20 — Cross-device sync (design)
layout: default
---

# 2026-06-20 — Cross-device sync (design, not yet shipped)

## Why this is a design doc, not a feature

Today persistence is **per-device**: web uses server-side SQLite (`apps/web/data/calorie.db`),
mobile uses on-device `expo-sqlite`. There is no shared server of record, so the same account on
two devices sees two independent datasets. True cross-device sync needs a **hosted backend** and a
real account/token system — it cannot be implemented purely in this repo without standing up
infrastructure (and, on Vercel, the local SQLite file is ephemeral anyway). This documents the
intended design so the build is a well-scoped follow-up rather than a guess.

## What already helps

- Both platforms target the **same `StorageAdapter` contract** and the **same `SCHEMA_SQL`**, so
  swapping the backing store is localized to `webStorage.ts` / `nativeStorage.ts`.
- Rows already carry `user_id`; log/plan rows carry timestamps (`added_at`) and stable ids.

## Proposed design

1. **Hosted Postgres** (e.g. Neon/Supabase) as the system of record; reuse `SCHEMA_SQL` shapes.
   Replace the web app's file-SQLite with the hosted DB first (also fixes Vercel's ephemeral disk).
2. **Sync API** (extend the existing Route Handlers): `GET /api/sync?since=<cursor>` returns rows
   changed since a per-user cursor; `POST /api/sync` accepts a batch of local mutations.
3. **Change tracking**: add `updated_at` and a soft-delete `deleted_at` (tombstones) to
   `log_entries`, `foods`, `meal_plan_entries`; sync by `(user_id, updated_at)` watermark.
4. **Conflict resolution**: last-write-wins per row by `updated_at` is sufficient for this data
   (entries are independent); the food **snapshot** on each log entry already prevents historical
   rewrites.
5. **Mobile**: keep `expo-sqlite` as an **offline cache**; a background sync worker pushes local
   mutations and pulls the changed set, reconciling by id. Web can talk to the API directly.
6. **Auth**: issue a signed token at login usable by both clients (the web session secret +
   mobile token already exist in spirit); scope every sync call by `user_id`.

## Rollout

DB migration → web cutover to hosted DB → add sync endpoints + change columns → mobile offline
queue + reconcile → enable on a flag. Each step is independently shippable and testable.
