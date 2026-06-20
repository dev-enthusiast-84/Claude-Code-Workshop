import { test, expect } from "@playwright/test";

/**
 * Guest flow:
 *  - Continue as guest from the auth screen
 *  - Quick-add a food and confirm the calorie ring updates
 *  - The AI ("Describe") tab is locked behind a premium account
 *
 * Selectors are role/text based so they survive styling changes.
 */
test("guest can quick-add a food and sees AI lookup locked", async ({ page }) => {
  await page.goto("/");

  // Auth screen: start a guest session.
  await page.getByRole("button", { name: "Continue as guest" }).click();

  // App shell appears (the Log / Meal Prep section tabs).
  await expect(page.getByRole("tab", { name: "Log" })).toBeVisible();

  // The calorie ring starts at the full goal remaining (e.g. 2000 kcal left).
  const ring = page.getByRole("img", { name: /kcal consumed/ });
  await expect(ring).toBeVisible();
  const before = await ring.getAttribute("aria-label");

  // Quick-add the first food in the list (the seeded "Chicken Breast").
  const card = page
    .locator("div", { has: page.getByRole("heading", { name: "Chicken Breast" }) })
    .first();
  await card.getByRole("button", { name: "Add" }).click();

  // The ring's accessible label reflects the newly consumed calories.
  await expect
    .poll(async () => ring.getAttribute("aria-label"))
    .not.toBe(before);

  // Switch the add panel to the "Describe" (AI) tab — it should be locked.
  await page.getByRole("tab", { name: "Describe" }).click();
  await expect(page.getByText(/AI food lookup is premium/i)).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Create a free account/i })
  ).toBeVisible();
});
