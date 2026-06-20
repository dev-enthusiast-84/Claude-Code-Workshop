---
title: 2026-06-20 — Security / performance / memory audit + fixes
layout: default
---

# 2026-06-20 — Security / performance / memory audit + fixes

A three-track audit (OWASP-style security, performance, memory/lifecycle) across web + mobile +
core, conducted by parallel auditor agents, followed by fixes (parallel fix agents over disjoint
file sets). All fixes verified: `yarn typecheck` green (core/web/mobile), `yarn workspace
@calorie/core test` **206 passing**, `yarn workspace @calorie/web build` compiles.

## Security (OWASP)

- **[High] Apple `id_token` signature now verified** — `apps/web/.../auth/apple/callback`: fetches
  Apple JWKS (cached), selects by `kid`, verifies the RS256 signature with `node:crypto`, and
  validates `iss`/`aud`/`exp` before trusting `email`. (Was a base64 decode → account-takeover.)
- **[High] Prod session secret** — `lib/session.ts` throws if `AUTH_SECRET` is unset in production
  (no more silent dev-secret fallback that would let cookies be forged).
- **[Med] CSPRNG verification codes** — `core/auth.ts` uses `crypto.getRandomValues` (was
  `Math.random`).
- **[Med] Rate limiting** — in-memory fixed-window limiter on `auth/{login,signup,verify,resend}`
  and `barcode`/`nutrition/*` (429 + `Retry-After`; noted that serverless needs a shared store).
- **[Med] Upload + payload limits** — image endpoint enforces `image/*` MIME + ~8 MB cap; text
  endpoint caps descriptions at ~2000 chars.
- **[Low→Med] Write validation** — recipe items' and log entries' nested `food` are now
  `validateFood`/`normalizeFood`-checked before persistence; recipe `items` capped at 100.
- **[Low] No upstream-error leakage** — Gemini errors return generic client messages (no status
  body slice).
- **[Low] Security headers** — `next.config.mjs` sends `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy`, and prod `HSTS`.
- **Confirmed safe:** all SQL is parameterized; every query is `user_id`-scoped (no IDOR); barcode
  SSRF is constrained to digits; `GEMINI_API_KEY` is server-only on web.

## Performance

- **[High] `listRecipes` N+1 (web)** — replaced per-recipe item queries with a single JOIN grouped
  in JS.
- **[High] Mobile Health 7×`getLog` N+1** — added `getEntriesInRange(from, to)` to the
  `StorageAdapter` (one SQL query); mobile `HealthView` now does a single range read.
- **[High] Missing index** — `idx_foods_custom_user` on `foods(is_custom, user_id)` for the
  every-load `listFoods` filter.
- **Confirmed good:** debounced search, memoized list rows + derived totals, `useThemeColors`
  context-cached, per-user log indexes.

## Memory / lifecycle

- **[High] BarcodeScanner** rescan `setTimeout` now tracked in a ref + cleared on unmount.
- **[Med] Toast** timers tracked + cleared on dismiss and provider unmount.
- **[Med] PhotoLookup (mobile)** drops the large base64 after analysis.
- **[Med] Async-unmount guards** added to the 6 AI/barcode lookup components (web + mobile).
- **[Low] FoodList** row success-timer gets an unmount cleanup.

## Deferred (documented follow-ups)

OAuth **PKCE** + server-bound `state`; a **shared-store rate limiter** (Redis) for serverless; a
strict **CSP**; **prepared-statement caching** for the `node:sqlite` fallback path; mobile theme in
`AsyncStorage` instead of `expo-secure-store`. (The `EXPO_PUBLIC_GEMINI_API_KEY` bundle exposure is
the intended mobile design — restrict the key by bundle id / quota.)
