import * as SecureStore from "expo-secure-store";
import * as AppleAuthentication from "expo-apple-authentication";
import { Platform } from "react-native";
import {
  isVerificationExpired,
  normalizeEmail,
  type AuthProvider,
  type PublicUser,
} from "@calorie/core";
import {
  createGuestUser,
  createUser,
  getUserByEmail,
  getUserById,
  getVerification,
  markEmailVerified,
  setVerificationCode,
  toPublicUser,
  upsertOAuthUser,
  verifyPassword,
} from "./auth-db";

/**
 * Session layer. The signed-in user's id is persisted in expo-secure-store and
 * mirrored in a module-level variable so synchronous data-access code
 * (`nativeStorage`) can scope queries without awaiting storage.
 */

const SESSION_KEY = "auth.userId";

/** Are we running in a dev build? Controls whether we surface verification codes. */
export const IS_DEV = __DEV__;

// In-memory mirror of the persisted session, kept current after loadSession().
let _currentUserId: string | null = null;

/** Synchronous accessor used by nativeStorage to scope every query. */
export function getCurrentUserId(): string | null {
  return _currentUserId;
}

async function persistSession(userId: string | null): Promise<void> {
  _currentUserId = userId;
  if (userId) {
    await SecureStore.setItemAsync(SESSION_KEY, userId);
  } else {
    await SecureStore.deleteItemAsync(SESSION_KEY);
  }
}

/** Restore a previously persisted session. Returns the user, or null. */
export async function loadSession(): Promise<PublicUser | null> {
  const id = await SecureStore.getItemAsync(SESSION_KEY);
  if (!id) {
    _currentUserId = null;
    return null;
  }
  const user = getUserById(id);
  if (!user) {
    // Stale session (db reset); clear it.
    await persistSession(null);
    return null;
  }
  _currentUserId = id;
  return toPublicUser(user);
}

/** Re-read the current session's user from the db (after a profile change). */
export async function refreshSession(): Promise<PublicUser | null> {
  if (!_currentUserId) return null;
  const user = getUserById(_currentUserId);
  return user ? toPublicUser(user) : null;
}

// --- Email / password --------------------------------------------------------

export interface SignUpResult {
  email: string;
  /** Present only in dev — the verification code, so the UI can display it. */
  devCode?: string;
}

/** Create an unverified account and generate a verification code. */
export async function signUp(input: {
  email: string;
  password: string;
  name?: string;
}): Promise<SignUpResult> {
  const { code } = await createUser(input);
  return {
    email: normalizeEmail(input.email),
    devCode: IS_DEV ? code : undefined,
  };
}

/** Confirm an email-verification code; on success the account becomes verified. */
export async function verify(email: string, code: string): Promise<PublicUser> {
  const user = getUserByEmail(email);
  if (!user) throw new Error("No account found for this email.");
  const v = getVerification(email);
  if (!v || !v.code) throw new Error("No verification code is pending.");
  if (isVerificationExpired(v.expiresAt)) {
    throw new Error("This code has expired. Request a new one.");
  }
  if (v.code !== code.trim()) {
    throw new Error("That code doesn't match. Check and try again.");
  }
  markEmailVerified(email);
  const verified = getUserByEmail(email);
  if (!verified) throw new Error("Failed to verify account.");
  await persistSession(verified.id);
  return toPublicUser(verified);
}

/** Regenerate a verification code. Returns the new code in dev. */
export async function resend(email: string): Promise<{ devCode?: string }> {
  const user = getUserByEmail(email);
  if (!user) throw new Error("No account found for this email.");
  const code = setVerificationCode(email);
  return { devCode: IS_DEV ? code : undefined };
}

/** Authenticate with email + password. Throws if the email isn't verified. */
export async function login(
  email: string,
  password: string
): Promise<PublicUser> {
  const user = getUserByEmail(email);
  if (!user) throw new Error("Incorrect email or password.");
  const ok = await verifyPassword(user.id, password);
  if (!ok) throw new Error("Incorrect email or password.");
  if (!user.emailVerified) {
    throw new Error("Please verify your email before signing in.");
  }
  await persistSession(user.id);
  return toPublicUser(user);
}

// --- Guest -------------------------------------------------------------------

/** Start an anonymous guest session (quick-add + daily log; premium gated). */
export async function continueAsGuest(): Promise<PublicUser> {
  const user = createGuestUser();
  await persistSession(user.id);
  return toPublicUser(user);
}

// --- OAuth -------------------------------------------------------------------

/**
 * Complete a Google sign-in given an OAuth access token obtained by the
 * `useGoogleAuth` hook. Fetches the userinfo, upserts the user, sets session.
 */
export async function completeGoogleSignIn(
  accessToken: string
): Promise<PublicUser> {
  const res = await fetch("https://www.googleapis.com/userinfo/v2/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error("Couldn't fetch your Google profile. Try again.");
  }
  const profile = (await res.json()) as {
    email?: string;
    name?: string;
  };
  if (!profile.email) {
    throw new Error("Google didn't return an email for this account.");
  }
  const user = upsertOAuthUser({
    email: profile.email,
    name: profile.name,
    provider: "google",
  });
  await persistSession(user.id);
  return toPublicUser(user);
}

/** Sign in with Apple (iOS only). */
export async function signInWithApple(): Promise<PublicUser> {
  if (Platform.OS !== "ios" || !(await AppleAuthentication.isAvailableAsync())) {
    throw new Error("Sign in with Apple isn't available on this device.");
  }
  const credential = await AppleAuthentication.signInAsync({
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
  });
  // Apple only returns email/name on first sign-in; fall back to a stable
  // synthetic email keyed on the Apple user id for subsequent sign-ins.
  const email =
    credential.email ?? `${credential.user}@privaterelay.appleid.com`;
  const name = credential.fullName
    ? [credential.fullName.givenName, credential.fullName.familyName]
        .filter(Boolean)
        .join(" ") || undefined
    : undefined;
  const user = upsertOAuthUser({ email, name, provider: "apple" });
  await persistSession(user.id);
  return toPublicUser(user);
}

/**
 * Route an OAuth sign-in by provider. Google must be driven by the
 * `useGoogleAuth` hook (it needs a React component context), so calling this
 * with "google" throws a helpful error.
 */
export async function signInWithOAuth(
  provider: Exclude<AuthProvider, "email">
): Promise<PublicUser> {
  if (provider === "apple") return signInWithApple();
  throw new Error("Use the Continue with Google button to sign in with Google.");
}

/** Clear the session. */
export async function logout(): Promise<void> {
  await persistSession(null);
}
