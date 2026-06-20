import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// The Gemini key lives in the MONOREPO ROOT .env (two levels up from this
// config file). Next.js only auto-loads .env files from the app directory, so
// we manually load the root .env here and expose its keys via process.env
// (without overriding anything already set in the environment).
const __dirname = dirname(fileURLToPath(import.meta.url));
try {
  const envPath = resolve(__dirname, "../../.env");
  const raw = readFileSync(envPath, "utf8");
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    // Strip surrounding quotes if present.
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key) process.env[key] ??= value;
  }
} catch {
  // Root .env is optional; ignore if it doesn't exist.
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // @calorie/core ships as TypeScript source ("main": "src/index.ts"),
  // so Next must transpile it as part of the app build.
  transpilePackages: ["@calorie/core"],
  // Type safety is enforced separately via `yarn typecheck` (tsc --noEmit).
  // eslint-config-next's bundled parser doesn't resolve under yarn-workspace
  // hoisting, so skip ESLint during the build to avoid a noisy non-fatal error.
  eslint: { ignoreDuringBuilds: true },
  images: {
    // Tasteful Unsplash food photography (meal-category thumbnails + auth hero).
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
  experimental: {
    // Next 14.2 key: keep better-sqlite3 (a native module) external so it is
    // not bundled by webpack and is required at runtime from node_modules.
    serverComponentsExternalPackages: ["better-sqlite3"],
  },
  // Baseline security headers applied to every route.
  async headers() {
    const isProd = process.env.NODE_ENV === "production";
    const headers = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "geolocation=(), microphone=(), camera=(), payment=()",
      },
      // NOTE: The Content-Security-Policy is NOT set here — it is generated
      // per-request (with a fresh nonce) in src/middleware.ts so the inline
      // theme script can be allow-listed via 'nonce-<n>' + 'strict-dynamic'.
      // Keeping it out of this static list avoids a conflicting duplicate CSP.
    ];
    if (isProd) {
      // Only send HSTS in production over HTTPS; never in dev (would pin
      // localhost to https). One year, include subdomains.
      headers.push({
        key: "Strict-Transport-Security",
        value: "max-age=31536000; includeSubDomains",
      });
    }
    return [{ source: "/:path*", headers }];
  },
};

export default nextConfig;
