import type { AuthProvider } from "./types";

/**
 * Shared, platform-agnostic auth rules and helpers. Password HASHING is
 * platform-specific (node:crypto on web, expo-crypto on mobile) and lives in
 * each app; everything reusable lives here.
 */

export const PASSWORD_MIN_LENGTH = 8;

/** How long an email-verification code stays valid. */
export const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Lowercase + trim an email for consistent storage/lookup. */
export function normalizeEmail(email: string): string {
  return (email ?? "").trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(normalizeEmail(email));
}

export interface FieldCheck {
  ok: boolean;
  message?: string;
}

export function checkEmail(email: string): FieldCheck {
  if (!email || !email.trim()) return { ok: false, message: "Email is required." };
  if (!isValidEmail(email)) return { ok: false, message: "Enter a valid email address." };
  return { ok: true };
}

export function checkPassword(password: string): FieldCheck {
  if (!password) return { ok: false, message: "Password is required." };
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { ok: false, message: `Use at least ${PASSWORD_MIN_LENGTH} characters.` };
  }
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return { ok: false, message: "Include at least one letter and one number." };
  }
  return { ok: true };
}

export interface SignupCheck {
  ok: boolean;
  errors: { email?: string; password?: string; name?: string };
}

/** Validate a full email/password signup form. */
export function checkSignup(input: {
  email?: string;
  password?: string;
  name?: string;
}): SignupCheck {
  const errors: SignupCheck["errors"] = {};
  const e = checkEmail(input.email ?? "");
  if (!e.ok) errors.email = e.message;
  const p = checkPassword(input.password ?? "");
  if (!p.ok) errors.password = p.message;
  return { ok: Object.keys(errors).length === 0, errors };
}

/** A 6-digit numeric verification code, from a CSPRNG where available. */
export function generateVerificationCode(): string {
  // globalThis.crypto exists in Node 18+ (webcrypto) and modern React Native;
  // fall back to Math.random only where Web Crypto is unavailable.
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c && typeof c.getRandomValues === "function") {
    const buf = new Uint32Array(1);
    c.getRandomValues(buf);
    return String(100000 + (buf[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

/** ISO timestamp `VERIFICATION_TTL_MS` in the future. */
export function verificationExpiry(now: number = Date.now()): string {
  return new Date(now + VERIFICATION_TTL_MS).toISOString();
}

export function isVerificationExpired(expiresAt: string | null | undefined): boolean {
  if (!expiresAt) return true;
  return Date.now() > new Date(expiresAt).getTime();
}

/** Providers we render sign-in buttons for, in display order. */
export const OAUTH_PROVIDERS: Exclude<AuthProvider, "email">[] = ["google", "apple"];
