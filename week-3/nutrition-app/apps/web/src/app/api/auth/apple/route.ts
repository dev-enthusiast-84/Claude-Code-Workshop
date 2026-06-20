import { NextResponse } from "next/server";
import { createSignedState, stateCookieName } from "@/lib/oauthState";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Step 1 of Sign in with Apple: redirect to Apple's authorize endpoint.
 * Requires APPLE_CLIENT_ID and APPLE_CLIENT_SECRET (a signed client-secret
 * JWT generated from your Apple key — see the callback for where it's used).
 * Apple posts the result back (response_mode=form_post).
 */
export async function GET(request: Request) {
  const origin = new URL(request.url).origin;

  const clientId = process.env.APPLE_CLIENT_ID;
  if (!clientId || !process.env.APPLE_CLIENT_SECRET) {
    return NextResponse.redirect(`${origin}/?authError=apple_not_configured`);
  }

  const redirectUri = `${origin}/api/auth/apple/callback`;
  // Apple's web flow can't do PKCE the same way, so at minimum sign + bind the
  // state: HMAC-signed (AUTH_SECRET) and stashed in an httpOnly cookie that the
  // callback must match.
  const { signed: signedState } = createSignedState();

  const authUrl = new URL("https://appleid.apple.com/auth/authorize");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("response_mode", "form_post");
  authUrl.searchParams.set("scope", "name email");
  authUrl.searchParams.set("state", signedState);

  const res = NextResponse.redirect(authUrl.toString());
  res.cookies.set(stateCookieName("apple"), signedState, {
    httpOnly: true,
    sameSite: "none", // Apple posts cross-site, so the state cookie must be SameSite=None.
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
  });
  return res;
}
