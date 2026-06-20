import { describe, it, expect } from "vitest";
import {
  isGuest,
  isPremium,
  canUse,
  PREMIUM_FEATURES,
  UPGRADE_PROMPT,
} from "../entitlements";

const guest = { provider: "guest" as const };
const member = { provider: "email" as const };

describe("isGuest", () => {
  it("true for guest", () => {
    expect(isGuest(guest)).toBe(true);
  });
  it("false for member", () => {
    expect(isGuest(member)).toBe(false);
  });
  it("false for null/undefined", () => {
    expect(isGuest(null)).toBe(false);
    expect(isGuest(undefined)).toBe(false);
  });
});

describe("isPremium", () => {
  it("true for non-guest member", () => {
    expect(isPremium(member)).toBe(true);
  });
  it("false for guest", () => {
    expect(isPremium(guest)).toBe(false);
  });
  it("false for null", () => {
    expect(isPremium(null)).toBe(false);
    expect(isPremium(undefined)).toBe(false);
  });
});

describe("canUse", () => {
  it("allows free features for anyone (including null)", () => {
    expect(canUse(null, "quick-add" as never)).toBe(true);
    expect(canUse(guest, "quick-add" as never)).toBe(true);
  });
  it("blocks premium features for guests and null", () => {
    expect(canUse(guest, "ai-text")).toBe(false);
    expect(canUse(null, "history")).toBe(false);
  });
  it("allows premium features for members", () => {
    expect(canUse(member, "ai-photo")).toBe(true);
  });
});

describe("constants", () => {
  it("PREMIUM_FEATURES contents", () => {
    expect(PREMIUM_FEATURES).toEqual([
      "ai-text",
      "ai-photo",
      "meal-planner",
      "history",
      "custom-foods",
      "calorie-goal",
    ]);
  });
  it("UPGRADE_PROMPT is non-empty", () => {
    expect(UPGRADE_PROMPT).toContain("Create a free account");
  });
});
