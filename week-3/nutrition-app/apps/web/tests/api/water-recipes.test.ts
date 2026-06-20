import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { Food } from "@calorie/core";
import { useTempDb } from "../helpers/db";

const temp = useTempDb();
vi.mock("next/headers", () => import("../helpers/cookies"));

let session: typeof import("@/lib/session");
let authDb: typeof import("@/lib/auth-db");
let jarMod: typeof import("../helpers/cookies");
let water: typeof import("@/app/api/water/route");
let recipes: typeof import("@/app/api/recipes/route");
let recipeId: typeof import("@/app/api/recipes/[id]/route");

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

beforeAll(async () => {
  session = await import("@/lib/session");
  authDb = await import("@/lib/auth-db");
  jarMod = await import("../helpers/cookies");
  water = await import("@/app/api/water/route");
  recipes = await import("@/app/api/recipes/route");
  recipeId = await import("@/app/api/recipes/[id]/route");
  userId = authDb.createUser({
    email: "wr@example.com",
    password: "password12",
    provider: "email",
  }).id;
});

afterAll(() => temp.cleanup());
afterEach(() => jarMod.cookieJar.clearAll());

function signIn() {
  session.setSession(userId);
}

describe("/api/water", () => {
  it("401 when unauthenticated", async () => {
    expect(
      (await water.GET(req("http://t/api/water?date=2026-06-01", "GET"))).status
    ).toBe(401);
    expect(
      (await water.POST(req("http://t/api/water", "POST", { date: "x", ml: 1 })))
        .status
    ).toBe(401);
    expect(
      (await water.DELETE(req("http://t/api/water?date=2026-06-01", "DELETE")))
        .status
    ).toBe(401);
  });

  it("400 when the date param is missing", async () => {
    signIn();
    expect((await water.GET(req("http://t/api/water", "GET"))).status).toBe(400);
    expect(
      (await water.POST(req("http://t/api/water", "POST", { ml: 250 }))).status
    ).toBe(400);
    expect(
      (await water.DELETE(req("http://t/api/water", "DELETE"))).status
    ).toBe(400);
  });

  it("400 on invalid JSON body", async () => {
    signIn();
    const bad = new Request("http://t/api/water", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad",
    });
    expect((await water.POST(bad)).status).toBe(400);
  });

  it("adds, reads, and clears water for a day", async () => {
    signIn();
    const post = await water.POST(
      req("http://t/api/water", "POST", { date: "2026-06-02", ml: 250 })
    );
    expect(post.status).toBe(201);
    expect((await post.json()).total).toBe(250);

    const get = await water.GET(
      req("http://t/api/water?date=2026-06-02", "GET")
    );
    expect((await get.json()).total).toBe(250);

    const del = await water.DELETE(
      req("http://t/api/water?date=2026-06-02", "DELETE")
    );
    expect((await del.json()).total).toBe(0);
  });
});

describe("/api/recipes", () => {
  it("401 when unauthenticated", async () => {
    expect(recipes.GET().status).toBe(401);
    expect(
      (await recipes.POST(req("http://t/api/recipes", "POST", {}))).status
    ).toBe(401);
  });

  it("400 on invalid JSON body", async () => {
    signIn();
    const bad = new Request("http://t/api/recipes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad",
    });
    expect((await recipes.POST(bad)).status).toBe(400);
  });

  it("400 when the recipe fails validation", async () => {
    signIn();
    const res = await recipes.POST(
      req("http://t/api/recipes", "POST", { name: "", items: [] })
    );
    expect(res.status).toBe(400);
  });

  it("creates, lists, and deletes a recipe", async () => {
    signIn();
    const created = await recipes.POST(
      req("http://t/api/recipes", "POST", {
        name: "Bowl",
        items: [{ food, servings: 1 }],
      })
    );
    expect(created.status).toBe(201);
    const recipe = await created.json();
    expect(recipe.name).toBe("Bowl");

    const list = await recipes.GET();
    expect((await list.json()).length).toBe(1);

    const del = await recipeId.DELETE(
      new Request(`http://t/api/recipes/${recipe.id}`, { method: "DELETE" }),
      { params: { id: recipe.id } }
    );
    expect((await del.json()).ok).toBe(true);
    const after = await recipes.GET();
    expect((await after.json()).length).toBe(0);
  });

  it("recipe DELETE 401 when unauthenticated", async () => {
    const res = await recipeId.DELETE(
      new Request("http://t/api/recipes/x", { method: "DELETE" }),
      { params: { id: "x" } }
    );
    expect(res.status).toBe(401);
  });
});
