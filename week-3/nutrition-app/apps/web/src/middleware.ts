import { NextResponse, type NextRequest } from "next/server";

/**
 * Per-request strict Content-Security-Policy with a fresh nonce.
 *
 * The nonce is generated per request, injected into the CSP header, and
 * forwarded to the app via the `x-nonce` request header so server components
 * (e.g. the inline <ThemeScript> in layout.tsx) can stamp it onto their inline
 * <script>. With `strict-dynamic`, any script the nonce'd loader pulls in is
 * trusted, so we don't need to enumerate Next.js's chunk URLs.
 *
 * `style-src 'unsafe-inline'` is intentional: Tailwind/Next inject inline
 * styles and there's no nonce hook for them. Static headers (X-Frame-Options,
 * etc.) stay in next.config.mjs; only the CSP lives here so it can carry the
 * per-request nonce.
 */
export function middleware(request: NextRequest) {
  // base64 nonce from 16 random bytes (Edge runtime: use Web Crypto).
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const nonce = btoa(String.fromCharCode(...bytes));

  const csp = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob: https://images.unsplash.com`,
    `connect-src 'self' https://generativelanguage.googleapis.com https://world.openfoodfacts.org`,
    `font-src 'self' data:`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `frame-ancestors 'none'`,
    `form-action 'self' https://appleid.apple.com https://accounts.google.com`,
  ].join("; ");

  // Forward the nonce to the app so server components can read it.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  // Apply to all routes except Next.js internals and static assets, which don't
  // need a per-request nonce and would only add overhead.
  matcher: [
    {
      source:
        "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico)$).*)",
    },
  ],
};
