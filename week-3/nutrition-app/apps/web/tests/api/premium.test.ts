import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Food } from "@calorie/core";
import { useTempDb } from "../helpers/db";

const temp = useTempDb();
process.env.GEMINI_API_KEY = "test-key";

vi.mock("next/headers", () => import("../helpers/cookies"));

// Mock the AI lookups so no real network is hit. Keep the real NutritionError.
const lookupText = vi.fn();
const lookupImage = vi.fn();
vi.mock("@calorie/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@calorie/core")>();
  return {
    ...actual,
    lookupNutritionByText: (...a: unknown[]) => lookupText(...a),
    lookupNutritionByImage: (...a: unknown[]) => lookupImage(...a),
  };
});

let session: typeof import("@/lib/session");
let authDb: typeof import("@/lib/auth-db");
let jarMod: typeof import("../helpers/cookies");
let mealPlan: typeof import("@/app/api/meal-plan/route");
let mealPlanId: typeof import("@/app/api/meal-plan/[planId]/route");
let nutritionText: typeof import("@/app/api/nutrition/text/route");
let nutritionImage: typeof import("@/app/api/nutrition/image/route");
let core: typeof import("@calorie/core");

let premiumUserId: string;
let guestUserId: string;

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

beforeAll(async () => {
  session = await import("@/lib/session");
  authDb = await import("@/lib/auth-db");
  jarMod = await import("../helpers/cookies");
  core = await import("@calorie/core");
  mealPlan = await import("@/app/api/meal-plan/route");
  mealPlanId = await import("@/app/api/meal-plan/[planId]/route");
  nutritionText = await import("@/app/api/nutrition/text/route");
  nutritionImage = await import("@/app/api/nutrition/image/route");

  premiumUserId = authDb.createUser({
    email: "premium@example.com",
    password: "password12",
    provider: "email",
  }).id;
  guestUserId = authDb.createGuestUser().id;
});

beforeEach(() => {
  lookupText.mockReset();
  lookupImage.mockReset();
});

afterAll(() => temp.cleanup());
afterEach(() => jarMod.cookieJar.clearAll());

function signInPremium() {
  session.setSession(premiumUserId);
}
function signInGuest() {
  session.setSession(guestUserId);
}

describe("premium gating", () => {
  it("401 when unauthenticated (meal-plan + nutrition)", async () => {
    expect((await mealPlan.GET(req("http://t/api/meal-plan?from=a&to=b", "GET"))).status).toBe(401);
    expect((await nutritionText.POST(req("http://t/api/nutrition/text", "POST", { description: "x" }))).status).toBe(401);
    expect((await nutritionImage.POST(req("http://t/api/nutrition/image", "POST"))).status).toBe(401);
  });

  it("403 for a guest on meal-plan", async () => {
    signInGuest();
    const res = await mealPlan.GET(req("http://t/api/meal-plan?from=2026-06-01&to=2026-06-30", "GET"));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe(core.UPGRADE_PROMPT);
  });

  it("403 for a guest on nutrition text + image", async () => {
    signInGuest();
    expect(
      (await nutritionText.POST(req("http://t/api/nutrition/text", "POST", { description: "eggs" }))).status
    ).toBe(403);
    expect(
      (await nutritionImage.POST(req("http://t/api/nutrition/image", "POST"))).status
    ).toBe(403);
    // The AI lookup must never be called for a gated request.
    expect(lookupText).not.toHaveBeenCalled();
    expect(lookupImage).not.toHaveBeenCalled();
  });
});

describe("meal-plan happy path (premium)", () => {
  it("POST adds, GET lists, DELETE by id, DELETE clears range", async () => {
    signInPremium();
    const add = await mealPlan.POST(
      req("http://t/api/meal-plan", "POST", { food, unit: "serving", amount: 2, date: "2026-08-01" })
    );
    expect(add.status).toBe(201);
    const entry = await add.json();

    const list = await (
      await mealPlan.GET(req("http://t/api/meal-plan?from=2026-08-01&to=2026-08-31", "GET"))
    ).json();
    expect(list).toHaveLength(1);

    const del = await mealPlanId.DELETE(req(`http://t/api/meal-plan/${entry.planId}`, "DELETE"), {
      params: { planId: entry.planId },
    });
    expect(del.status).toBe(200);

    // Add again then clear via range DELETE.
    await mealPlan.POST(
      req("http://t/api/meal-plan", "POST", { food, unit: "serving", amount: 1, date: "2026-08-05" })
    );
    const clr = await mealPlan.DELETE(req("http://t/api/meal-plan?from=2026-08-01&to=2026-08-31", "DELETE"));
    expect(clr.status).toBe(200);
    const after = await (
      await mealPlan.GET(req("http://t/api/meal-plan?from=2026-08-01&to=2026-08-31", "GET"))
    ).json();
    expect(after).toHaveLength(0);
  });

  it("GET 400 when from/to missing", async () => {
    signInPremium();
    expect((await mealPlan.GET(req("http://t/api/meal-plan", "GET"))).status).toBe(400);
  });

  it("POST 400 when fields missing", async () => {
    signInPremium();
    expect((await mealPlan.POST(req("http://t/api/meal-plan", "POST", { food }))).status).toBe(400);
  });

  it("DELETE 400 when range missing", async () => {
    signInPremium();
    expect((await mealPlan.DELETE(req("http://t/api/meal-plan", "DELETE"))).status).toBe(400);
  });
});

describe("nutrition text route (premium, mocked core)", () => {
  it("returns the mocked result", async () => {
    signInPremium();
    lookupText.mockResolvedValue({ items: [{ name: "Eggs", servingSize: "2", baseGrams: 100, calories: 140, protein: 12, carbs: 1, fat: 10 }] });
    const res = await nutritionText.POST(
      req("http://t/api/nutrition/text", "POST", { description: "two eggs" })
    );
    expect(res.status).toBe(200);
    expect((await res.json()).items[0].name).toBe("Eggs");
    expect(lookupText).toHaveBeenCalledWith("test-key", "two eggs");
  });

  it("maps NutritionError to its status", async () => {
    signInPremium();
    lookupText.mockRejectedValue(new core.NutritionError("Please describe what you ate.", 400));
    const res = await nutritionText.POST(
      req("http://t/api/nutrition/text", "POST", { description: "" })
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/describe/);
  });

  it("maps a generic error to 500", async () => {
    signInPremium();
    lookupText.mockRejectedValue(new Error("boom"));
    const res = await nutritionText.POST(
      req("http://t/api/nutrition/text", "POST", { description: "x" })
    );
    expect(res.status).toBe(500);
  });

  it("400 on invalid JSON", async () => {
    signInPremium();
    const res = await nutritionText.POST(
      new Request("http://t/api/nutrition/text", { method: "POST", body: "{bad" })
    );
    expect(res.status).toBe(400);
  });
});

describe("nutrition image route (premium, mocked core)", () => {
  it("returns the mocked result for an uploaded image", async () => {
    signInPremium();
    lookupImage.mockResolvedValue({ items: [{ name: "Salad", servingSize: "1 bowl", baseGrams: 200, calories: 150, protein: 5, carbs: 20, fat: 7 }] });
    const form = new FormData();
    form.set("image", new File([new Uint8Array([1, 2, 3])], "meal.jpg", { type: "image/jpeg" }));
    const res = await nutritionImage.POST(
      new Request("http://t/api/nutrition/image", { method: "POST", body: form })
    );
    expect(res.status).toBe(200);
    expect((await res.json()).items[0].name).toBe("Salad");
    expect(lookupImage).toHaveBeenCalled();
  });

  it("400 when no image file provided", async () => {
    signInPremium();
    const form = new FormData();
    const res = await nutritionImage.POST(
      new Request("http://t/api/nutrition/image", { method: "POST", body: form })
    );
    expect(res.status).toBe(400);
  });

  it("maps NutritionError to its status", async () => {
    signInPremium();
    lookupImage.mockRejectedValue(new core.NutritionError("No foods could be identified.", 502));
    const form = new FormData();
    form.set("image", new File([new Uint8Array([1])], "m.jpg", { type: "image/jpeg" }));
    const res = await nutritionImage.POST(
      new Request("http://t/api/nutrition/image", { method: "POST", body: form })
    );
    expect(res.status).toBe(502);
  });

  it("maps a generic error to 500", async () => {
    signInPremium();
    lookupImage.mockRejectedValue(new Error("boom"));
    const form = new FormData();
    form.set("image", new File([new Uint8Array([1])], "m.jpg", { type: "image/jpeg" }));
    const res = await nutritionImage.POST(
      new Request("http://t/api/nutrition/image", { method: "POST", body: form })
    );
    expect(res.status).toBe(500);
  });

  it("500 when GEMINI_API_KEY is absent (image)", async () => {
    signInPremium();
    const prev = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const form = new FormData();
      form.set("image", new File([new Uint8Array([1])], "m.jpg", { type: "image/jpeg" }));
      const res = await nutritionImage.POST(
        new Request("http://t/api/nutrition/image", { method: "POST", body: form })
      );
      expect(res.status).toBe(500);
    } finally {
      process.env.GEMINI_API_KEY = prev;
    }
  });
});

describe("nutrition route missing API key", () => {
  it("500 when GEMINI_API_KEY is absent", async () => {
    signInPremium();
    const prev = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const res = await nutritionText.POST(
        req("http://t/api/nutrition/text", "POST", { description: "x" })
      );
      expect(res.status).toBe(500);
    } finally {
      process.env.GEMINI_API_KEY = prev;
    }
  });
});
