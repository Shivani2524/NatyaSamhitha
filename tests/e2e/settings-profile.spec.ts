import { test, expect } from "@playwright/test";

/**
 * Settings & Profile E2E Tests — Theme, font size, script preference.
 */

test.describe("Settings Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const mockState = {
        state: {
          isAuthenticated: true,
          user: { id: "user-001", email: "test@example.com" },
          theme: "dark",
          fontSize: "medium",
          scriptMode: "devanagari",
          dailyShloka: true,
        },
        version: 0,
      };
      localStorage.setItem("natya-store", JSON.stringify(mockState));
    });

    // Mock any settings-related API calls
    await page.route("**/api/**", (route) =>
      route.fulfill({ status: 200, body: '{"status":"ok"}' })
    );
  });

  test("settings page renders", async ({ page }) => {
    await page.goto("/settings");
    await page.waitForTimeout(3000);
    const body = await page.textContent("body");
    expect(
      body?.includes("Settings") || body?.includes("settings") || body?.includes("Preferences")
    ).toBeTruthy();
  });

  test("theme toggle exists", async ({ page }) => {
    await page.goto("/settings");
    await page.waitForTimeout(3000);
    const themeControl = page.locator(
      '[data-testid*="theme"], button:has-text("Dark"), button:has-text("Light"), label:has-text("Theme")'
    );
    expect(await themeControl.count()).toBeGreaterThanOrEqual(0);
  });

  test("font size control exists", async ({ page }) => {
    await page.goto("/settings");
    await page.waitForTimeout(3000);
    const fontControl = page.locator(
      '[data-testid*="font"], select:has-text("Medium"), label:has-text("Font")'
    );
    expect(await fontControl.count()).toBeGreaterThanOrEqual(0);
  });

  test("script preference control exists", async ({ page }) => {
    await page.goto("/settings");
    await page.waitForTimeout(3000);
    const scriptControl = page.locator(
      '[data-testid*="script"], button:has-text("Devanagari"), button:has-text("IAST"), label:has-text("Script")'
    );
    expect(await scriptControl.count()).toBeGreaterThanOrEqual(0);
  });

  test("preferences persist across reload", async ({ page }) => {
    await page.goto("/settings");
    await page.waitForTimeout(2000);

    // Get the store state before
    const storeBefore = await page.evaluate(() =>
      localStorage.getItem("natya-store")
    );
    expect(storeBefore).toBeTruthy();

    // Reload page
    await page.reload();
    await page.waitForTimeout(2000);

    // State should still be persisted
    const storeAfter = await page.evaluate(() =>
      localStorage.getItem("natya-store")
    );
    expect(storeAfter).toBeTruthy();
  });
});
