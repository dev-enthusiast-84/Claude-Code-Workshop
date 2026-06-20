import { NextResponse } from "next/server";
import { upsertOAuthUser } from "@/lib/auth-db";
import { setSession } from "@/lib/session";
import {
  readCookie,
  stateCookieName,
  verifierCookieName,
  verifyBoundState,
} from "@/lib/oauthState";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface GoogleTokenResponse {
  access_token?: string;
  id_token?: string;
  error?: string;
}

interface GoogleUserInfo {
  email?: string;
  name?: string;
  verified_email?: boolean;
}

/**
 * Step 2 of the Google flow: exchange the authorization code for tokens, fetch
 * the user's profile, find-or-create the account, and start a session.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${origin}/?authError=google_not_configured`);
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieState = readCookie(request, stateCookieName("google"));
  const verifier = readCookie(request, verifierCookieName("google"));
  // Verify the signed state against the cookie binding AND require the PKCE
  // verifier to be present before talking to Google.
  if (!code || !verifier || !verifyBoundState(state, cookieState)) {
    return NextResponse.redirect(`${origin}/?authError=google_failed`);
  }

  const redirectUri = `${origin}/api/auth/google/callback`;

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        // PKCE: prove possession of the verifier matching the earlier challenge.
        code_verifier: verifier,
      }),
    });
    const token = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenRes.ok || !token.access_token) {
      return NextResponse.redirect(`${origin}/?authError=google_failed`);
    }

    const infoRes = await fetch(
      "https://www.googleapis.com/oauth2/v2/userinfo",
      { headers: { Authorization: `Bearer ${token.access_token}` } }
    );
    const info = (await infoRes.json()) as GoogleUserInfo;
    if (!infoRes.ok || !info.email) {
      return NextResponse.redirect(`${origin}/?authError=google_failed`);
    }

    const user = upsertOAuthUser({
      email: info.email,
      name: info.name,
      provider: "google",
    });
    setSession(user.id);

    const res = NextResponse.redirect(`${origin}/`);
    res.cookies.set(stateCookieName("google"), "", { path: "/", maxAge: 0 });
    res.cookies.set(verifierCookieName("google"), "", { path: "/", maxAge: 0 });
    return res;
  } catch {
    return NextResponse.redirect(`${origin}/?authError=google_failed`);
  }
}
