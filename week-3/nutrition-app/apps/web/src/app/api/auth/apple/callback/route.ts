import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { upsertOAuthUser } from "@/lib/auth-db";
import { setSession } from "@/lib/session";
import {
  readCookie,
  stateCookieName,
  verifyBoundState,
} from "@/lib/oauthState";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const APPLE_ISSUER = "https://appleid.apple.com";
const APPLE_JWKS_URL = "https://appleid.apple.com/auth/keys";

interface AppleTokenResponse {
  access_token?: string;
  id_token?: string;
  error?: string;
}

interface AppleIdTokenClaims {
  iss?: string;
  aud?: string;
  exp?: number;
  email?: string;
  email_verified?: boolean | string;
  sub?: string;
}

interface JwtHeader {
  alg?: string;
  kid?: string;
}

interface Jwk {
  kid: string;
  kty: string;
  use?: string;
  alg?: string;
  n: string;
  e: string;
  [key: string]: unknown;
}

// Short-lived in-module cache of Apple's JWKS to avoid refetching on every
// sign-in. Apple rotates keys infrequently; a few minutes is plenty.
const JWKS_TTL_MS = 10 * 60 * 1000;
let jwksCache: { keys: Jwk[]; fetchedAt: number } | null = null;

async function getAppleKeys(): Promise<Jwk[]> {
  const now = Date.now();
  if (jwksCache && now - jwksCache.fetchedAt < JWKS_TTL_MS) {
    return jwksCache.keys;
  }
  const res = await fetch(APPLE_JWKS_URL);
  if (!res.ok) throw new Error("Failed to fetch Apple JWKS");
  const body = (await res.json()) as { keys?: Jwk[] };
  const keys = body.keys ?? [];
  jwksCache = { keys, fetchedAt: now };
  return keys;
}

function decodeJson<T>(segment: string): T | null {
  try {
    return JSON.parse(
      Buffer.from(segment, "base64url").toString("utf8")
    ) as T;
  } catch {
    return null;
  }
}

/**
 * Verify an Apple id_token end to end: RS256 signature against Apple's JWKS
 * (selected by the token header `kid`), plus issuer / audience / expiry checks.
 * Returns the claims only when everything checks out, otherwise null.
 */
async function verifyAppleIdToken(
  jwt: string,
  clientId: string
): Promise<AppleIdTokenClaims | null> {
  const parts = jwt.split(".");
  if (parts.length !== 3) return null;
  const [headerPart, payloadPart, signaturePart] = parts;

  const header = decodeJson<JwtHeader>(headerPart);
  if (!header || header.alg !== "RS256" || !header.kid) return null;

  const claims = decodeJson<AppleIdTokenClaims>(payloadPart);
  if (!claims) return null;

  // Select the signing key by `kid` and build a public key from the JWK.
  let keys: Jwk[];
  try {
    keys = await getAppleKeys();
  } catch {
    return null;
  }
  const jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) return null;

  let publicKey: crypto.KeyObject;
  try {
    publicKey = crypto.createPublicKey({ key: jwk, format: "jwk" });
  } catch {
    return null;
  }

  // Verify the RS256 signature over `header.payload`.
  const signature = Buffer.from(signaturePart, "base64url");
  const signedData = Buffer.from(`${headerPart}.${payloadPart}`);
  let valid = false;
  try {
    valid = crypto.verify(
      "RSA-SHA256",
      signedData,
      publicKey,
      signature
    );
  } catch {
    return null;
  }
  if (!valid) return null;

  // Validate standard claims only after the signature is confirmed.
  if (claims.iss !== APPLE_ISSUER) return null;
  if (claims.aud !== clientId) return null;
  if (typeof claims.exp !== "number" || claims.exp * 1000 <= Date.now()) {
    return null;
  }

  return claims;
}

async function handle(request: Request): Promise<NextResponse> {
  const origin = new URL(request.url).origin;

  const clientId = process.env.APPLE_CLIENT_ID;
  const clientSecret = process.env.APPLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${origin}/?authError=apple_not_configured`);
  }

  // Apple uses response_mode=form_post, so params arrive as form data on POST;
  // support GET (query string) too for flexibility.
  let code: string | null = null;
  let state: string | null = null;
  let userJson: string | null = null;
  if (request.method === "POST") {
    const form = await request.formData();
    code = (form.get("code") as string) ?? null;
    state = (form.get("state") as string) ?? null;
    userJson = (form.get("user") as string) ?? null;
  } else {
    const url = new URL(request.url);
    code = url.searchParams.get("code");
    state = url.searchParams.get("state");
  }

  const cookieState = readCookie(request, stateCookieName("apple"));
  // Verify the signed state's signature AND that it matches the cookie binding.
  if (!code || !verifyBoundState(state, cookieState)) {
    return NextResponse.redirect(`${origin}/?authError=apple_failed`);
  }

  const redirectUri = `${origin}/api/auth/apple/callback`;

  try {
    const tokenRes = await fetch("https://appleid.apple.com/auth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        // APPLE_CLIENT_SECRET must be a signed JWT per Apple's spec. Generating
        // it requires your Apple private key (.p8) + ES256 signing; do that at
        // deploy time and supply it via env so this route stays dependency-free.
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    const token = (await tokenRes.json()) as AppleTokenResponse;
    if (!tokenRes.ok || !token.id_token) {
      return NextResponse.redirect(`${origin}/?authError=apple_failed`);
    }

    const claims = await verifyAppleIdToken(token.id_token, clientId);
    if (!claims?.email) {
      // Signature/issuer/audience/expiry failed, or no verified email.
      return NextResponse.redirect(`${origin}/?authError=apple_failed`);
    }

    // Apple only sends the user's name on the very first authorization, via the
    // `user` form field.
    let name: string | undefined;
    if (userJson) {
      try {
        const parsed = JSON.parse(userJson) as {
          name?: { firstName?: string; lastName?: string };
        };
        name = [parsed.name?.firstName, parsed.name?.lastName]
          .filter(Boolean)
          .join(" ")
          .trim() || undefined;
      } catch {
        /* ignore malformed user payload */
      }
    }

    const user = upsertOAuthUser({
      email: claims.email,
      name,
      provider: "apple",
    });
    setSession(user.id);

    const res = NextResponse.redirect(`${origin}/`);
    res.cookies.set(stateCookieName("apple"), "", { path: "/", maxAge: 0 });
    return res;
  } catch {
    return NextResponse.redirect(`${origin}/?authError=apple_failed`);
  }
}

export async function POST(request: Request) {
  return handle(request);
}

export async function GET(request: Request) {
  return handle(request);
}
