import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { useTempDb } from "../helpers/db";

const temp = useTempDb();
let authDb: typeof import("@/lib/auth-db");

beforeAll(async () => {
  authDb = await import("@/lib/auth-db");
});

afterAll(() => temp.cleanup());

beforeEach(async () => {
  const { db } = await import("@/lib/db");
  db.exec("DELETE FROM users");
});

describe("createUser + hashing", () => {
  it("creates an unverified email user with the default goal", () => {
    const user = authDb.createUser({
      email: "Test@Example.com",
      name: "  Jordan  ",
      password: "hunter2pass",
      provider: "email",
    });
    expect(user.email).toBe("test@example.com"); // normalized
    expect(user.provider).toBe("email");
    expect(user.emailVerified).toBe(false);
    expect(user.dailyCalorieGoal).toBe(2000);
    expect(user.id).toBeTruthy();
  });

  it("never leaks password_hash through getUserByEmail / getUserById", () => {
    const user = authDb.createUser({
      email: "leak@example.com",
      password: "secret123",
      provider: "email",
    });
    const byEmail = authDb.getUserByEmail("leak@example.com")!;
    const byId = authDb.getUserById(user.id)!;
    expect(byEmail).not.toHaveProperty("passwordHash");
    expect(byEmail).not.toHaveProperty("password_hash");
    expect(byId).not.toHaveProperty("passwordHash");
    expect(byId).not.toHaveProperty("verificationCode");
  });

  it("toPublicUser strips everything except the public fields", () => {
    const user = authDb.createUser({
      email: "pub@example.com",
      password: "secret123",
      provider: "email",
    });
    const pub = authDb.toPublicUser(user);
    // password_hash / verification fields must never leak.
    expect(pub).not.toHaveProperty("passwordHash");
    expect(pub).not.toHaveProperty("verificationCode");
    expect(pub).not.toHaveProperty("verificationExpiresAt");
    expect(pub).not.toHaveProperty("password_hash");
    // Every current public field must be present.
    const keys = Object.keys(pub).sort();
    for (const field of [
      "createdAt",
      "dailyCalorieGoal",
      "email",
      "emailVerified",
      "heightCm",
      "id",
      "name",
      "provider",
      "unitSystem",
      "weightKg",
      "proteinTargetG",
      "carbsTargetG",
      "fatTargetG",
      "defaultMealCategory",
    ]) {
      expect(keys).toContain(field);
    }
    // And no secret/internal fields may leak.
    expect(keys).not.toContain("passwordHash");
    expect(keys).not.toContain("verificationCode");
    expect(keys).not.toContain("verificationExpiresAt");
  });

  it("returns null for unknown lookups", () => {
    expect(authDb.getUserByEmail("nobody@example.com")).toBeNull();
    expect(authDb.getUserById("nope")).toBeNull();
  });
});

describe("verifyPassword", () => {
  it("accepts the right password and rejects the wrong one", () => {
    const user = authDb.createUser({
      email: "pw@example.com",
      password: "correct-horse9",
      provider: "email",
    });
    expect(authDb.verifyPassword(user, "correct-horse9")).toBe(true);
    expect(authDb.verifyPassword(user, "wrong-password9")).toBe(false);
  });

  it("returns false for a user with no password (guest/oauth)", () => {
    const guest = authDb.createGuestUser();
    expect(authDb.verifyPassword(guest, "anything")).toBe(false);
  });

  it("returns false for a user that does not exist", () => {
    expect(
      authDb.verifyPassword(
        {
          id: "ghost",
          email: "g@example.com",
          provider: "email",
          emailVerified: false,
          dailyCalorieGoal: 2000,
          createdAt: new Date().toISOString(),
        },
        "x"
      )
    ).toBe(false);
  });
});

describe("verification set / get / mark", () => {
  it("sets and reads a verification code, then marks verified", () => {
    const user = authDb.createUser({
      email: "verify@example.com",
      password: "password12",
      provider: "email",
    });
    const expires = new Date(Date.now() + 3600_000).toISOString();
    authDb.setVerificationCode(user.id, "123456", expires);

    const v = authDb.getVerification(user.id)!;
    expect(v.code).toBe("123456");
    expect(v.expiresAt).toBe(expires);

    authDb.markEmailVerified(user.id);
    expect(authDb.getUserById(user.id)!.emailVerified).toBe(true);
    const cleared = authDb.getVerification(user.id)!;
    expect(cleared.code).toBeNull();
    expect(cleared.expiresAt).toBeNull();
  });

  it("getVerification returns null for an unknown user", () => {
    expect(authDb.getVerification("ghost")).toBeNull();
  });
});

describe("createGuestUser", () => {
  it("creates a verified guest with provider 'guest' and a local email", () => {
    const guest = authDb.createGuestUser();
    expect(guest.provider).toBe("guest");
    expect(guest.emailVerified).toBe(true);
    expect(guest.email).toMatch(/^guest-.*@local$/);
    expect(guest.dailyCalorieGoal).toBe(2000);
  });

  it("creates unique guests each call", () => {
    const a = authDb.createGuestUser();
    const b = authDb.createGuestUser();
    expect(a.id).not.toBe(b.id);
    expect(a.email).not.toBe(b.email);
  });
});

describe("upsertOAuthUser", () => {
  it("creates a new verified user for an unknown email", () => {
    const u = authDb.upsertOAuthUser({
      email: "OAuth@Example.com",
      name: "Sky",
      provider: "google",
    });
    expect(u.email).toBe("oauth@example.com");
    expect(u.provider).toBe("google");
    expect(u.emailVerified).toBe(true);
  });

  it("returns the existing user and verifies them if previously unverified", () => {
    const created = authDb.createUser({
      email: "existing@example.com",
      password: "password12",
      provider: "email",
    });
    expect(created.emailVerified).toBe(false);

    const upserted = authDb.upsertOAuthUser({
      email: "existing@example.com",
      provider: "google",
    });
    expect(upserted.id).toBe(created.id); // same account
    expect(upserted.emailVerified).toBe(true); // now verified
  });

  it("is idempotent for an already-verified user", () => {
    const first = authDb.upsertOAuthUser({
      email: "idem@example.com",
      provider: "apple",
    });
    const second = authDb.upsertOAuthUser({
      email: "idem@example.com",
      provider: "apple",
    });
    expect(second.id).toBe(first.id);
  });
});

describe("getProfile / updateProfile", () => {
  it("getProfile returns null for an unknown user", () => {
    expect(authDb.getProfile("ghost")).toBeNull();
  });

  it("applies a full profile patch and reads it back", () => {
    const u = authDb.createUser({
      email: "profile@example.com",
      password: "password12",
      provider: "email",
    });
    const updated = authDb.updateProfile(u.id, {
      dailyCalorieGoal: 2500,
      unitSystem: "imperial",
      heightCm: 180,
      weightKg: 80,
      proteinTargetG: 150,
      carbsTargetG: 200,
      fatTargetG: 60,
      defaultMealCategory: "dinner",
      energyUnit: "kJ",
      waterGoalMl: 2500,
    })!;
    expect(updated.dailyCalorieGoal).toBe(2500);
    expect(updated.unitSystem).toBe("imperial");
    expect(updated.heightCm).toBe(180);
    expect(updated.weightKg).toBe(80);
    expect(updated.proteinTargetG).toBe(150);
    expect(updated.carbsTargetG).toBe(200);
    expect(updated.fatTargetG).toBe(60);
    expect(updated.defaultMealCategory).toBe("dinner");
    expect(updated.energyUnit).toBe("kJ");
    expect(updated.waterGoalMl).toBe(2500);
  });

  it("clears zero/invalid metrics and macro targets back to null", () => {
    const u = authDb.createUser({
      email: "profile2@example.com",
      password: "password12",
      provider: "email",
    });
    authDb.updateProfile(u.id, {
      heightCm: 170,
      weightKg: 70,
      proteinTargetG: 120,
    });
    const cleared = authDb.updateProfile(u.id, {
      heightCm: 0,
      weightKg: -1,
      proteinTargetG: 0,
      carbsTargetG: 0,
      fatTargetG: 0,
      defaultMealCategory: undefined,
    })!;
    expect(cleared.heightCm).toBeUndefined();
    expect(cleared.weightKg).toBeUndefined();
    expect(cleared.proteinTargetG).toBeUndefined();
    expect(cleared.carbsTargetG).toBeUndefined();
    expect(cleared.fatTargetG).toBeUndefined();
  });

  it("normalizes the metric unit system to 'metric' for unknown values", () => {
    const u = authDb.createUser({
      email: "profile3@example.com",
      password: "password12",
      provider: "email",
    });
    const updated = authDb.updateProfile(u.id, {
      unitSystem: "bogus" as never,
    })!;
    expect(updated.unitSystem).toBe("metric");
  });

  it("is a no-op when the patch is empty", () => {
    const u = authDb.createUser({
      email: "profile4@example.com",
      password: "password12",
      provider: "email",
    });
    const same = authDb.updateProfile(u.id, {})!;
    expect(same.id).toBe(u.id);
  });

  it("defaults reminderSettings to the shared defaults for a new user", () => {
    const u = authDb.createUser({
      email: "rem-default@example.com",
      password: "password12",
      provider: "email",
    });
    const pub = authDb.getProfile(u.id)!;
    expect(pub.reminderSettings).toBeDefined();
    // Opt-in: disabled until the user turns reminders on.
    expect(pub.reminderSettings!.enabled).toBe(false);
    expect(pub.reminderSettings!.breakfast.enabled).toBe(true);
  });

  it("persists and reads back reminderSettings (parsed round-trip)", () => {
    const u = authDb.createUser({
      email: "rem-roundtrip@example.com",
      password: "password12",
      provider: "email",
    });
    const next = {
      ...authDb.getProfile(u.id)!.reminderSettings!,
      enabled: true,
      breakfast: { enabled: false, hour: 7, minute: 15 },
      emailDigest: { daily: true, weekly: false },
    };
    const updated = authDb.updateProfile(u.id, { reminderSettings: next })!;
    expect(updated.reminderSettings!.enabled).toBe(true);
    expect(updated.reminderSettings!.breakfast).toEqual({
      enabled: false,
      hour: 7,
      minute: 15,
    });
    expect(updated.reminderSettings!.emailDigest.daily).toBe(true);

    // And it survives a fresh read (stored as JSON, parsed on the way out).
    const again = authDb.getProfile(u.id)!;
    expect(again.reminderSettings!.enabled).toBe(true);
    expect(again.reminderSettings!.breakfast.hour).toBe(7);
  });
});

describe("dailyCalorieGoal mapping", () => {
  it("normalizes a stored goal when reading the user", async () => {
    const user = authDb.createUser({
      email: "goal@example.com",
      password: "password12",
      provider: "email",
    });
    const { db } = await import("@/lib/db");
    // Store an out-of-range raw value directly.
    db.prepare("UPDATE users SET daily_calorie_goal = ? WHERE id = ?").run(
      99999,
      user.id
    );
    const read = authDb.getUserById(user.id)!;
    expect(read.dailyCalorieGoal).toBe(10000); // clamped via normalizeGoal
  });
});
