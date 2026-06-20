import crypto from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { useTempDb } from "../helpers/db";
import { cookieJar } from "../helpers/cookies";
import {
  createSignedState,
  stateCookieName,
  verifierCookieName,
} from "@/lib/oauthState";

/**
 * Build the cookie header a real browser would send back on an OAuth callback:
 * the per-provider signed-state cookie (CSRF binding) plus, for Google, the
 * PKCE verifier cookie. Returns the signed state so the caller can echo it back
 * as the `state` query/form param (which must match the cookie byte-for-byte).
 */
function boundStateCookies(
  provider: "google" | "apple"
): { state: string; cookie: string } {
  const { signed } = createSignedState();
  const parts = [`${stateCookieName(provider)}=${signed}`];
  if (provider === "google") {
    parts.push(`${verifierCookieName(provider)}=test-verifier`);
  }
  return { state: signed, cookie: parts.join("; ") };
}

const temp = useTempDb();
vi.mock("next/headers", () => import("../helpers/cookies"));

let googleStart: typeof import("@/app/api/auth/google/route");
let googleCb: typeof import("@/app/api/auth/google/callback/route");
let appleStart: typeof import("@/app/api/auth/apple/route");
let appleCb: typeof import("@/app/api/auth/apple/callback/route");

const ORIGIN = "http://localhost:3000";

function locationOf(res: Response): string {
  return res.headers.get("location") ?? "";
}

const APPLE_KID = "test-key";

// One shared keypair for all signed-token tests. The route caches Apple's JWKS
// in-module across calls, so reusing a single key keeps the cached public JWK
// consistent with whatever token we sign.
const appleKeyPair = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const appleJwk = {
  ...appleKeyPair.publicKey.export({ format: "jwk" }),
  kid: APPLE_KID,
  alg: "RS256",
  use: "sig",
};

/**
 * Build a genuinely RS256-signed Apple id_token, so the route's full
 * signature/issuer/audience/expiry verification passes.
 */
function makeSignedAppleToken(claims: Record<string, unknown>) {
  const header = { alg: "RS256", kid: APPLE_KID, typ: "JWT" };
  const enc = (obj: unknown) =>
    Buffer.from(JSON.stringify(obj)).toString("base64url");
  const signingInput = `${enc(header)}.${enc(claims)}`;
  const signature = crypto
    .sign("RSA-SHA256", Buffer.from(signingInput), appleKeyPair.privateKey)
    .toString("base64url");
  return `${signingInput}.${signature}`;
}

/** A valid claim set targeting the test's configured APPLE_CLIENT_ID ("cid"). */
function validAppleClaims(extra: Record<string, unknown> = {}) {
  return {
    iss: "https://appleid.apple.com",
    aud: "cid",
    exp: Math.floor(Date.now() / 1000) + 3600,
    email: "a@apple.com",
    ...extra,
  };
}

/**
 * Stub global fetch so the token endpoint yields `{ id_token }` and the JWKS
 * endpoint yields `{ keys: [jwk] }`, distinguished by request URL.
 */
function stubAppleFetch(idToken: string) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.includes("appleid.apple.com/auth/keys")) {
        return {
          ok: true,
          json: async () => ({ keys: [appleJwk] }),
        } as Response;
      }
      return { ok: true, json: async () => ({ id_token: idToken }) } as Response;
    })
  );
}

beforeAll(async () => {
  googleStart = await import("@/app/api/auth/google/route");
  googleCb = await import("@/app/api/auth/google/callback/route");
  appleStart = await import("@/app/api/auth/apple/route");
  appleCb = await import("@/app/api/auth/apple/callback/route");
});

beforeEach(() => {
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_SECRET;
  delete process.env.APPLE_CLIENT_ID;
  delete process.env.APPLE_CLIENT_SECRET;
});

afterAll(() => temp.cleanup());
afterEach(() => {
  vi.unstubAllGlobals();
  cookieJar.clearAll();
});

describe("Google OAuth start", () => {
  it("redirects to the error page when not configured", async () => {
    const res = await googleStart.GET(new Request(`${ORIGIN}/api/auth/google`));
    expect(locationOf(res)).toContain("authError=google_not_configured");
  });

  it("redirects to Google consent with a state cookie when configured", async () => {
    process.env.GOOGLE_CLIENT_ID = "cid";
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    const res = await googleStart.GET(new Request(`${ORIGIN}/api/auth/google`));
    expect(locationOf(res)).toContain("accounts.google.com");
    expect(res.headers.get("set-cookie")).toContain("oauth_state_google=");
  });
});

describe("Google OAuth callback", () => {
  it("redirects to error when state does not match cookie", async () => {
    process.env.GOOGLE_CLIENT_ID = "cid";
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    const res = await googleCb.GET(
      new Request(`${ORIGIN}/api/auth/google/callback?code=c&state=a`, {
        headers: { cookie: "oauth_state=b" },
      })
    );
    expect(locationOf(res)).toContain("authError=google_failed");
  });

  it("exchanges the code, creates the user, and redirects home on success", async () => {
    process.env.GOOGLE_CLIENT_ID = "cid";
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("oauth2.googleapis.com/token")) {
          return { ok: true, json: async () => ({ access_token: "tok" }) } as Response;
        }
        return {
          ok: true,
          json: async () => ({ email: "g@example.com", name: "Gee" }),
        } as Response;
      })
    );
    const { state, cookie } = boundStateCookies("google");
    const res = await googleCb.GET(
      new Request(
        `${ORIGIN}/api/auth/google/callback?code=c&state=${encodeURIComponent(state)}`,
        { headers: { cookie } }
      )
    );
    expect(locationOf(res)).toBe(`${ORIGIN}/`);
  });

  it("redirects to error when the token exchange fails", async () => {
    process.env.GOOGLE_CLIENT_ID = "cid";
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, json: async () => ({ error: "bad" }) }) as Response)
    );
    const res = await googleCb.GET(
      new Request(`${ORIGIN}/api/auth/google/callback?code=c&state=s`, {
        headers: { cookie: "oauth_state=s" },
      })
    );
    expect(locationOf(res)).toContain("authError=google_failed");
  });
});

describe("Apple OAuth", () => {
  it("start redirects to error when not configured", async () => {
    const res = await appleStart.GET(new Request(`${ORIGIN}/api/auth/apple`));
    expect(locationOf(res)).toContain("authError=apple_not_configured");
  });

  it("start redirects to Apple authorize when configured", async () => {
    process.env.APPLE_CLIENT_ID = "cid";
    process.env.APPLE_CLIENT_SECRET = "secret";
    const res = await appleStart.GET(new Request(`${ORIGIN}/api/auth/apple`));
    expect(locationOf(res)).toContain("appleid.apple.com");
  });

  it("callback succeeds with a properly signed id_token (POST form_post)", async () => {
    process.env.APPLE_CLIENT_ID = "cid";
    process.env.APPLE_CLIENT_SECRET = "secret";
    const idToken = makeSignedAppleToken(validAppleClaims());
    stubAppleFetch(idToken);
    const { state, cookie } = boundStateCookies("apple");
    const form = new FormData();
    form.set("code", "c");
    form.set("state", state);
    form.set("user", JSON.stringify({ name: { firstName: "App", lastName: "Le" } }));
    const res = await appleCb.POST(
      new Request(`${ORIGIN}/api/auth/apple/callback`, {
        method: "POST",
        body: form,
        headers: { cookie },
      })
    );
    expect(locationOf(res)).toBe(`${ORIGIN}/`);
    expect(cookieJar.get("calorie_session")).toBeTruthy();
  });

  it("callback rejects a forged (unsigned) id_token with apple_failed", async () => {
    process.env.APPLE_CLIENT_ID = "cid";
    process.env.APPLE_CLIENT_SECRET = "secret";
    // Unsigned JWT (`h.<payload>.s`) — must fail RS256 verification.
    const payload = Buffer.from(
      JSON.stringify(validAppleClaims())
    ).toString("base64url");
    stubAppleFetch(`h.${payload}.s`);
    const res = await appleCb.GET(
      new Request(`${ORIGIN}/api/auth/apple/callback?code=c&state=s`, {
        headers: { cookie: "oauth_state=s" },
      })
    );
    expect(locationOf(res)).toContain("authError=apple_failed");
  });

  it("callback redirects to error on CSRF mismatch", async () => {
    process.env.APPLE_CLIENT_ID = "cid";
    process.env.APPLE_CLIENT_SECRET = "secret";
    const res = await appleCb.GET(
      new Request(`${ORIGIN}/api/auth/apple/callback?code=c&state=a`, {
        headers: { cookie: "oauth_state=b" },
      })
    );
    expect(locationOf(res)).toContain("authError=apple_failed");
  });

  it("callback redirects to error when Apple is not configured", async () => {
    const res = await appleCb.GET(
      new Request(`${ORIGIN}/api/auth/apple/callback?code=c&state=s`, {
        headers: { cookie: "oauth_state=s" },
      })
    );
    expect(locationOf(res)).toContain("authError=apple_not_configured");
  });

  it("callback fails when the token response has no id_token", async () => {
    process.env.APPLE_CLIENT_ID = "cid";
    process.env.APPLE_CLIENT_SECRET = "secret";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => ({}) }) as Response)
    );
    const res = await appleCb.GET(
      new Request(`${ORIGIN}/api/auth/apple/callback?code=c&state=s`, {
        headers: { cookie: "oauth_state=s" },
      })
    );
    expect(locationOf(res)).toContain("authError=apple_failed");
  });

  it("callback fails when the id_token carries no email", async () => {
    process.env.APPLE_CLIENT_ID = "cid";
    process.env.APPLE_CLIENT_SECRET = "secret";
    // Validly signed token, but its claims omit `email`.
    const idToken = makeSignedAppleToken(
      validAppleClaims({ email: undefined, sub: "x" })
    );
    stubAppleFetch(idToken);
    const res = await appleCb.GET(
      new Request(`${ORIGIN}/api/auth/apple/callback?code=c&state=s`, {
        headers: { cookie: "oauth_state=s" },
      })
    );
    expect(locationOf(res)).toContain("authError=apple_failed");
  });

  it("callback ignores a malformed user payload but still succeeds", async () => {
    process.env.APPLE_CLIENT_ID = "cid";
    process.env.APPLE_CLIENT_SECRET = "secret";
    const idToken = makeSignedAppleToken(
      validAppleClaims({ email: "noname@apple.com" })
    );
    stubAppleFetch(idToken);
    const { state, cookie } = boundStateCookies("apple");
    const form = new FormData();
    form.set("code", "c");
    form.set("state", state);
    form.set("user", "{not json");
    const res = await appleCb.POST(
      new Request(`${ORIGIN}/api/auth/apple/callback`, {
        method: "POST",
        body: form,
        headers: { cookie },
      })
    );
    expect(locationOf(res)).toBe(`${ORIGIN}/`);
  });

  it("callback redirects to error when the token fetch throws", async () => {
    process.env.APPLE_CLIENT_ID = "cid";
    process.env.APPLE_CLIENT_SECRET = "secret";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network down");
      })
    );
    const res = await appleCb.GET(
      new Request(`${ORIGIN}/api/auth/apple/callback?code=c&state=s`, {
        headers: { cookie: "oauth_state=s" },
      })
    );
    expect(locationOf(res)).toContain("authError=apple_failed");
  });
});

describe("Google OAuth callback extra branches", () => {
  it("redirects to error when Google is not configured", async () => {
    const res = await googleCb.GET(
      new Request(`${ORIGIN}/api/auth/google/callback?code=c&state=s`, {
        headers: { cookie: "oauth_state=s" },
      })
    );
    expect(locationOf(res)).toContain("authError=google_not_configured");
  });

  it("redirects to error when the userinfo fetch throws", async () => {
    process.env.GOOGLE_CLIENT_ID = "cid";
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("oauth2.googleapis.com/token")) {
          return {
            ok: true,
            json: async () => ({ access_token: "tok" }),
          } as Response;
        }
        throw new Error("userinfo failed");
      })
    );
    const res = await googleCb.GET(
      new Request(`${ORIGIN}/api/auth/google/callback?code=c&state=s`, {
        headers: { cookie: "oauth_state=s" },
      })
    );
    expect(locationOf(res)).toContain("authError=google_failed");
  });
});
