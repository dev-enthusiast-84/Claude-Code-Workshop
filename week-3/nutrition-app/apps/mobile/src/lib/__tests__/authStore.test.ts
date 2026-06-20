/**
 * Session-layer tests (authStore.ts): signUp -> verify -> login flow,
 * continueAsGuest, logout, loadSession via the mocked secure-store, and the
 * Google OAuth completion via mocked fetch.
 */
jest.mock("../db");

import * as SecureStore from "expo-secure-store";
import {
  completeGoogleSignIn,
  continueAsGuest,
  getCurrentUserId,
  loadSession,
  login,
  logout,
  resend,
  signUp,
  verify,
} from "../authStore";
import { createUser } from "../auth-db";
import { __resetDb } from "../dbTestUtils";

beforeEach(async () => {
  __resetDb();
  // Clear the in-memory secure-store between tests.
  await SecureStore.deleteItemAsync("auth.userId");
  await logout();
});

describe("signUp -> verify -> session", () => {
  it("signs up, returns a dev code, verifies, and establishes a session", async () => {
    const res = await signUp({ email: "Flow@Example.com", password: "password1" });
    expect(res.email).toBe("flow@example.com");
    expect(res.devCode).toMatch(/^\d{6}$/); // __DEV__ is true under jest

    const user = await verify("flow@example.com", res.devCode!);
    expect(user.emailVerified).toBe(true);
    // Session persisted both in-memory and to secure-store.
    expect(getCurrentUserId()).toBe(user.id);
    expect(await SecureStore.getItemAsync("auth.userId")).toBe(user.id);
  });

  it("rejects a wrong verification code", async () => {
    const res = await signUp({ email: "wrong@example.com", password: "password1" });
    const bad = res.devCode === "000000" ? "111111" : "000000";
    await expect(verify("wrong@example.com", bad)).rejects.toThrow(/doesn't match/i);
  });

  it("verify throws for an unknown email", async () => {
    await expect(verify("nobody@example.com", "123456")).rejects.toThrow(
      /No account found/i
    );
  });

  it("resend issues a fresh code in dev", async () => {
    await signUp({ email: "re@example.com", password: "password1" });
    const { devCode } = await resend("re@example.com");
    expect(devCode).toMatch(/^\d{6}$/);
  });
});

describe("login", () => {
  it("logs in a verified user", async () => {
    const res = await signUp({ email: "login@example.com", password: "password1" });
    await verify("login@example.com", res.devCode!);
    await logout();

    const user = await login("login@example.com", "password1");
    expect(user.email).toBe("login@example.com");
    expect(getCurrentUserId()).toBe(user.id);
  });

  it("rejects an unverified account", async () => {
    await signUp({ email: "unverified@example.com", password: "password1" });
    await expect(login("unverified@example.com", "password1")).rejects.toThrow(
      /verify your email/i
    );
  });

  it("rejects a wrong password with a generic message", async () => {
    const res = await signUp({ email: "p@example.com", password: "password1" });
    await verify("p@example.com", res.devCode!);
    await expect(login("p@example.com", "nope9999")).rejects.toThrow(
      /Incorrect email or password/i
    );
  });

  it("rejects an unknown email", async () => {
    await expect(login("ghost@example.com", "password1")).rejects.toThrow(
      /Incorrect email or password/i
    );
  });
});

describe("continueAsGuest / logout", () => {
  it("starts a guest session and persists it", async () => {
    const guest = await continueAsGuest();
    expect(guest.provider).toBe("guest");
    expect(getCurrentUserId()).toBe(guest.id);
    expect(await SecureStore.getItemAsync("auth.userId")).toBe(guest.id);
  });

  it("logout clears the in-memory and persisted session", async () => {
    await continueAsGuest();
    await logout();
    expect(getCurrentUserId()).toBeNull();
    expect(await SecureStore.getItemAsync("auth.userId")).toBeNull();
  });
});

describe("loadSession", () => {
  it("returns null when nothing is stored", async () => {
    expect(await loadSession()).toBeNull();
    expect(getCurrentUserId()).toBeNull();
  });

  it("restores a valid persisted session", async () => {
    const guest = await continueAsGuest();
    // Simulate a fresh process: only secure-store survives.
    const restored = await loadSession();
    expect(restored?.id).toBe(guest.id);
    expect(getCurrentUserId()).toBe(guest.id);
  });

  it("clears a stale session whose user no longer exists", async () => {
    await SecureStore.setItemAsync("auth.userId", "ghost-id");
    const restored = await loadSession();
    expect(restored).toBeNull();
    expect(await SecureStore.getItemAsync("auth.userId")).toBeNull();
  });
});

describe("completeGoogleSignIn", () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  it("fetches the profile, upserts the user, and sets a session", async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({ email: "gmail@example.com", name: "G User" }),
    })) as unknown as typeof fetch;

    const user = await completeGoogleSignIn("tok-123");
    expect(user.email).toBe("gmail@example.com");
    expect(user.provider).toBe("google");
    expect(getCurrentUserId()).toBe(user.id);
  });

  it("throws when the profile fetch fails", async () => {
    global.fetch = jest.fn(async () => ({ ok: false })) as unknown as typeof fetch;
    await expect(completeGoogleSignIn("bad")).rejects.toThrow(/Google profile/i);
  });

  it("throws when Google returns no email", async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({ name: "No Email" }),
    })) as unknown as typeof fetch;
    await expect(completeGoogleSignIn("tok")).rejects.toThrow(/didn't return an email/i);
  });
});
