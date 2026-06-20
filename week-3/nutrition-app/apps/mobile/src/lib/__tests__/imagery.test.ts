/**
 * imagery: centralized Unsplash URLs for meal thumbnails + hero images.
 */
import { MEAL_PHOTOS, HEALTH_HERO, AUTH_HERO } from "../imagery";

describe("imagery", () => {
  it("exposes a square thumbnail for every meal category", () => {
    for (const cat of ["breakfast", "lunch", "dinner", "snack"] as const) {
      expect(MEAL_PHOTOS[cat]).toMatch(/^https:\/\/images\.unsplash\.com\//);
      expect(MEAL_PHOTOS[cat]).toContain("w=160");
    }
  });

  it("exposes wide hero images", () => {
    expect(HEALTH_HERO).toContain("w=800");
    expect(AUTH_HERO).toContain("w=800");
  });
});
