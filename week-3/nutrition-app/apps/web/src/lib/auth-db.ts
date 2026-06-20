import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import type {
  AuthProvider,
  MealCategory,
  PublicUser,
  ReminderSettings,
  UnitSystem,
  User,
} from "@calorie/core";
import {
  DEFAULT_CALORIE_GOAL,
  normalizeEmail,
  normalizeEnergyUnit,
  normalizeGoal,
  normalizeMacroTarget,
  normalizeWaterGoal,
  parseReminderSettings,
  toMealCategory,
} from "@calorie/core";
import { db } from "./db";

/**
 * Auth data layer over the shared SQLite db. Owns the `users` table and
 * password hashing (node:crypto scrypt). Never exposes `password_hash` to
 * callers — mappers return `User` / `PublicUser` only.
 */

// ---------------------------------------------------------------------------
// Row shape (snake_case, as stored)
// ---------------------------------------------------------------------------

interface UserRow {
  id: string;
  email: string;
  name: string | null;
  provider: string;
  password_hash: string | null;
  email_verified: number;
  verification_code: string | null;
  verification_expires_at: string | null;
  daily_calorie_goal: number | null;
  unit_system: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  protein_target_g: number | null;
  carbs_target_g: number | null;
  fat_target_g: number | null;
  default_meal_category: string | null;
  energy_unit: string | null;
  water_goal_ml: number | null;
  reminder_settings: string | null;
  created_at: string;
}

// Internal full user (includes the secret). Used only inside this module.
interface FullUser extends User {
  passwordHash: string | null;
  verificationCode: string | null;
  verificationExpiresAt: string | null;
}

function fullUserFromRow(r: UserRow): FullUser {
  return {
    id: r.id,
    email: r.email,
    name: r.name ?? undefined,
    provider: r.provider as AuthProvider,
    emailVerified: r.email_verified === 1,
    dailyCalorieGoal: normalizeGoal(r.daily_calorie_goal),
    unitSystem: (r.unit_system as UnitSystem) || "metric",
    heightCm: r.height_cm ?? undefined,
    weightKg: r.weight_kg ?? undefined,
    proteinTargetG: r.protein_target_g ?? undefined,
    carbsTargetG: r.carbs_target_g ?? undefined,
    fatTargetG: r.fat_target_g ?? undefined,
    defaultMealCategory: r.default_meal_category
      ? toMealCategory(r.default_meal_category)
      : undefined,
    energyUnit: normalizeEnergyUnit(r.energy_unit),
    waterGoalMl: r.water_goal_ml ?? undefined,
    reminderSettings: parseReminderSettings(r.reminder_settings),
    createdAt: r.created_at,
    passwordHash: r.password_hash,
    verificationCode: r.verification_code,
    verificationExpiresAt: r.verification_expires_at,
  };
}

/** Strip secrets for sending to the client / storing in a session. */
export function toPublicUser(u: User): PublicUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    provider: u.provider,
    emailVerified: u.emailVerified,
    dailyCalorieGoal: u.dailyCalorieGoal,
    unitSystem: u.unitSystem ?? "metric",
    heightCm: u.heightCm,
    weightKg: u.weightKg,
    proteinTargetG: u.proteinTargetG,
    carbsTargetG: u.carbsTargetG,
    fatTargetG: u.fatTargetG,
    defaultMealCategory: u.defaultMealCategory,
    energyUnit: u.energyUnit ?? "kcal",
    waterGoalMl: u.waterGoalMl,
    reminderSettings: u.reminderSettings,
    createdAt: u.createdAt,
  };
}

// ---------------------------------------------------------------------------
// Password hashing (scrypt + random salt, stored as "salt:hash" in hex)
// ---------------------------------------------------------------------------

const SCRYPT_KEYLEN = 64;

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
  return `${salt}:${derived}`;
}

function verifyHash(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = scryptSync(password, salt, SCRYPT_KEYLEN);
  const expected = Buffer.from(hash, "hex");
  if (expected.length !== derived.length) return false;
  return timingSafeEqual(derived, expected);
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

function getFullUserByEmail(email: string): FullUser | null {
  const row = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(normalizeEmail(email)) as UserRow | undefined;
  return row ? fullUserFromRow(row) : null;
}

function getFullUserById(id: string): FullUser | null {
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as
    | UserRow
    | undefined;
  return row ? fullUserFromRow(row) : null;
}

export function getUserByEmail(email: string): User | null {
  const u = getFullUserByEmail(email);
  if (!u) return null;
  const { passwordHash, verificationCode, verificationExpiresAt, ...user } = u;
  void passwordHash;
  void verificationCode;
  void verificationExpiresAt;
  return user;
}

export function getUserById(id: string): User | null {
  const u = getFullUserById(id);
  if (!u) return null;
  const { passwordHash, verificationCode, verificationExpiresAt, ...user } = u;
  void passwordHash;
  void verificationCode;
  void verificationExpiresAt;
  return user;
}

export function createUser(input: {
  email: string;
  name?: string;
  password?: string;
  provider: AuthProvider;
}): User {
  const id = randomUUID();
  const email = normalizeEmail(input.email);
  const createdAt = new Date().toISOString();
  const passwordHash = input.password ? hashPassword(input.password) : null;
  db.prepare(
    `INSERT INTO users (id, email, name, provider, password_hash, email_verified, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?)`
  ).run(id, email, input.name ?? null, input.provider, passwordHash, createdAt);
  return {
    id,
    email,
    name: input.name,
    provider: input.provider,
    emailVerified: false,
    dailyCalorieGoal: DEFAULT_CALORIE_GOAL,
    createdAt,
  };
}

/**
 * Create an anonymous "guest" account so visitors can try the app without
 * signing up. The account is verified (no email to confirm), has no password,
 * and gets a generated unique email like `guest-<id>@local`.
 */
export function createGuestUser(): User {
  const id = randomUUID();
  const email = `guest-${id}@local`;
  const createdAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO users (id, email, name, provider, password_hash, email_verified, created_at)
     VALUES (?, ?, NULL, 'guest', NULL, 1, ?)`
  ).run(id, email, createdAt);
  return {
    id,
    email,
    provider: "guest",
    emailVerified: true,
    dailyCalorieGoal: DEFAULT_CALORIE_GOAL,
    createdAt,
  };
}

/** Verify a plaintext password against the stored hash for this user. */
export function verifyPassword(user: User, password: string): boolean {
  const full = getFullUserById(user.id);
  if (!full || !full.passwordHash) return false;
  return verifyHash(password, full.passwordHash);
}

export function setVerificationCode(
  userId: string,
  code: string,
  expiresAt: string
): void {
  db.prepare(
    "UPDATE users SET verification_code = ?, verification_expires_at = ? WHERE id = ?"
  ).run(code, expiresAt, userId);
}

/** Read the pending verification code + expiry for a user (server-only). */
export function getVerification(
  userId: string
): { code: string | null; expiresAt: string | null } | null {
  const full = getFullUserById(userId);
  if (!full) return null;
  return { code: full.verificationCode, expiresAt: full.verificationExpiresAt };
}

export function markEmailVerified(userId: string): void {
  db.prepare(
    "UPDATE users SET email_verified = 1, verification_code = NULL, verification_expires_at = NULL WHERE id = ?"
  ).run(userId);
}

/**
 * Find-or-create a user authenticated via an OAuth provider. The account is
 * treated as verified (the provider vouches for the email).
 */
export function upsertOAuthUser(input: {
  email: string;
  name?: string;
  provider: AuthProvider;
}): User {
  const existing = getFullUserByEmail(input.email);
  if (existing) {
    if (!existing.emailVerified) {
      db.prepare("UPDATE users SET email_verified = 1 WHERE id = ?").run(
        existing.id
      );
    }
    return getUserById(existing.id)!;
  }
  const id = randomUUID();
  const email = normalizeEmail(input.email);
  const createdAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO users (id, email, name, provider, password_hash, email_verified, created_at)
     VALUES (?, ?, ?, ?, NULL, 1, ?)`
  ).run(id, email, input.name ?? null, input.provider, createdAt);
  return {
    id,
    email,
    name: input.name,
    provider: input.provider,
    emailVerified: true,
    dailyCalorieGoal: DEFAULT_CALORIE_GOAL,
    createdAt,
  };
}

// ---------------------------------------------------------------------------
// Profile (units, body metrics, goal)
// ---------------------------------------------------------------------------

/** The current public profile for a user, or null if not found. */
export function getProfile(userId: string): PublicUser | null {
  const u = getUserById(userId);
  return u ? toPublicUser(u) : null;
}

/** Apply a profile patch (goal/unitSystem/height/weight) and return the user. */
export function updateProfile(
  userId: string,
  patch: {
    dailyCalorieGoal?: number;
    unitSystem?: UnitSystem;
    heightCm?: number;
    weightKg?: number;
    proteinTargetG?: number;
    carbsTargetG?: number;
    fatTargetG?: number;
    defaultMealCategory?: MealCategory | null;
    energyUnit?: "kcal" | "kJ";
    waterGoalMl?: number;
    reminderSettings?: ReminderSettings;
  }
): PublicUser | null {
  const sets: string[] = [];
  const args: (string | number | null)[] = [];
  if (patch.dailyCalorieGoal !== undefined) {
    sets.push("daily_calorie_goal = ?");
    args.push(normalizeGoal(patch.dailyCalorieGoal));
  }
  if (patch.unitSystem !== undefined) {
    sets.push("unit_system = ?");
    args.push(patch.unitSystem === "imperial" ? "imperial" : "metric");
  }
  if (patch.heightCm !== undefined) {
    sets.push("height_cm = ?");
    args.push(patch.heightCm > 0 ? patch.heightCm : null);
  }
  if (patch.weightKg !== undefined) {
    sets.push("weight_kg = ?");
    args.push(patch.weightKg > 0 ? patch.weightKg : null);
  }
  // Macro targets: 0 (or invalid) clears the custom target → fall back to default.
  if (patch.proteinTargetG !== undefined) {
    const g = normalizeMacroTarget(patch.proteinTargetG);
    sets.push("protein_target_g = ?");
    args.push(g > 0 ? g : null);
  }
  if (patch.carbsTargetG !== undefined) {
    const g = normalizeMacroTarget(patch.carbsTargetG);
    sets.push("carbs_target_g = ?");
    args.push(g > 0 ? g : null);
  }
  if (patch.fatTargetG !== undefined) {
    const g = normalizeMacroTarget(patch.fatTargetG);
    sets.push("fat_target_g = ?");
    args.push(g > 0 ? g : null);
  }
  if (patch.defaultMealCategory !== undefined) {
    sets.push("default_meal_category = ?");
    args.push(
      patch.defaultMealCategory ? toMealCategory(patch.defaultMealCategory) : null
    );
  }
  if (patch.energyUnit !== undefined) {
    sets.push("energy_unit = ?");
    args.push(normalizeEnergyUnit(patch.energyUnit));
  }
  if (patch.waterGoalMl !== undefined) {
    sets.push("water_goal_ml = ?");
    args.push(normalizeWaterGoal(patch.waterGoalMl));
  }
  if (patch.reminderSettings !== undefined) {
    sets.push("reminder_settings = ?");
    args.push(JSON.stringify(patch.reminderSettings));
  }
  if (sets.length > 0) {
    args.push(userId);
    db.prepare(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`).run(...args);
  }
  return getProfile(userId);
}
