import * as Crypto from "expo-crypto";
import {
  DEFAULT_CALORIE_GOAL,
  generateVerificationCode,
  genId,
  normalizeEmail,
  normalizeEnergyUnit,
  normalizeGoal,
  parseReminderSettings,
  toMealCategory,
  verificationExpiry,
  type AuthProvider,
  type PublicUser,
  type UnitSystem,
  type User,
} from "@calorie/core";
import { getDb } from "./db";

/**
 * Auth data-access layer over the on-device expo-sqlite database.
 *
 * Passwords are hashed with expo-crypto SHA-256 over `salt + password` and
 * stored as `salt:hash`. The raw hash/salt never leaves this module — callers
 * only ever receive `User` / `PublicUser` shapes via the row mappers below.
 */

// --- Row shape (snake_case, matches SCHEMA_SQL `users` table) ----------------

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

/** Coerce a stored unit_system value to a valid UnitSystem (defaults to metric). */
export function normalizeUnitSystem(value: unknown): UnitSystem {
  return value === "imperial" ? "imperial" : "metric";
}

/** Map a DB row to a full `User` (no secrets are part of the User shape). */
function mapUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name ?? undefined,
    provider: row.provider as AuthProvider,
    emailVerified: row.email_verified === 1,
    dailyCalorieGoal: normalizeGoal(row.daily_calorie_goal),
    unitSystem: normalizeUnitSystem(row.unit_system),
    heightCm: row.height_cm ?? undefined,
    weightKg: row.weight_kg ?? undefined,
    proteinTargetG: row.protein_target_g ?? undefined,
    carbsTargetG: row.carbs_target_g ?? undefined,
    fatTargetG: row.fat_target_g ?? undefined,
    defaultMealCategory: row.default_meal_category
      ? toMealCategory(row.default_meal_category)
      : undefined,
    energyUnit: normalizeEnergyUnit(row.energy_unit),
    waterGoalMl: row.water_goal_ml ?? undefined,
    reminderSettings: parseReminderSettings(row.reminder_settings),
    createdAt: row.created_at,
  };
}

/** Public projection — identical shape, used where we want to be explicit. */
export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    provider: user.provider,
    emailVerified: user.emailVerified,
    dailyCalorieGoal: user.dailyCalorieGoal,
    unitSystem: user.unitSystem,
    heightCm: user.heightCm,
    weightKg: user.weightKg,
    proteinTargetG: user.proteinTargetG,
    carbsTargetG: user.carbsTargetG,
    fatTargetG: user.fatTargetG,
    defaultMealCategory: user.defaultMealCategory,
    energyUnit: user.energyUnit ?? "kcal",
    waterGoalMl: user.waterGoalMl,
    reminderSettings: user.reminderSettings,
    createdAt: user.createdAt,
  };
}

// --- Password hashing --------------------------------------------------------

/** Hash a plaintext password with a fresh random salt → "salt:hash". */
async function hashPassword(password: string): Promise<string> {
  const bytes = await Crypto.getRandomBytesAsync(16);
  const salt = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const hash = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    salt + password
  );
  return `${salt}:${hash}`;
}

/** Constant-ish comparison of a candidate password against a stored "salt:hash". */
async function comparePassword(
  password: string,
  stored: string | null
): Promise<boolean> {
  if (!stored) return false;
  const idx = stored.indexOf(":");
  if (idx <= 0) return false;
  const salt = stored.slice(0, idx);
  const expected = stored.slice(idx + 1);
  const actual = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    salt + password
  );
  return actual === expected;
}

// --- Lookups -----------------------------------------------------------------

export function getUserByEmail(email: string): User | null {
  const db = getDb();
  const row = db.getFirstSync<UserRow>(
    "SELECT * FROM users WHERE email = ?",
    [normalizeEmail(email)]
  );
  return row ? mapUser(row) : null;
}

export function getUserById(id: string): User | null {
  const db = getDb();
  const row = db.getFirstSync<UserRow>("SELECT * FROM users WHERE id = ?", [id]);
  return row ? mapUser(row) : null;
}

// --- Creation ----------------------------------------------------------------

export interface CreateUserInput {
  email: string;
  password: string;
  name?: string;
}

/**
 * Create an unverified email/password account and stamp a verification code.
 * Returns the new user plus the generated code (the caller decides whether to
 * surface it — in dev we show it directly in the UI).
 */
export async function createUser(
  input: CreateUserInput
): Promise<{ user: User; code: string }> {
  const db = getDb();
  const email = normalizeEmail(input.email);
  if (getUserByEmail(email)) {
    throw new Error("An account with this email already exists.");
  }
  const id = genId();
  const passwordHash = await hashPassword(input.password);
  const code = generateVerificationCode();
  const expiresAt = verificationExpiry();
  const createdAt = new Date().toISOString();

  db.runSync(
    `INSERT INTO users
       (id, email, name, provider, password_hash, email_verified, verification_code, verification_expires_at, created_at)
     VALUES (?, ?, ?, 'email', ?, 0, ?, ?, ?)`,
    [id, email, input.name ?? null, passwordHash, code, expiresAt, createdAt]
  );

  const user = getUserById(id);
  if (!user) throw new Error("Failed to create account.");
  return { user, code };
}

/** Verify a plaintext password against the stored hash for the given user id. */
export async function verifyPassword(
  userId: string,
  password: string
): Promise<boolean> {
  const db = getDb();
  const row = db.getFirstSync<UserRow>(
    "SELECT * FROM users WHERE id = ?",
    [userId]
  );
  if (!row) return false;
  return comparePassword(password, row.password_hash);
}

// --- Email verification ------------------------------------------------------

/** Regenerate and persist a verification code; returns the new code. */
export function setVerificationCode(email: string): string {
  const db = getDb();
  const code = generateVerificationCode();
  const expiresAt = verificationExpiry();
  db.runSync(
    "UPDATE users SET verification_code = ?, verification_expires_at = ? WHERE email = ?",
    [code, expiresAt, normalizeEmail(email)]
  );
  return code;
}

/** Mark the account verified and clear the stored code. */
export function markEmailVerified(email: string): void {
  const db = getDb();
  db.runSync(
    "UPDATE users SET email_verified = 1, verification_code = NULL, verification_expires_at = NULL WHERE email = ?",
    [normalizeEmail(email)]
  );
}

/** Internal: read the raw verification fields for code checking. */
export function getVerification(email: string): {
  code: string | null;
  expiresAt: string | null;
} | null {
  const db = getDb();
  const row = db.getFirstSync<UserRow>(
    "SELECT * FROM users WHERE email = ?",
    [normalizeEmail(email)]
  );
  if (!row) return null;
  return { code: row.verification_code, expiresAt: row.verification_expires_at };
}

// --- OAuth -------------------------------------------------------------------

export interface OAuthUserInput {
  email: string;
  name?: string;
  provider: Exclude<AuthProvider, "email">;
}

/**
 * Find-or-create a user for an OAuth sign-in. OAuth accounts are always
 * email-verified (the provider attests the email) and have no password.
 */
export function upsertOAuthUser(input: OAuthUserInput): User {
  const db = getDb();
  const email = normalizeEmail(input.email);
  const existing = getUserByEmail(email);
  if (existing) {
    // Keep provider/name current; ensure verified.
    db.runSync(
      "UPDATE users SET provider = ?, email_verified = 1, name = COALESCE(?, name) WHERE id = ?",
      [input.provider, input.name ?? null, existing.id]
    );
    const updated = getUserById(existing.id);
    if (!updated) throw new Error("Failed to update account.");
    return updated;
  }
  const id = genId();
  const createdAt = new Date().toISOString();
  db.runSync(
    `INSERT INTO users
       (id, email, name, provider, password_hash, email_verified, daily_calorie_goal, created_at)
     VALUES (?, ?, ?, ?, NULL, 1, ?, ?)`,
    [
      id,
      email,
      input.name ?? null,
      input.provider,
      DEFAULT_CALORIE_GOAL,
      createdAt,
    ]
  );
  const user = getUserById(id);
  if (!user) throw new Error("Failed to create account.");
  return user;
}

// --- Guest ------------------------------------------------------------------

/**
 * Create an anonymous guest account. Guests have no password, are "verified"
 * (so the session flows like any other), and get a synthetic, unique email so
 * the UNIQUE(email) constraint is never hit. Their data is scoped by user id
 * exactly like a real account; premium features are gated at the UI layer.
 */
export function createGuestUser(): User {
  const db = getDb();
  const id = genId();
  const email = `guest-${id}@guest.nutritrack.local`;
  const createdAt = new Date().toISOString();
  db.runSync(
    `INSERT INTO users
       (id, email, name, provider, password_hash, email_verified, daily_calorie_goal, created_at)
     VALUES (?, ?, ?, 'guest', NULL, 1, ?, ?)`,
    [id, email, "Guest", DEFAULT_CALORIE_GOAL, createdAt]
  );
  const user = getUserById(id);
  if (!user) throw new Error("Failed to start guest session.");
  return user;
}
