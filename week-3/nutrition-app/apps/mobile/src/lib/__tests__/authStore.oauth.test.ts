/**
 * authStore OAuth / Apple / refresh branches not covered by authStore.test.ts:
 * refreshSession, signInWithApple (available + unavailable), and signInWithOAuth
 * routing. Apple's native module is mocked in jest.setup; Platform.OS is patched
 * per-test so the iOS-only guard can be exercised both ways.
 */
jest.mock("../db");

import { Platform } from "react-native";
import * as AppleAuthentication from "expo-apple-authentication";
import {
  continueAsGuest,
  getCurrentUserId,
  logout,
  refreshSession,
  signInWithApple,
  signInWithOAuth,
} from "../authStore";
import { __resetDb } from "../dbTestUtils";

beforeEach(async () => {
  __resetDb();
  await logout();
  jest.clearAllMocks();
});

describe("refreshSession", () => {
  it("returns null when nobody is signed in", async () => {
    expect(await refreshSession()).toBeNull();
  });

  it("re-reads the current user from the db", async () => {
    const guest = await continueAsGuest();
    const refreshed = await refreshSession();
    expect(refreshed?.id).toBe(guest.id);
  });
});

describe("signInWithApple", () => {
  const realOS = Platform.OS;
  afterEach(() => {
    Object.defineProperty(Platform, "OS", { value: realOS, configurable: true });
  });

  function setOS(os: string) {
    Object.defineProperty(Platform, "OS", { value: os, configurable: true });
  }

  it("rejects when not on iOS", async () => {
    setOS("android");
    await expect(signInWithApple()).rejects.toThrow(/isn't available/i);
  });

  it("rejects when Apple auth is unavailable on the device", async () => {
    setOS("ios");
    (AppleAuthentication.isAvailableAsync as jest.Mock).mockResolvedValueOnce(
      false
    );
    await expect(signInWithApple()).rejects.toThrow(/isn't available/i);
  });

  it("signs in and establishes a session (full name + email present)", async () => {
    setOS("ios");
    (AppleAuthentication.isAvailableAsync as jest.Mock).mockResolvedValueOnce(
      true
    );
    const user = await signInWithApple();
    expect(user.provider).toBe("apple");
    expect(user.email).toBe("apple@example.com");
    expect(user.name).toBe("Ada Lovelace");
    expect(getCurrentUserId()).toBe(user.id);
  });

  it("falls back to a synthetic email + undefined name when Apple omits them", async () => {
    setOS("ios");
    (AppleAuthentication.isAvailableAsync as jest.Mock).mockResolvedValueOnce(
      true
    );
    (AppleAuthentication.signInAsync as jest.Mock).mockResolvedValueOnce({
      user: "apple-user-2",
      email: null,
      fullName: null,
    });
    const user = await signInWithApple();
    expect(user.email).toBe("apple-user-2@privaterelay.appleid.com");
    expect(user.name).toBeUndefined();
  });
});

describe("signInWithOAuth", () => {
  it("routes apple to the native flow", async () => {
    Object.defineProperty(Platform, "OS", { value: "ios", configurable: true });
    (AppleAuthentication.isAvailableAsync as jest.Mock).mockResolvedValueOnce(
      true
    );
    const user = await signInWithOAuth("apple");
    expect(user.provider).toBe("apple");
  });

  it("rejects google (must use the hook-based button)", async () => {
    await expect(signInWithOAuth("google")).rejects.toThrow(
      /Continue with Google/i
    );
  });
});
