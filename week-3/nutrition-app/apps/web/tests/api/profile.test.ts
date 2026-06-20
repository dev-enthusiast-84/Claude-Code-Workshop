import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { useTempDb } from "../helpers/db";

const temp = useTempDb();
vi.mock("next/headers", () => import("../helpers/cookies"));

let session: typeof import("@/lib/session");
let authDb: typeof import("@/lib/auth-db");
let jarMod: typeof import("../helpers/cookies");
let profile: typeof import("@/app/api/profile/route");
let userId: string;

function req(method: string, body?: unknown): Request {
  return new Request("http://t/api/profile", {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

beforeAll(async () => {
  session = await import("@/lib/session");
  authDb = await import("@/lib/auth-db");
  jarMod = await import("../helpers/cookies");
  profile = await import("@/app/api/profile/route");
  userId = authDb.createUser({
    email: "profile@example.com",
    password: "password12",
    provider: "email",
  }).id;
});

afterAll(() => temp.cleanup());
afterEach(() => jarMod.cookieJar.clearAll());

describe("/api/profile", () => {
  it("401 when unauthenticated", async () => {
    expect((await profile.GET()).status).toBe(401);
    expect((await profile.PATCH(req("PATCH", { unitSystem: "imperial" }))).status).toBe(401);
  });

  it("GET returns the profile with defaults", async () => {
    session.setSession(userId);
    const body = await (await profile.GET()).json();
    expect(body.user.unitSystem).toBe("metric");
    expect(body.user.dailyCalorieGoal).toBe(2000);
  });

  it("PATCH updates unit system, body metrics, and goal (clamped)", async () => {
    session.setSession(userId);
    const res = await profile.PATCH(
      req("PATCH", { unitSystem: "imperial", heightCm: 180, weightKg: 80, dailyCalorieGoal: 2400 })
    );
    expect(res.status).toBe(200);
    const { user } = await res.json();
    expect(user.unitSystem).toBe("imperial");
    expect(user.heightCm).toBe(180);
    expect(user.weightKg).toBe(80);
    expect(user.dailyCalorieGoal).toBe(2400);

    // Persisted across reads.
    const again = await (await profile.GET()).json();
    expect(again.user.unitSystem).toBe("imperial");
  });

  it("400 on invalid JSON body", async () => {
    session.setSession(userId);
    const bad = new Request("http://t/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: "{not json",
    });
    expect((await profile.PATCH(bad)).status).toBe(400);
  });

  it("404 when the signed-in user no longer exists", async () => {
    const ghost = authDb.createUser({
      email: "ghost@example.com",
      password: "password12",
      provider: "email",
    });
    session.setSession(ghost.id);
    const { db } = await import("@/lib/db");
    db.prepare("DELETE FROM users WHERE id = ?").run(ghost.id);
    const res = await profile.PATCH(req("PATCH", { unitSystem: "imperial" }));
    expect(res.status).toBe(404);
  });
});

describe("auth-db.updateProfile", () => {
  it("clamps an out-of-range goal and normalizes unit system", () => {
    const u = authDb.updateProfile(userId, { dailyCalorieGoal: 50, unitSystem: "metric" });
    expect(u?.dailyCalorieGoal).toBeGreaterThanOrEqual(500);
    expect(u?.unitSystem).toBe("metric");
  });
});
