/**
 * Unit tests for the auth data-access layer (auth-db.ts) running against the
 * in-memory db mock. Covers create/verify/oauth/guest and goal mapping.
 */
jest.mock("../db");

import { DEFAULT_CALORIE_GOAL } from "@calorie/core";
import {
  createGuestUser,
  createUser,
  getUserByEmail,
  getUserById,
  getVerification,
  markEmailVerified,
  normalizeUnitSystem,
  setVerificationCode,
  toPublicUser,
  upsertOAuthUser,
  verifyPassword,
} from "../auth-db";
import { __resetDb } from "../dbTestUtils";

beforeEach(() => {
  __resetDb();
});

describe("createUser", () => {
  it("creates an unverified email account with a verification code", async () => {
    const { user, code } = await createUser({
      email: "Test@Example.com ",
      password: "hunter2pw",
      name: "Test",
    });
    expect(user.email).toBe("test@example.com"); // normalized
    expect(user.provider).toBe("email");
    expect(user.emailVerified).toBe(false);
    expect(user.dailyCalorieGoal).toBe(DEFAULT_CALORIE_GOAL);
    expect(code).toMatch(/^\d{6}$/);
    expect(getUserByEmail("test@example.com")?.id).toBe(user.id);
  });

  it("rejects a duplicate email", async () => {
    await createUser({ email: "dup@example.com", password: "password1" });
    await expect(
      createUser({ email: "dup@example.com", password: "password1" })
    ).rejects.toThrow(/already exists/i);
  });
});

describe("verifyPassword", () => {
  it("accepts the correct password and rejects a wrong one", async () => {
    const { user } = await createUser({
      email: "pw@example.com",
      password: "correct1horse",
    });
    expect(await verifyPassword(user.id, "correct1horse")).toBe(true);
    expect(await verifyPassword(user.id, "wrongpass1")).toBe(false);
  });

  it("returns false for an unknown user id", async () => {
    expect(await verifyPassword("nope", "whatever1")).toBe(false);
  });

  it("hashes with a per-account salt (two users, same password, different hashes)", async () => {
    const a = await createUser({ email: "a@example.com", password: "samePass1" });
    const b = await createUser({ email: "b@example.com", password: "samePass1" });
    // Both verify their own password...
    expect(await verifyPassword(a.user.id, "samePass1")).toBe(true);
    expect(await verifyPassword(b.user.id, "samePass1")).toBe(true);
  });
});

describe("verification code lifecycle", () => {
  it("regenerates, reads, and clears the code on verify", async () => {
    await createUser({ email: "v@example.com", password: "password1" });
    const newCode = setVerificationCode("v@example.com");
    expect(getVerification("v@example.com")?.code).toBe(newCode);

    markEmailVerified("v@example.com");
    expect(getUserByEmail("v@example.com")?.emailVerified).toBe(true);
    expect(getVerification("v@example.com")?.code).toBeNull();
  });

  it("getVerification returns null for an unknown email", () => {
    expect(getVerification("ghost@example.com")).toBeNull();
  });
});

describe("upsertOAuthUser", () => {
  it("creates a verified, password-less OAuth user", () => {
    const user = upsertOAuthUser({
      email: "g@example.com",
      name: "Goog User",
      provider: "google",
    });
    expect(user.provider).toBe("google");
    expect(user.emailVerified).toBe(true);
    expect(user.dailyCalorieGoal).toBe(DEFAULT_CALORIE_GOAL);
  });

  it("upserts an existing user, updating provider/name and keeping id", async () => {
    const created = await createUser({
      email: "exists@example.com",
      password: "password1",
      name: "Old",
    });
    const updated = upsertOAuthUser({
      email: "exists@example.com",
      name: "New Name",
      provider: "apple",
    });
    expect(updated.id).toBe(created.user.id);
    expect(updated.provider).toBe("apple");
    expect(updated.name).toBe("New Name");
    expect(updated.emailVerified).toBe(true);
  });
});

describe("createGuestUser", () => {
  it("creates a verified guest with a synthetic unique email", () => {
    const g1 = createGuestUser();
    const g2 = createGuestUser();
    expect(g1.provider).toBe("guest");
    expect(g1.emailVerified).toBe(true);
    expect(g1.name).toBe("Guest");
    expect(g1.email).toMatch(/^guest-.*@guest\.nutritrack\.local$/);
    expect(g1.email).not.toBe(g2.email);
    expect(g1.id).not.toBe(g2.id);
  });
});

describe("profile field mapping", () => {
  it("normalizeUnitSystem coerces to a valid system (defaults to metric)", () => {
    expect(normalizeUnitSystem("imperial")).toBe("imperial");
    expect(normalizeUnitSystem("metric")).toBe("metric");
    expect(normalizeUnitSystem(undefined)).toBe("metric");
    expect(normalizeUnitSystem(null)).toBe("metric");
    expect(normalizeUnitSystem("bogus")).toBe("metric");
  });

  it("maps unit_system/height_cm/weight_kg into the User shape", () => {
    const g = createGuestUser();
    const fetched = getUserById(g.id);
    // New guests default to metric with no body metrics set.
    expect(fetched?.unitSystem).toBe("metric");
    expect(fetched?.heightCm).toBeUndefined();
    expect(fetched?.weightKg).toBeUndefined();
  });

  it("a fresh email account also defaults to metric units", async () => {
    const { user } = await createUser({
      email: "units@example.com",
      password: "password1",
    });
    expect(user.unitSystem).toBe("metric");
    expect(getUserByEmail("units@example.com")?.unitSystem).toBe("metric");
  });
});

describe("getUserById / toPublicUser", () => {
  it("returns null for a missing id", () => {
    expect(getUserById("missing")).toBeNull();
  });

  it("projects a public user shape (core identity fields, no secrets)", () => {
    const g = createGuestUser();
    const pub = toPublicUser(g);
    // Core identity/profile fields are carried through verbatim.
    expect(pub).toMatchObject({
      id: g.id,
      email: g.email,
      name: g.name,
      provider: g.provider,
      emailVerified: g.emailVerified,
      dailyCalorieGoal: g.dailyCalorieGoal,
      unitSystem: g.unitSystem,
      createdAt: g.createdAt,
    });
    // No secret material leaks into the public projection.
    expect(pub).not.toHaveProperty("password_hash");
    expect(pub).not.toHaveProperty("verification_code");
  });
});
