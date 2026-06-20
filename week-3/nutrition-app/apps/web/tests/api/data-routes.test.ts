import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Food } from "@calorie/core";
import { useTempDb } from "../helpers/db";

const temp = useTempDb();
vi.mock("next/headers", () => import("../helpers/cookies"));

let session: typeof import("@/lib/session");
let authDb: typeof import("@/lib/auth-db");
let jarMod: typeof import("../helpers/cookies");

let foods: typeof import("@/app/api/foods/route");
let foodsId: typeof import("@/app/api/foods/[id]/route");
let log: typeof import("@/app/api/log/route");
let logEntry: typeof import("@/app/api/log/[entryId]/route");
let logSummary: typeof import("@/app/api/log/summary/route");
let goal: typeof import("@/app/api/goal/route");

let userId: string;

const food: Food = {
  id: "f1",
  name: "Test Food",
  servingSize: "100 g",
  baseGrams: 100,
  calories: 200,
  protein: 10,
  carbs: 20,
  fat: 5,
  isCustom: false,
};

function req(url: string, method: string, body?: unknown): Request {
  return new Request(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

function signIn() {
  session.setSession(userId);
}

beforeAll(async () => {
  session = await import("@/lib/session");
  authDb = await import("@/lib/auth-db");
  jarMod = await import("../helpers/cookies");
  foods = await import("@/app/api/foods/route");
  foodsId = await import("@/app/api/foods/[id]/route");
  log = await import("@/app/api/log/route");
  logEntry = await import("@/app/api/log/[entryId]/route");
  logSummary = await import("@/app/api/log/summary/route");
  goal = await import("@/app/api/goal/route");

  userId = authDb.createUser({
    email: "routes@example.com",
    password: "password12",
    provider: "email",
  }).id;
});

afterAll(() => temp.cleanup());
afterEach(() => jarMod.cookieJar.clearAll());

describe("auth gating (401 when unauthenticated)", () => {
  it("foods GET, log GET, goal GET, summary GET all 401", async () => {
    expect((await foods.GET()).status).toBe(401);
    expect((await log.GET(req("http://t/api/log?date=2026-06-01", "GET"))).status).toBe(401);
    expect((await goal.GET()).status).toBe(401);
    expect(
      (await logSummary.GET(req("http://t/api/log/summary?from=2026-06-01&to=2026-06-02", "GET")))
        .status
    ).toBe(401);
  });
});

describe("foods route", () => {
  it("GET returns seeded foods for the user", async () => {
    signIn();
    const res = await foods.GET();
    expect(res.status).toBe(200);
    const data = (await res.json()) as Food[];
    expect(data.length).toBeGreaterThanOrEqual(24);
  });

  it("POST creates a custom food (201) and DELETE removes it", async () => {
    signIn();
    const res = await foods.POST(
      req("http://t/api/foods", "POST", {
        name: "Routed Food",
        servingSize: "1 cup",
        baseGrams: 100,
        calories: 100,
        protein: 1,
        carbs: 2,
        fat: 3,
      })
    );
    expect(res.status).toBe(201);
    const created = (await res.json()) as Food;
    expect(created.isCustom).toBe(true);

    const del = await foodsId.DELETE(req(`http://t/api/foods/${created.id}`, "DELETE"), {
      params: { id: created.id },
    });
    expect(del.status).toBe(200);
  });

  it("POST 400 on invalid food", async () => {
    signIn();
    const res = await foods.POST(req("http://t/api/foods", "POST", { name: "" }));
    expect(res.status).toBe(400);
    expect((await res.json()).errors).toBeTruthy();
  });

  it("POST 400 on invalid JSON", async () => {
    signIn();
    const res = await foods.POST(
      new Request("http://t/api/foods", { method: "POST", body: "{bad" })
    );
    expect(res.status).toBe(400);
  });
});

describe("log routes", () => {
  it("POST adds an entry, GET reads it, PATCH updates, DELETE removes", async () => {
    signIn();
    const add = await log.POST(
      req("http://t/api/log", "POST", {
        food,
        unit: "serving",
        amount: 2,
        date: "2026-07-01",
        category: "lunch",
      })
    );
    expect(add.status).toBe(201);
    const entry = await add.json();

    const list = await (await log.GET(req("http://t/api/log?date=2026-07-01", "GET"))).json();
    expect(list).toHaveLength(1);

    const patched = await logEntry.PATCH(
      req(`http://t/api/log/${entry.entryId}`, "PATCH", { amount: 5 }),
      { params: { entryId: entry.entryId } }
    );
    expect(patched.status).toBe(200);
    expect((await patched.json()).amount).toBe(5);

    const del = await logEntry.DELETE(req(`http://t/api/log/${entry.entryId}`, "DELETE"), {
      params: { entryId: entry.entryId },
    });
    expect(del.status).toBe(200);
    const after = await (await log.GET(req("http://t/api/log?date=2026-07-01", "GET"))).json();
    expect(after).toHaveLength(0);
  });

  it("POST 400 when fields missing", async () => {
    signIn();
    const res = await log.POST(req("http://t/api/log", "POST", { food }));
    expect(res.status).toBe(400);
  });

  it("GET 400 when date missing", async () => {
    signIn();
    const res = await log.GET(req("http://t/api/log", "GET"));
    expect(res.status).toBe(400);
  });

  it("DELETE clears a day", async () => {
    signIn();
    await log.POST(
      req("http://t/api/log", "POST", { food, unit: "serving", amount: 1, date: "2026-07-02" })
    );
    const res = await log.DELETE(req("http://t/api/log?date=2026-07-02", "DELETE"));
    expect(res.status).toBe(200);
    const after = await (await log.GET(req("http://t/api/log?date=2026-07-02", "GET"))).json();
    expect(after).toHaveLength(0);
  });

  it("DELETE 400 when date missing", async () => {
    signIn();
    expect((await log.DELETE(req("http://t/api/log", "DELETE"))).status).toBe(400);
  });

  it("PATCH 404 for a missing entry", async () => {
    signIn();
    const res = await logEntry.PATCH(req("http://t/api/log/nope", "PATCH", { amount: 1 }), {
      params: { entryId: "nope" },
    });
    expect(res.status).toBe(404);
  });

  it("PATCH 400 on invalid JSON", async () => {
    signIn();
    const res = await logEntry.PATCH(
      new Request("http://t/api/log/x", { method: "PATCH", body: "{bad" }),
      { params: { entryId: "x" } }
    );
    expect(res.status).toBe(400);
  });

  it("summary GET returns scaled totals, 400 when params missing", async () => {
    signIn();
    await log.POST(
      req("http://t/api/log", "POST", { food, unit: "serving", amount: 1, date: "2026-07-05" })
    );
    const res = await logSummary.GET(
      req("http://t/api/log/summary?from=2026-07-01&to=2026-07-31", "GET")
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.find((d: { date: string }) => d.date === "2026-07-05").calories).toBe(200);

    const bad = await logSummary.GET(req("http://t/api/log/summary", "GET"));
    expect(bad.status).toBe(400);
  });
});

describe("goal route", () => {
  it("GET returns the goal, PUT clamps and persists", async () => {
    signIn();
    const get = await goal.GET();
    expect((await get.json()).goal).toBe(2000);

    const put = await goal.PUT(req("http://t/api/goal", "PUT", { goal: 100 }));
    expect((await put.json()).goal).toBe(500); // clamped

    const get2 = await goal.GET();
    expect((await get2.json()).goal).toBe(500);
  });

  it("PUT 400 on invalid JSON", async () => {
    signIn();
    const res = await goal.PUT(new Request("http://t/api/goal", { method: "PUT", body: "{bad" }));
    expect(res.status).toBe(400);
  });
});
