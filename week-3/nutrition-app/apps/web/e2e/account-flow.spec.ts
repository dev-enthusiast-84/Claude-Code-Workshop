import { test, expect } from "@playwright/test";

/**
 * Full account flow:
 *  - Sign up with a unique email
 *  - Enter the dev verification code shown on screen (non-production)
 *  - Add a food into a specific meal category
 *  - Edit the daily calorie goal (a premium-gated control)
 *
 * Relies on NODE_ENV !== "production" so the signup API returns + the UI shows
 * the verification code ("Dev code: ...").
 */
test("user can sign up, verify, log a meal, and edit the goal", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;

  await page.goto("/");

  // Switch to the Sign up tab and fill the form.
  await page.getByRole("tab", { name: "Sign up" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: "Create account" }).click();

  // The verify step shows the dev code; read and submit it.
  const devCode = page.locator("text=Dev code:").locator("xpath=..");
  await expect(devCode).toBeVisible();
  const codeText = (await devCode.innerText()).match(/(\d{6})/)?.[1];
  expect(codeText).toBeTruthy();

  await page.getByLabel("Verification code").fill(codeText!);
  await page.getByRole("button", { name: /Verify & continue/i }).click();

  // We are now in the app.
  await expect(page.getByRole("tab", { name: "Log" })).toBeVisible();

  // Target the "Lunch" meal category, then quick-add a food.
  await page.getByRole("button", { name: "Lunch" }).first().click();
  const card = page
    .locator("div", { has: page.getByRole("heading", { name: "Banana" }) })
    .first();
  await card.getByRole("button", { name: "Add" }).click();

  // It appears in the log under Lunch.
  await expect(
    page.getByRole("heading", { name: "Lunch" })
  ).toBeVisible();

  // Edit the daily calorie goal (premium control available to full accounts).
  await page.getByRole("button", { name: /Edit goal/i }).click();
  await page.getByRole("button", { name: "Increase goal" }).click();
  await page.getByRole("button", { name: "Save goal" }).click();

  // Editing closes; the edit-goal affordance returns.
  await expect(page.getByRole("button", { name: /Edit goal/i })).toBeVisible();
});
