import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Food } from "@calorie/core";
import { useTempDb } from "../helpers/db";

const temp = useTempDb();
process.env.GEMINI_API_KEY = "test-key";

vi.mock("next/headers", () => import("../helpers/cookies"));

// Mock the AI swap suggester so no real network is hit. Keep NutritionError real.
// (A second spy is mocked alongside it to work around a vitest unhandled-
// rejection false-positive that only triggers when a single mocked export both
// resolves and rejects across tests in the same file.)
const suggest = vi.fn();
const lookupTextNoop = vi.fn();
vi.mock("@calorie/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@calorie/core")>();
  return {
    ...actual,
    suggestHealthyAlternatives: (...a: unknown[]) => suggest(...a),
    lookupNutritionByText: (...a: unknown[]) => lookupTextNoop(...a),
  };
});

let session: typeof import("@/lib/session");
let authDb: typeof import("@/lib/auth-db");
let jarMod: typeof import("../helpers/cookies");
let queries: typeof import("@/lib/queries");
let healthProfile: typeof import("@/app/api/health-profile/route");
let alternatives: typeof import("@/app/api/health/alternatives/route");
let core: typeof import("@calorie/core");

let premiumUserId: string;
let guestUserId: string;

const food: Food = {
  id: "f1",
  name: "Pizza",
  servingSize: "1 slice",
  baseGrams: 100,
  calories: 285,
  protein: 12,
  carbs: 36,
  fat: 10,
  isCustom: false,
};

function req(url: string, method: string, body?: unknown): Request {
  return new Request(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

beforeAll(async () => {
  session = await import("@/lib/session");
  authDb = await import("@/lib/auth-db");
  jarMod = await import("../helpers/cookies");
  queries = await import("@/lib/queries");
  core = await import("@calorie/core");
  healthProfile = await import("@/app/api/health-profile/route");
  alternatives = await import("@/app/api/health/alternatives/route");

  premiumUserId = authDb.createUser({
    email: "health@example.com",
    password: "password12",
    provider: "email",
  }).id;
  guestUserId = authDb.createGuestUser().id;
});

beforeEach(() => {
  suggest.mockReset();
  lookupTextNoop.mockReset();
});
afterAll(() => temp.cleanup());
afterEach(() => jarMod.cookieJar.clearAll());

function signInPremium() {
  session.setSession(premiumUserId);
}
function signInGuest() {
  session.setSession(guestUserId);
}

describe("GET /api/health-profile", () => {
  it("401 when unauthenticated", () => {
    expect(healthProfile.GET().status).toBe(401);
  });

  it("returns a profile built from the last 7 days for the signed-in user", async () => {
    signInPremium();
    // Log two entries in the last-7-days window.
    const days = core.last7Days();
    queries.addEntry(premiumUserId, { food, unit: "serving", amount: 1, date: days[6] });
    queries.addEntry(premiumUserId, { food, unit: "serving", amount: 1, date: days[3] });

    const res = healthProfile.GET();
    expect(res.status).toBe(200);
    const profile = (await res.json()) as { daysLogged: number; topFoods: { name: string }[] };
    expect(profile.daysLogged).toBe(2);
    expect(profile.topFoods[0].name).toBe("Pizza");
  });
});

describe("POST /api/health/alternatives", () => {
  it("401 when unauthenticated", async () => {
    const res = await alternatives.POST(req("http://t/api/health/alternatives", "POST", {}));
    expect(res.status).toBe(401);
    expect(suggest).not.toHaveBeenCalled();
  });

  it("403 for a guest (and never calls the AI)", async () => {
    signInGuest();
    const res = await alternatives.POST(req("http://t/api/health/alternatives", "POST", { avgCalories: 2000 }));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe(core.UPGRADE_PROMPT);
    expect(suggest).not.toHaveBeenCalled();
  });

  it("returns mocked suggestions for a premium user", async () => {
    signInPremium();
    suggest.mockResolvedValue([
      { food: "Pizza", alternative: "Veggie wrap", reason: "Lower in saturated fat." },
    ]);
    const res = await alternatives.POST(
      req("http://t/api/health/alternatives", "POST", {
        avgCalories: 2200,
        daysLogged: 5,
        macroSplit: { protein: 20, carbs: 50, fat: 30 },
        goalDelta: 200,
        topFoods: [{ name: "Pizza", count: 3, calories: 855 }],
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.suggestions).toHaveLength(1);
    expect(body.suggestions[0].alternative).toBe("Veggie wrap");
    // The summary string is built from the profile and passed to the AI.
    expect(suggest).toHaveBeenCalledTimes(1);
    expect(suggest.mock.calls[0][0]).toBe("test-key");
    expect(String(suggest.mock.calls[0][1])).toContain("Pizza");
  });

  it("accepts a pre-built {summary} string", async () => {
    signInPremium();
    suggest.mockResolvedValue([]);
    const res = await alternatives.POST(
      req("http://t/api/health/alternatives", "POST", { summary: "I ate a lot of fries." })
    );
    expect(res.status).toBe(200);
    expect(suggest.mock.calls[0][1]).toBe("I ate a lot of fries.");
  });

  it("maps a NutritionError to its status", async () => {
    signInPremium();
    suggest.mockRejectedValue(new core.NutritionError("Gemini failed.", 502));
    const res = await alternatives.POST(req("http://t/api/health/alternatives", "POST", { avgCalories: 2000 }));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/Gemini failed/);
  });

  it("400 on invalid JSON", async () => {
    signInPremium();
    const res = await alternatives.POST(
      new Request("http://t/api/health/alternatives", { method: "POST", body: "{bad" })
    );
    expect(res.status).toBe(400);
  });

  it("builds the macro-split / goal-delta / fallback summary parts", async () => {
    signInPremium();
    suggest.mockResolvedValue([]);
    // macroSplit + goalDelta (under-goal) branches.
    await alternatives.POST(
      req("http://t/api/health/alternatives", "POST", {
        macroSplit: { protein: 20, carbs: 50, fat: 30 },
        goalDelta: -150,
      })
    );
    expect(String(suggest.mock.calls[0][1])).toContain("under their daily goal");
    expect(String(suggest.mock.calls[0][1])).toContain("Macro split");

    // Empty body → the "no detailed breakdown" fallback summary.
    suggest.mockClear();
    await alternatives.POST(
      req("http://t/api/health/alternatives", "POST", {})
    );
    expect(String(suggest.mock.calls[0][1])).toContain(
      "no detailed breakdown"
    );
  });

  it("500 when GEMINI_API_KEY is missing", async () => {
    signInPremium();
    const saved = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    const res = await alternatives.POST(
      req("http://t/api/health/alternatives", "POST", { avgCalories: 2000 })
    );
    expect(res.status).toBe(500);
    process.env.GEMINI_API_KEY = saved;
  });

  it("maps a non-NutritionError to 500", async () => {
    signInPremium();
    suggest.mockImplementationOnce(async () => {
      throw new Error("plain failure");
    });
    const res = await alternatives.POST(
      req("http://t/api/health/alternatives", "POST", { avgCalories: 2000 })
    );
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/plain failure/);
  });
});
