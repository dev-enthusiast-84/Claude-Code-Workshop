/**
 * Gemini API key access for the mobile app.
 *
 * Expo inlines `EXPO_PUBLIC_*` env vars at build time, so reading
 * `process.env.EXPO_PUBLIC_GEMINI_API_KEY` works in the bundled app. The key is
 * supplied via `apps/mobile/.env` (see `.env.example`).
 */

/** Returns the Gemini API key, or an empty string if it is not configured. */
export function getGeminiKey(): string {
  return process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? "";
}

/** True when a non-empty Gemini API key is configured. */
export function hasGeminiKey(): boolean {
  return getGeminiKey().trim().length > 0;
}
