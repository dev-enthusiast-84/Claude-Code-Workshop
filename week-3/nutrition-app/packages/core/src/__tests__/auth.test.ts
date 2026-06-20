import { describe, it, expect, vi, afterEach } from "vitest";
import {
  normalizeEmail,
  isValidEmail,
  checkEmail,
  checkPassword,
  checkSignup,
  generateVerificationCode,
  verificationExpiry,
  isVerificationExpired,
  OAUTH_PROVIDERS,
  PASSWORD_MIN_LENGTH,
  VERIFICATION_TTL_MS,
} from "../auth";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("normalizeEmail", () => {
  it("trims and lowercases", () => {
    expect(normalizeEmail("  Foo@Bar.COM ")).toBe("foo@bar.com");
  });
  it("handles null/undefined", () => {
    expect(normalizeEmail(undefined as unknown as string)).toBe("");
    expect(normalizeEmail(null as unknown as string)).toBe("");
  });
});

describe("isValidEmail", () => {
  it("accepts valid", () => {
    expect(isValidEmail("a@b.co")).toBe(true);
  });
  it("rejects invalid", () => {
    expect(isValidEmail("nope")).toBe(false);
    expect(isValidEmail("a@b")).toBe(false);
    expect(isValidEmail("a b@c.com")).toBe(false);
  });
});

describe("checkEmail", () => {
  it("requires email", () => {
    expect(checkEmail("")).toEqual({ ok: false, message: "Email is required." });
    expect(checkEmail("   ")).toEqual({ ok: false, message: "Email is required." });
  });
  it("rejects invalid format", () => {
    expect(checkEmail("nope")).toEqual({
      ok: false,
      message: "Enter a valid email address.",
    });
  });
  it("accepts valid", () => {
    expect(checkEmail("a@b.co")).toEqual({ ok: true });
  });
});

describe("checkPassword", () => {
  it("requires password", () => {
    expect(checkPassword("")).toEqual({ ok: false, message: "Password is required." });
  });
  it("enforces min length", () => {
    expect(checkPassword("ab1")).toEqual({
      ok: false,
      message: `Use at least ${PASSWORD_MIN_LENGTH} characters.`,
    });
  });
  it("requires a letter and a digit (missing digit)", () => {
    expect(checkPassword("abcdefgh")).toEqual({
      ok: false,
      message: "Include at least one letter and one number.",
    });
  });
  it("requires a letter and a digit (missing letter)", () => {
    expect(checkPassword("12345678")).toEqual({
      ok: false,
      message: "Include at least one letter and one number.",
    });
  });
  it("accepts a valid password", () => {
    expect(checkPassword("abcd1234")).toEqual({ ok: true });
  });
});

describe("checkSignup", () => {
  it("aggregates errors", () => {
    const r = checkSignup({ email: "nope", password: "short" });
    expect(r.ok).toBe(false);
    expect(r.errors.email).toBeTruthy();
    expect(r.errors.password).toBeTruthy();
  });
  it("handles missing fields", () => {
    const r = checkSignup({});
    expect(r.ok).toBe(false);
    expect(r.errors.email).toBe("Email is required.");
    expect(r.errors.password).toBe("Password is required.");
  });
  it("ok for valid input", () => {
    const r = checkSignup({ email: "a@b.co", password: "abcd1234" });
    expect(r).toEqual({ ok: true, errors: {} });
  });
});

describe("generateVerificationCode", () => {
  it("returns a 6-digit code", () => {
    for (let i = 0; i < 100; i++) {
      const code = generateVerificationCode();
      expect(code).toMatch(/^\d{6}$/);
    }
  });
  it("stays within the 6-digit range across many draws", () => {
    for (let i = 0; i < 1000; i++) {
      const n = Number(generateVerificationCode());
      expect(n).toBeGreaterThanOrEqual(100000);
      expect(n).toBeLessThanOrEqual(999999);
    }
  });
  it("hits the lower bound when the CSPRNG returns 0", () => {
    vi.spyOn(globalThis.crypto, "getRandomValues").mockImplementation(
      (arr) => {
        (arr as Uint32Array)[0] = 0;
        return arr;
      }
    );
    expect(generateVerificationCode()).toBe("100000");
  });
});

describe("verificationExpiry / isVerificationExpired", () => {
  it("computes an ISO timestamp TTL in the future", () => {
    const now = Date.UTC(2026, 5, 20, 0, 0, 0);
    const iso = verificationExpiry(now);
    expect(new Date(iso).getTime()).toBe(now + VERIFICATION_TTL_MS);
  });

  it("defaults now to Date.now()", () => {
    vi.useFakeTimers();
    const fixed = Date.UTC(2026, 5, 20);
    vi.setSystemTime(fixed);
    const iso = verificationExpiry();
    expect(new Date(iso).getTime()).toBe(fixed + VERIFICATION_TTL_MS);
  });

  it("treats null/undefined/empty as expired", () => {
    expect(isVerificationExpired(null)).toBe(true);
    expect(isVerificationExpired(undefined)).toBe(true);
    expect(isVerificationExpired("")).toBe(true);
  });

  it("is not expired before the deadline", () => {
    vi.useFakeTimers();
    const now = Date.UTC(2026, 5, 20);
    vi.setSystemTime(now);
    const iso = verificationExpiry(now);
    expect(isVerificationExpired(iso)).toBe(false);
  });

  it("is expired after the deadline", () => {
    vi.useFakeTimers();
    const now = Date.UTC(2026, 5, 20);
    const iso = verificationExpiry(now);
    vi.setSystemTime(now + VERIFICATION_TTL_MS + 1);
    expect(isVerificationExpired(iso)).toBe(true);
  });
});

describe("constants", () => {
  it("OAUTH_PROVIDERS in display order", () => {
    expect(OAUTH_PROVIDERS).toEqual(["google", "apple"]);
  });
  it("PASSWORD_MIN_LENGTH and TTL", () => {
    expect(PASSWORD_MIN_LENGTH).toBe(8);
    expect(VERIFICATION_TTL_MS).toBe(24 * 60 * 60 * 1000);
  });
});
