import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { useTempDb } from "../helpers/db";

const temp = useTempDb();

// Back next/headers' cookies() with our in-memory jar so session.ts runs its
// real HMAC sign/verify against a controllable store.
vi.mock("next/headers", () => import("../helpers/cookies"));

let session: typeof import("@/lib/session");
let authDb: typeof import("@/lib/auth-db");
let jarMod: typeof import("../helpers/cookies");

beforeAll(async () => {
  session = await import("@/lib/session");
  authDb = await import("@/lib/auth-db");
  jarMod = await import("../helpers/cookies");
});

afterAll(() => temp.cleanup());
afterEach(() => jarMod.cookieJar.clearAll());

describe("signed-cookie session round-trip", () => {
  it("sets a session and reads the same user id back", () => {
    session.setSession("user-123");
    expect(session.getSessionUserId()).toBe("user-123");
  });

  it("returns null when no cookie is present", () => {
    expect(session.getSessionUserId()).toBeNull();
  });

  it("rejects a tampered signature", () => {
    session.setSession("user-abc");
    const raw = jarMod.cookieJar.get("calorie_session")!.value;
    const [id] = raw.split(".");
    jarMod.cookieJar.set("calorie_session", `${id}.deadbeef`);
    expect(session.getSessionUserId()).toBeNull();
  });

  it("rejects a swapped user id (signature no longer matches)", () => {
    session.setSession("user-abc");
    const raw = jarMod.cookieJar.get("calorie_session")!.value;
    const sig = raw.slice(raw.lastIndexOf(".") + 1);
    jarMod.cookieJar.set("calorie_session", `attacker.${sig}`);
    expect(session.getSessionUserId()).toBeNull();
  });

  it("rejects a malformed cookie with no separator", () => {
    jarMod.cookieJar.set("calorie_session", "garbage");
    expect(session.getSessionUserId()).toBeNull();
  });

  it("clearSession removes the cookie value", () => {
    session.setSession("user-xyz");
    expect(session.getSessionUserId()).toBe("user-xyz");
    session.clearSession();
    expect(session.getSessionUserId()).toBeNull();
  });
});

describe("getCurrentUser", () => {
  it("returns null without a session", () => {
    expect(session.getCurrentUser()).toBeNull();
  });

  it("returns the public user for a valid session", async () => {
    const user = authDb.createUser({
      email: "current@example.com",
      password: "password12",
      provider: "email",
    });
    session.setSession(user.id);
    const current = session.getCurrentUser()!;
    expect(current.id).toBe(user.id);
    expect(current.email).toBe("current@example.com");
    expect(current).not.toHaveProperty("passwordHash");
  });

  it("returns null when the session points at a deleted user", async () => {
    const user = authDb.createUser({
      email: "deleted@example.com",
      password: "password12",
      provider: "email",
    });
    session.setSession(user.id);
    const { db } = await import("@/lib/db");
    db.prepare("DELETE FROM users WHERE id = ?").run(user.id);
    expect(session.getCurrentUser()).toBeNull();
  });
});
