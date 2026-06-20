import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { useTempDb } from "../helpers/db";

const temp = useTempDb();
process.env.GEMINI_API_KEY = "test-key";

vi.mock("next/headers", () => import("../helpers/cookies"));

const lookupImage = vi.fn();
vi.mock("@calorie/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@calorie/core")>();
  return {
    ...actual,
    lookupNutritionByImage: (...a: unknown[]) => lookupImage(...a),
  };
});

let session: typeof import("@/lib/session");
let authDb: typeof import("@/lib/auth-db");
let jarMod: typeof import("../helpers/cookies");
let login: typeof import("@/app/api/auth/login/route");
let resend: typeof import("@/app/api/auth/resend/route");
let verify: typeof import("@/app/api/auth/verify/route");
let logRoute: typeof import("@/app/api/log/route");
let mealPlan: typeof import("@/app/api/meal-plan/route");
let profile: typeof import("@/app/api/profile/route");
let nutritionImage: typeof import("@/app/api/nutrition/image/route");

let premiumUserId: string;

/** A request whose .json() rejects (malformed JSON with a JSON content-type). */
function badJson(url: string): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{not valid json",
  });
}

function patchBadJson(url: string): Request {
  return new Request(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: "{nope",
  });
}

beforeAll(async () => {
  session = await import("@/lib/session");
  authDb = await import("@/lib/auth-db");
  jarMod = await import("../helpers/cookies");
  login = await import("@/app/api/auth/login/route");
  resend = await import("@/app/api/auth/resend/route");
  verify = await import("@/app/api/auth/verify/route");
  logRoute = await import("@/app/api/log/route");
  mealPlan = await import("@/app/api/meal-plan/route");
  profile = await import("@/app/api/profile/route");
  nutritionImage = await import("@/app/api/nutrition/image/route");

  premiumUserId = authDb.createUser({
    email: "branch@example.com",
    password: "password12",
    provider: "email",
  }).id;
});

beforeEach(() => lookupImage.mockReset());
afterAll(() => temp.cleanup());
afterEach(() => jarMod.cookieJar.clearAll());

function signIn() {
  session.setSession(premiumUserId);
}

describe("invalid JSON body → 400", () => {
  it("login", async () => {
    expect((await login.POST(badJson("http://t/api/auth/login"))).status).toBe(
      400
    );
  });

  it("resend", async () => {
    expect(
      (await resend.POST(badJson("http://t/api/auth/resend"))).status
    ).toBe(400);
  });

  it("verify", async () => {
    expect(
      (await verify.POST(badJson("http://t/api/auth/verify"))).status
    ).toBe(400);
  });

  it("log POST", async () => {
    signIn();
    expect((await logRoute.POST(badJson("http://t/api/log"))).status).toBe(400);
  });

  it("meal-plan POST", async () => {
    signIn();
    expect(
      (await mealPlan.POST(badJson("http://t/api/meal-plan"))).status
    ).toBe(400);
  });

  it("profile PATCH", async () => {
    signIn();
    expect(
      (await profile.PATCH(patchBadJson("http://t/api/profile"))).status
    ).toBe(400);
  });
});

describe("verify route branches", () => {
  it("400 when email/code missing", async () => {
    const res = await verify.POST(
      new Request("http://t/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "x@y.z" }),
      })
    );
    expect(res.status).toBe(400);
  });

  it("404 when the account doesn't exist", async () => {
    const res = await verify.POST(
      new Request("http://t/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "ghost@example.com", code: "123456" }),
      })
    );
    expect(res.status).toBe(404);
  });

  it("400 when the code is incorrect", async () => {
    const u = authDb.createUser({
      email: "verifyme@example.com",
      password: "password12",
      provider: "email",
    });
    authDb.setVerificationCode(
      u.id,
      "111111",
      new Date(Date.now() + 3600_000).toISOString()
    );
    const res = await verify.POST(
      new Request("http://t/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: u.email, code: "999999" }),
      })
    );
    expect(res.status).toBe(400);
  });

  it("400 when the code has expired", async () => {
    const u = authDb.createUser({
      email: "expired@example.com",
      password: "password12",
      provider: "email",
    });
    authDb.setVerificationCode(
      u.id,
      "222222",
      new Date(Date.now() - 1000).toISOString()
    );
    const res = await verify.POST(
      new Request("http://t/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: u.email, code: "222222" }),
      })
    );
    expect(res.status).toBe(400);
  });
});

describe("nutrition/image branches", () => {
  it("400 when formData has no image file", async () => {
    signIn();
    const form = new FormData();
    const req = new Request("http://t/api/nutrition/image", {
      method: "POST",
      body: form,
    });
    const res = await nutritionImage.POST(req);
    expect(res.status).toBe(400);
  });

  it("400 when the body isn't multipart form data", async () => {
    signIn();
    const req = new Request("http://t/api/nutrition/image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "x",
    });
    const res = await nutritionImage.POST(req);
    expect(res.status).toBe(400);
  });

  it("500 when GEMINI_API_KEY is missing", async () => {
    signIn();
    const saved = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    const form = new FormData();
    form.append("image", new File(["x"], "a.png", { type: "image/png" }));
    const res = await nutritionImage.POST(
      new Request("http://t/api/nutrition/image", {
        method: "POST",
        body: form,
      })
    );
    expect(res.status).toBe(500);
    process.env.GEMINI_API_KEY = saved;
  });
});
