import { test, expect } from "@playwright/test";

/**
 * Keyboard Shortcuts E2E Tests — Global shortcuts from use-global-shortcuts.ts.
 */

test.describe("Keyboard Shortcuts", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const mockState = {
        state: {
          isAuthenticated: true,
          user: { id: "user-001", email: "test@example.com" },
          sidebarOpen: true,
          scriptMode: "devanagari",
          userSettings: {
            theme: "dark",
            fontSize: "medium",
            defaultScript: "devanagari",
            dailyShloka: true,
            inlineTranslation: "hover",
          }
        },
        version: 0,
      };
      localStorage.setItem("natya-samhita-store", JSON.stringify(mockState));
    });

    await page.route("**/api/**", (route) =>
      route.fulfill({ status: 200, body: '{"status":"ok"}' })
    );

    await page.goto("/");
    await page.waitForTimeout(2000);
  });

  test("Ctrl+K focuses search bar", async ({ page }) => {
    await page.keyboard.press("Control+k");
    await page.waitForTimeout(500);
    // Search input should be focused
    const activeTag = await page.evaluate(() =>
      document.activeElement?.tagName.toLowerCase()
    );
    expect(["input", "textarea"]).toContain(activeTag);
  });

  test("Ctrl+D toggles theme", async ({ page }) => {
    // Get current theme
    const themeBefore = await page.evaluate(() => {
      const store = JSON.parse(localStorage.getItem("natya-samhita-store") || "{}");
      return store?.state?.userSettings?.theme;
    });

    await page.keyboard.press("Control+d");
    await page.waitForTimeout(500);

    const themeAfter = await page.evaluate(() => {
      const store = JSON.parse(localStorage.getItem("natya-samhita-store") || "{}");
      return store?.state?.userSettings?.theme;
    });

    // Theme should have changed
    if (themeBefore && themeAfter) {
      expect(themeAfter).not.toBe(themeBefore);
    }
  });

  test("Ctrl+, opens settings", async ({ page }) => {
    await page.keyboard.press("Control+,");
    await page.waitForTimeout(1000);
    // Should navigate to settings or open settings modal
    const url = page.url();
    const body = await page.textContent("body");
    expect(
      url.includes("/settings") ||
        body?.includes("Settings") ||
        body?.includes("Preferences")
    ).toBeTruthy();
  });

  test("? opens shortcuts modal", async ({ page }) => {
    // Click on body first to ensure no input is focused
    await page.click("body");
    await page.waitForTimeout(300);
    await page.keyboard.press("?");
    await page.waitForTimeout(1000);

    // Should show a shortcuts help modal/dialog
    const modal = page.locator(
      '[role="dialog"], .modal, [data-testid="shortcuts-modal"]'
    );
    const body = await page.textContent("body");
    expect(
      (await modal.count()) > 0 ||
        body?.includes("Shortcut") ||
        body?.includes("shortcut") ||
        body?.includes("Keyboard")
    ).toBeTruthy();
  });

  test("Escape closes sidebar", async ({ page }) => {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    // Sidebar should be closed (check store or DOM)
    const sidebarOpen = await page.evaluate(() => {
      const store = JSON.parse(localStorage.getItem("natya-samhita-store") || "{}");
      return store?.state?.sidebarOpen;
    });
    // May be false after escape
    expect(sidebarOpen === false || sidebarOpen === undefined).toBeTruthy();
  });

  test("shortcuts dont fire when typing in input", async ({ page }) => {
    // Focus an input field
    const input = page.locator("input, textarea").first();
    if (await input.isVisible()) {
      await input.focus();
      await page.keyboard.type("test");
      await page.waitForTimeout(300);
      // Should not have triggered any shortcut
      const url = page.url();
      expect(url).not.toContain("/settings");
    }
  });
});
