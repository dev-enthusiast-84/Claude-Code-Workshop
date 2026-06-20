import { NextResponse } from "next/server";

/**
 * Fixed-window rate limiter with a pluggable backing store.
 *
 * Default store is in-memory (single process). When the Upstash Redis REST env
 * vars are set, a shared Redis-backed store is used so limits hold across
 * serverless / multi-instance deployments:
 *
 *   - UPSTASH_REDIS_REST_URL   — e.g. https://<db>.upstash.io
 *   - UPSTASH_REDIS_REST_TOKEN — REST bearer token
 *
 * NOTE: in-memory state lives in a single process's memory; on serverless /
 * multi-instance deployments each instance has its own window, so it's only a
 * best-effort guard. Configure Upstash for correct global limits.
 */

interface Window {
  count: number;
  resetAt: number;
}

export interface RateLimitOptions {
  /** Unique name for the limited route (namespaces the bucket key). */
  name: string;
  /** Max requests allowed per window. */
  limit: number;
  /** Window length in milliseconds. */
  windowMs: number;
}

export interface RateLimitResult {
  ok: boolean;
  /** Seconds until the window resets (for Retry-After). */
  retryAfter: number;
}

/** Pull the client IP from x-forwarded-for (falls back to a constant key). */
export function clientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    // First entry is the original client.
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * The backing-store contract. `hit` records one request against `key` and
 * reports whether it is within `limit`. In-memory is synchronous; the Redis
 * store is async (network round-trip).
 */
interface RateLimitStore {
  hit(
    key: string,
    limit: number,
    windowMs: number
  ): RateLimitResult | Promise<RateLimitResult>;
}

/** Synchronous store variant (in-memory) — `hit` never returns a Promise. */
interface SyncRateLimitStore {
  hit(key: string, limit: number, windowMs: number): RateLimitResult;
}

// --- In-memory store (default, synchronous fast path) -----------------------

const buckets = new Map<string, Window>();

const memoryStore: SyncRateLimitStore = {
  hit(key, limit, windowMs): RateLimitResult {
    const now = Date.now();
    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return { ok: true, retryAfter: 0 };
    }
    existing.count += 1;
    if (existing.count > limit) {
      return {
        ok: false,
        retryAfter: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      };
    }
    return { ok: true, retryAfter: 0 };
  },
};

// --- Upstash Redis REST store (optional, async) -----------------------------

/**
 * Atomic-ish fixed window via Upstash's REST pipeline: INCR the counter, and on
 * the first hit set an EXPIRE matching the window. We read the remaining TTL to
 * compute Retry-After. Failing open (allow) on any Redis error keeps auth/AI
 * routes usable if Redis is briefly unavailable.
 */
function createUpstashStore(url: string, token: string): RateLimitStore {
  const base = url.replace(/\/+$/, "");
  async function pipeline(commands: unknown[][]): Promise<unknown[]> {
    const res = await fetch(`${base}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commands),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Upstash REST error ${res.status}`);
    // Pipeline returns an array of { result } | { error } in command order.
    return (await res.json()) as unknown[];
  }

  return {
    async hit(key, limit, windowMs): Promise<RateLimitResult> {
      const seconds = Math.max(1, Math.ceil(windowMs / 1000));
      try {
        const results = await pipeline([
          ["INCR", key],
          ["TTL", key],
        ]);
        const count = Number(
          (results[0] as { result?: number })?.result ?? 0
        );
        let ttl = Number((results[1] as { result?: number })?.result ?? -1);
        // First hit in this window (or key had no TTL): set the expiry.
        if (count === 1 || ttl < 0) {
          await pipeline([["EXPIRE", key, String(seconds)]]);
          ttl = seconds;
        }
        if (count > limit) {
          return { ok: false, retryAfter: Math.max(1, ttl) };
        }
        return { ok: true, retryAfter: 0 };
      } catch {
        // Fail open so a Redis outage doesn't lock everyone out.
        return { ok: true, retryAfter: 0 };
      }
    },
  };
}

// Select the store once at module load based on env presence.
function selectStore(): RateLimitStore {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return createUpstashStore(url, token);
  return memoryStore;
}

const store: RateLimitStore = selectStore();

function tooMany(retryAfter: number): NextResponse {
  return NextResponse.json(
    { error: "Too many requests. Please slow down and try again later." },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );
}

/**
 * Apply a fixed-window limit to `request` SYNCHRONOUSLY. Returns a 429
 * `NextResponse` when over the limit, or `null` when the request may proceed.
 *
 * This always uses the in-memory store so existing synchronous callers keep
 * working. To use the Upstash-backed store (when configured), call the async
 * `rateLimitAsync` instead.
 */
export function rateLimit(
  request: Request,
  opts: RateLimitOptions
): NextResponse | null {
  const key = `${opts.name}:${clientIp(request)}`;
  const result = memoryStore.hit(key, opts.limit, opts.windowMs);
  if (result.ok) return null;
  return tooMany(result.retryAfter);
}

/**
 * Async variant that uses the configured store (Upstash Redis when its env vars
 * are set, in-memory otherwise). Prefer this on serverless / multi-instance
 * deployments where a shared store is needed for correct global limits.
 */
export async function rateLimitAsync(
  request: Request,
  opts: RateLimitOptions
): Promise<NextResponse | null> {
  const key = `${opts.name}:${clientIp(request)}`;
  const result = await store.hit(key, opts.limit, opts.windowMs);
  if (result.ok) return null;
  return tooMany(result.retryAfter);
}

/** Test-only hook: clear all in-memory rate-limit windows. */
export function __resetRateLimits(): void {
  buckets.clear();
}

/** Occasionally evict expired buckets so the Map doesn't grow unbounded. */
function sweep(): void {
  const now = Date.now();
  for (const [key, win] of buckets) {
    if (win.resetAt <= now) buckets.delete(key);
  }
}

// Best-effort periodic cleanup; unref so it never holds the process open.
const sweeper = setInterval(sweep, 5 * 60 * 1000);
if (typeof sweeper.unref === "function") sweeper.unref();
