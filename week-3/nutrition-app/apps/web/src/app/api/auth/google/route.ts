import { NextResponse } from "next/server";
import {
  createPkcePair,
  createSignedState,
  stateCookieName,
  verifierCookieName,
} from "@/lib/oauthState";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Step 1 of the Google OAuth2 authorization-code flow: redirect the user to
 * Google's consent screen. Requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.
 *
 * Hardened with PKCE (S256) and a signed, server-bound `state`:
 *   - `code_challenge` is sent now; the matching `code_verifier` is stored in an
 *     httpOnly cookie and replayed on the token exchange.
 *   - `state` is HMAC-signed (AUTH_SECRET) and also stashed in an httpOnly
 *     cookie; the callback verifies both the signature and the cookie binding.
 */
export async function GET(request: Request) {
  const origin = new URL(request.url).origin;

  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.redirect(`${origin}/?authError=google_not_configured`);
  }

  const redirectUri = `${origin}/api/auth/google/callback`;
  const { signed: signedState } = createSignedState();
  const { verifier, challenge } = createPkcePair();

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", signedState);
  authUrl.searchParams.set("code_challenge", challenge);
  authUrl.searchParams.set("code_challenge_method", "S256");
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "select_account");

  const res = NextResponse.redirect(authUrl.toString());
  const secure = process.env.NODE_ENV === "production";
  // CSRF protection: the signed state is bound to this browser via an httpOnly
  // cookie that the callback must match.
  res.cookies.set(stateCookieName("google"), signedState, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure,
    maxAge: 600,
  });
  // PKCE: keep the verifier secret on the device until the token exchange.
  res.cookies.set(verifierCookieName("google"), verifier, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure,
    maxAge: 600,
  });
  return res;
}
