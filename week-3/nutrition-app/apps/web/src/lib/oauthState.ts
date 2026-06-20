import { createHash, randomBytes } from "node:crypto";
import { signValue, verifySignedValue } from "./session";

/**
 * Helpers for hardening the OAuth2 authorization-code flow:
 *
 *  - **Signed, server-bound state** — the `state` value is a random token signed
 *    with AUTH_SECRET (HMAC, via session.ts). On callback we both verify the
 *    signature AND check it matches a value we stashed in an httpOnly cookie, so
 *    an attacker can neither forge a state nor replay one they didn't originate.
 *  - **PKCE (Google)** — a high-entropy `code_verifier` is generated, its SHA-256
 *    `code_challenge` is sent on the authorize redirect, and the verifier is
 *    stored in an httpOnly cookie and replayed on the token exchange.
 *
 * The cookies are httpOnly + secure (in prod) + sameSite=lax (Google) /
 * sameSite=none (Apple, which posts cross-site).
 */

/** Cookie name holding the signed state token, namespaced per provider. */
export function stateCookieName(provider: string): string {
  return `oauth_state_${provider}`;
}

/** Cookie name holding the PKCE code_verifier (Google only). */
export function verifierCookieName(provider: string): string {
  return `oauth_verifier_${provider}`;
}

function base64url(buf: Buffer): string {
  return buf.toString("base64url");
}

/** Generate a random raw state token and its signed form (`token.signature`). */
export function createSignedState(): { raw: string; signed: string } {
  const raw = randomBytes(16).toString("hex");
  return { raw, signed: signValue(raw) };
}

/**
 * Verify a signed state from the callback against the value bound in the cookie.
 * Both must be present, the signature must validate, and the cookie's signed
 * value must equal the one returned by the provider.
 */
export function verifyBoundState(
  stateFromProvider: string | null | undefined,
  signedFromCookie: string | null | undefined
): boolean {
  if (!stateFromProvider || !signedFromCookie) return false;
  // The provider echoes back the signed state we sent; it must match the cookie
  // byte-for-byte and carry a valid signature.
  if (stateFromProvider !== signedFromCookie) return false;
  return verifySignedValue(stateFromProvider) !== null;
}

/**
 * PKCE pair: a 43–128 char `code_verifier` (we use 32 random bytes → 43 chars
 * base64url) and its `code_challenge` = base64url(sha256(verifier)).
 */
export function createPkcePair(): {
  verifier: string;
  challenge: string;
} {
  const verifier = base64url(randomBytes(32));
  const challenge = base64url(createHash("sha256").update(verifier).digest());
  return { verifier, challenge };
}

/** Read a cookie value from a raw request by name. */
export function readCookie(
  request: Request,
  name: string
): string | undefined {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return request.headers
    .get("cookie")
    ?.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]+)`))?.[1];
}
