import type { PublicUser } from "./types";

/**
 * Feature tiers. Guests get a minimal experience (quick-add + the daily log).
 * Premium features require a full (non-guest) account.
 */
export type Feature =
  | "ai-text"
  | "ai-photo"
  | "meal-planner"
  | "history"
  | "custom-foods"
  | "calorie-goal";

/** Features locked behind a full account (not available to guests). */
export const PREMIUM_FEATURES: readonly Feature[] = [
  "ai-text",
  "ai-photo",
  "meal-planner",
  "history",
  "custom-foods",
  "calorie-goal",
];

export function isGuest(user: Pick<PublicUser, "provider"> | null | undefined): boolean {
  return user?.provider === "guest";
}

/** A signed-in, non-guest account has premium access. */
export function isPremium(user: Pick<PublicUser, "provider"> | null | undefined): boolean {
  return !!user && !isGuest(user);
}

/** Whether the given user may use a feature. */
export function canUse(
  user: Pick<PublicUser, "provider"> | null | undefined,
  feature: Feature
): boolean {
  if (!PREMIUM_FEATURES.includes(feature)) return true; // free feature
  return isPremium(user);
}

/** Short upsell copy shown when a guest hits a premium feature. */
export const UPGRADE_PROMPT =
  "Create a free account to unlock AI food lookup, meal planning, history, and more.";
