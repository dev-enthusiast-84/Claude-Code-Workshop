import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { useTempDb } from "../helpers/db";

const temp = useTempDb();
vi.mock("next/headers", () => import("../helpers/cookies"));

// Mock the email layer so the route never touches nodemailer/SMTP.
const sendDigestEmail = vi.fn().mockResolvedValue(undefined);
vi.mock("@/lib/email", () => ({
  sendDigestEmail: (...a: unknown[]) => sendDigestEmail(...a),
}));

let session: typeof import("@/lib/session");
let authDb: typeof import("@/lib/auth-db");
let queries: typeof import("@/lib/queries");
let jarMod: typeof import("../helpers/cookies");
let route: typeof import("@/app/api/reminders/digest/route");
let userId: string;

function req(body?: unknown): Request {
  return new Request("http://t/api/reminders/digest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : "{not json",
  });
}

beforeAll(async () => {
  session = await import("@/lib/session");
  authDb = await import("@/lib/auth-db");
  queries = await import("@/lib/queries");
  jarMod = await import("../helpers/cookies");
  route = await import("@/app/api/reminders/digest/route");
  userId = authDb.createUser({
    email: "digest@example.com",
    name: "Dana",
    password: "password12",
    provider: "email",
  }).id;
});

afterAll(() => temp.cleanup());
afterEach(() => {
  jarMod.cookieJar.clearAll();
  sendDigestEmail.mockClear();
});

describe("POST /api/reminders/digest", () => {
  it("401 when unauthenticated", async () => {
    const res = await route.POST(req({ type: "daily" }));
    expect(res.status).toBe(401);
    expect(sendDigestEmail).not.toHaveBeenCalled();
  });

  it("sends a daily digest from today's log", async () => {
    session.setSession(userId);
    const food = {
      id: "f1",
      name: "Eggs",
      servingSize: "2 eggs",
      baseGrams: 100,
      calories: 150,
      protein: 12,
      carbs: 1,
      fat: 10,
      isCustom: false,
    };
    queries.addEntry(userId, {
      food,
      unit: "serving",
      amount: 1,
      date: (await import("@calorie/core")).today(),
      category: "breakfast",
    });

    const res = await route.POST(req({ type: "daily" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(sendDigestEmail).toHaveBeenCalledOnce();
    const [to, subject, html] = sendDigestEmail.mock.calls[0];
    expect(to).toBe("digest@example.com");
    expect(subject).toContain("daily nutrition recap");
    expect(html).toContain("Dana");
  });

  it("sends a weekly digest from the health profile", async () => {
    session.setSession(userId);
    const res = await route.POST(req({ type: "weekly" }));
    expect(res.status).toBe(200);
    expect(sendDigestEmail).toHaveBeenCalledOnce();
    expect(sendDigestEmail.mock.calls[0][1]).toContain("week in review");
  });

  it("400 on an unknown digest type", async () => {
    session.setSession(userId);
    const res = await route.POST(req({ type: "monthly" }));
    expect(res.status).toBe(400);
    expect(sendDigestEmail).not.toHaveBeenCalled();
  });

  it("400 on invalid JSON body", async () => {
    session.setSession(userId);
    const res = await route.POST(req()); // helper sends "{not json"
    expect(res.status).toBe(400);
  });

  it("404 when the signed-in user no longer exists", async () => {
    const ghost = authDb.createUser({
      email: "ghost-digest@example.com",
      password: "password12",
      provider: "email",
    });
    session.setSession(ghost.id);
    const { db } = await import("@/lib/db");
    db.prepare("DELETE FROM users WHERE id = ?").run(ghost.id);
    const res = await route.POST(req({ type: "daily" }));
    expect(res.status).toBe(404);
  });
});
