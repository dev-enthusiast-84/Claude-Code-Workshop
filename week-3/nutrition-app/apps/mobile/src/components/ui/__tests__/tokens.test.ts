/**
 * tokens.ts is the single source of truth for raw color values used outside
 * NativeWind classNames (chart bars, rings, spinners). These assertions lock in
 * the semantic key surface + the unified green-forward "nutrition" palette so it
 * can't silently drift from the web app (or back to the old sky-blue theme).
 */
import { colors, macroColors, statusColor } from "../tokens";

describe("tokens", () => {
  it("exposes the expected semantic color keys", () => {
    expect(Object.keys(colors).sort()).toEqual(
      [
        "brand",
        "brandDark",
        "brandOn",
        "canvas",
        "content",
        "contentMuted",
        "contentSecondary",
        "danger",
        "line",
        "lineStrong",
        "success",
        "surface",
        "surfaceSubtle",
        "warning",
      ].sort()
    );
  });

  it("uses the green-forward brand (no leftover sky blue)", () => {
    expect(colors.brand).toBe("#15663C");
    expect(colors.brandDark).toBe("#0E4A2B");
    // Red is reserved strictly for danger / over-goal.
    expect(colors.danger).toBe("#B3261E");
  });

  it("maps goal-status tokens to the palette", () => {
    expect(statusColor.success).toBe(colors.success);
    expect(statusColor.warning).toBe(colors.warning);
    expect(statusColor.danger).toBe(colors.danger);
  });

  it("uses the web macro accents (protein=brand, carbs=amber, fat=danger)", () => {
    expect(macroColors).toEqual({
      protein: "#15663C",
      carbs: "#8A5A00",
      fat: "#B3261E",
    });
  });
});
