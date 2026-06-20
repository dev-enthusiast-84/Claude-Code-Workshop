import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { PublicUser } from "@calorie/core";
import { getUserById, toPublicUser } from "./auth-db";

/**
 * Stateless signed-cookie sessions. The cookie value is `userId.signature`
 * where signature = HMAC-SHA256(userId) using AUTH_SECRET. There is no
 * server-side session store; verification is a single HMAC check.
 */

const COOKIE_NAME = "calorie_session";

// Dev fallback so the app works without configuration. Set AUTH_SECRET in
// production to a long random string.
const DEV_SECRET = "calorie-dev-secret-change-me";

function secret(): string {
  const configured = process.env.AUTH_SECRET;
  if (configured) return configured;
  // Never sign/verify sessions with the hardcoded dev secret in production:
  // it would let anyone forge a valid session cookie.
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "AUTH_SECRET is required in production. Set it to a long random string."
    );
  }
  return DEV_SECRET;
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("hex");
}

function verifySignature(value: string, signature: string): boolean {
  const expected = sign(value);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: process.env.NODE_ENV === "production",
  maxAge: 60 * 60 * 24 * 30, // 30 days
};

/** Create a signed session cookie for the given user id. */
export function setSession(userId: string): void {
  const token = `${userId}.${sign(userId)}`;
  cookies().set(COOKIE_NAME, token, COOKIE_OPTIONS);
}

/** Remove the session cookie. */
export function clearSession(): void {
  cookies().set(COOKIE_NAME, "", { ...COOKIE_OPTIONS, maxAge: 0 });
}

/** The authenticated user id from the cookie, or null if missing/invalid. */
export function getSessionUserId(): string | null {
  const raw = cookies().get(COOKIE_NAME)?.value;
  if (!raw) return null;
  const sep = raw.lastIndexOf(".");
  if (sep <= 0) return null;
  const userId = raw.slice(0, sep);
  const signature = raw.slice(sep + 1);
  if (!verifySignature(userId, signature)) return null;
  return userId;
}

/** The full PublicUser for the current session, or null. */
export function getCurrentUser(): PublicUser | null {
  const userId = getSessionUserId();
  if (!userId) return null;
  const user = getUserById(userId);
  return user ? toPublicUser(user) : null;
}

/**
 * Sign an arbitrary value with the same AUTH_SECRET-backed HMAC used for
 * sessions. Returns `value.signature`. Used by the OAuth routes to make the
 * `state` parameter unforgeable (server-bound CSRF protection).
 */
export function signValue(value: string): string {
  return `${value}.${sign(value)}`;
}

/**
 * Verify a value previously produced by `signValue`. Returns the original value
 * when the signature is valid, otherwise null. Constant-time comparison.
 */
export function verifySignedValue(signed: string): string | null {
  const sep = signed.lastIndexOf(".");
  if (sep <= 0) return null;
  const value = signed.slice(0, sep);
  const signature = signed.slice(sep + 1);
  if (!verifySignature(value, signature)) return null;
  return value;
}
