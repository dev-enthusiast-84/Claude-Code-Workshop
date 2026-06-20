import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { useTempDb } from "../helpers/db";
import { __resetRateLimits } from "@/lib/rateLimit";

const temp = useTempDb();
vi.stubEnv("NODE_ENV", "development"); // so signup returns devCode

vi.mock("next/headers", () => import("../helpers/cookies"));

let signup: typeof import("@/app/api/auth/signup/route");
let verify: typeof import("@/app/api/auth/verify/route");
let login: typeof import("@/app/api/auth/login/route");
let me: typeof import("@/app/api/auth/me/route");
let logout: typeof import("@/app/api/auth/logout/route");
let guest: typeof import("@/app/api/auth/guest/route");
let resend: typeof import("@/app/api/auth/resend/route");
let jarMod: typeof import("../helpers/cookies");

function jsonReq(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeAll(async () => {
  signup = await import("@/app/api/auth/signup/route");
  verify = await import("@/app/api/auth/verify/route");
  login = await import("@/app/api/auth/login/route");
  me = await import("@/app/api/auth/me/route");
  logout = await import("@/app/api/auth/logout/route");
  guest = await import("@/app/api/auth/guest/route");
  resend = await import("@/app/api/auth/resend/route");
  jarMod = await import("../helpers/cookies");
});

afterAll(() => temp.cleanup());
beforeEach(() => __resetRateLimits());
afterEach(() => jarMod.cookieJar.clearAll());

describe("signup -> verify -> me -> logout flow", () => {
  it("walks the full happy path", async () => {
    // Signup
    const signupRes = await signup.POST(
      jsonReq("http://t/api/auth/signup", {
        email: "flow@example.com",
        password: "password12",
        name: "Flow",
      })
    );
    expect(signupRes.status).toBe(200);
    const signupData = await signupRes.json();
    expect(signupData.needsVerification).toBe(true);
    expect(signupData.devCode).toMatch(/^\d{6}$/);

    // Verify (sets the session cookie)
    const verifyRes = await verify.POST(
      jsonReq("http://t/api/auth/verify", {
        email: "flow@example.com",
        code: signupData.devCode,
      })
    );
    expect(verifyRes.status).toBe(200);
    const verifyData = await verifyRes.json();
    expect(verifyData.user.emailVerified).toBe(true);
    expect(jarMod.cookieJar.get("calorie_session")).toBeTruthy();

    // me() reflects the session
    const meRes = await me.GET();
    const meData = await meRes.json();
    expect(meData.user.email).toBe("flow@example.com");

    // logout clears the cookie
    await logout.POST();
    const meAfter = await (await me.GET()).json();
    expect(meAfter.user).toBeNull();
  });

  it("rejects an invalid signup with field errors", async () => {
    const res = await signup.POST(
      jsonReq("http://t/api/auth/signup", { email: "bad", password: "short" })
    );
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.errors.email).toBeTruthy();
    expect(data.errors.password).toBeTruthy();
  });

  it("rejects duplicate signup with 409", async () => {
    await signup.POST(
      jsonReq("http://t/api/auth/signup", {
        email: "dup@example.com",
        password: "password12",
      })
    );
    const res = await signup.POST(
      jsonReq("http://t/api/auth/signup", {
        email: "dup@example.com",
        password: "password12",
      })
    );
    expect(res.status).toBe(409);
  });

  it("rejects invalid JSON body", async () => {
    const res = await signup.POST(
      new Request("http://t/api/auth/signup", { method: "POST", body: "{bad" })
    );
    expect(res.status).toBe(400);
  });
});

describe("verify edge cases", () => {
  async function makeUnverified(email: string) {
    const r = await signup.POST(
      jsonReq("http://t/api/auth/signup", { email, password: "password12" })
    );
    return (await r.json()).devCode as string;
  }

  it("400 when email/code missing", async () => {
    const res = await verify.POST(jsonReq("http://t/api/auth/verify", {}));
    expect(res.status).toBe(400);
  });

  it("404 for an unknown account", async () => {
    const res = await verify.POST(
      jsonReq("http://t/api/auth/verify", { email: "ghost@example.com", code: "123456" })
    );
    expect(res.status).toBe(404);
  });

  it("400 for an incorrect code", async () => {
    await makeUnverified("wrongcode@example.com");
    const res = await verify.POST(
      jsonReq("http://t/api/auth/verify", { email: "wrongcode@example.com", code: "000000" })
    );
    expect(res.status).toBe(400);
  });
});

describe("login", () => {
  async function signupAndVerify(email: string) {
    const s = await (
      await signup.POST(
        jsonReq("http://t/api/auth/signup", { email, password: "password12" })
      )
    ).json();
    await verify.POST(
      jsonReq("http://t/api/auth/verify", { email, code: s.devCode })
    );
    jarMod.cookieJar.clearAll();
  }

  it("logs in a verified user and sets a session", async () => {
    await signupAndVerify("login@example.com");
    const res = await login.POST(
      jsonReq("http://t/api/auth/login", {
        email: "login@example.com",
        password: "password12",
      })
    );
    expect(res.status).toBe(200);
    expect((await res.json()).user.email).toBe("login@example.com");
    expect(jarMod.cookieJar.get("calorie_session")).toBeTruthy();
  });

  it("401 on wrong password", async () => {
    await signupAndVerify("login2@example.com");
    const res = await login.POST(
      jsonReq("http://t/api/auth/login", {
        email: "login2@example.com",
        password: "wrongpass99",
      })
    );
    expect(res.status).toBe(401);
  });

  it("403 needsVerification for an unverified account", async () => {
    await signup.POST(
      jsonReq("http://t/api/auth/signup", {
        email: "unverified@example.com",
        password: "password12",
      })
    );
    const res = await login.POST(
      jsonReq("http://t/api/auth/login", {
        email: "unverified@example.com",
        password: "password12",
      })
    );
    expect(res.status).toBe(403);
    expect((await res.json()).needsVerification).toBe(true);
  });

  it("400 when email/password missing", async () => {
    const res = await login.POST(jsonReq("http://t/api/auth/login", {}));
    expect(res.status).toBe(400);
  });
});

describe("guest", () => {
  it("creates a guest account, signs it in (201), and me() shows it", async () => {
    const res = await guest.POST();
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.user.provider).toBe("guest");
    const meData = await (await me.GET()).json();
    expect(meData.user.provider).toBe("guest");
  });
});

describe("resend", () => {
  it("returns ok (and devCode) for an unverified user", async () => {
    await signup.POST(
      jsonReq("http://t/api/auth/signup", {
        email: "resend@example.com",
        password: "password12",
      })
    );
    const res = await resend.POST(
      jsonReq("http://t/api/auth/resend", { email: "resend@example.com" })
    );
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.devCode).toMatch(/^\d{6}$/);
  });

  it("returns ok without leaking for an unknown email", async () => {
    const res = await resend.POST(
      jsonReq("http://t/api/auth/resend", { email: "nobody@example.com" })
    );
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.devCode).toBeUndefined();
  });
});
