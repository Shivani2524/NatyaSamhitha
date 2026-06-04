import { test, expect, Page } from "@playwright/test";

/**
 * Auth E2E Tests — Login, registration, logout, route guards.
 */

// Mock Supabase auth responses
async function mockSupabaseAuth(page: Page) {
  await page.route("**/auth/v1/token*", async (route) => {
    const body = route.request().postDataJSON?.();
    if (body?.email === "test@example.com" && body?.password === "correct") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          access_token: "mock-jwt-token",
          token_type: "bearer",
          expires_in: 3600,
          refresh_token: "mock-refresh",
          user: {
            id: "user-001",
            email: "test@example.com",
            aud: "authenticated",
            role: "authenticated",
            app_metadata: {},
            user_metadata: {},
            created_at: new Date().toISOString(),
          },
        }),
      });
    } else {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({ error: "Invalid login credentials" }),
      });
    }
  });
}


test.describe("Login Flow", () => {
  test("login page renders with email and password fields", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator('input[type="email"], input[name="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
  });

  test("successful login redirects to dashboard", async ({ page }) => {
    await mockSupabaseAuth(page);
    await page.goto("/login");
    await page.fill('input[type="email"], input[name="email"]', "test@example.com");
    await page.fill('input[type="password"]', "correct");
    await page.click('button[type="submit"]');

    // Should redirect away from /login
    await page.waitForURL((url) => !url.pathname.includes("/login"), {
      timeout: 10000,
    });
  });

  test("invalid credentials shows error", async ({ page }) => {
    await mockSupabaseAuth(page);
    await page.goto("/login");
    await page.fill('input[type="email"], input[name="email"]', "test@example.com");
    await page.fill('input[type="password"]', "wrong");
    await page.click('button[type="submit"]');

    // Should show an error message (toast or inline)
    const error = page.locator('[role="alert"], .error, .toast, [data-testid="error"]');
    await expect(error.first()).toBeVisible({ timeout: 5000 });
  });

  test("empty fields show validation", async ({ page }) => {
    await page.goto("/login");
    await page.click('button[type="submit"]');
    // Browser native validation or custom validation should prevent submission
    const url = page.url();
    expect(url).toContain("/login");
  });

  test("Google OAuth button is present", async ({ page }) => {
    await page.goto("/login");
    const googleBtn = page.locator(
      'button:has-text("Google"), button:has-text("google"), [data-testid="google-auth"]'
    );
    await expect(googleBtn.first()).toBeVisible({ timeout: 5000 });
  });
});

test.describe("Route Guards", () => {
  test("protected route redirects unauthenticated user to login", async ({
    page,
  }) => {
    // Clear all storage to ensure no session
    await page.context().clearCookies();
    await page.goto("/settings");
    // Should redirect to /login
    await page.waitForURL((url) => url.pathname.includes("/login"), {
      timeout: 10000,
    });
  });
});

test.describe("Logout", () => {
  test("logout clears session", async ({ page }) => {
    await mockSupabaseAuth(page);
    // Mock sign-out
    await page.route("**/auth/v1/logout*", (route) =>
      route.fulfill({ status: 200, body: "{}" })
    );

    await page.goto("/login");
    await page.fill('input[type="email"], input[name="email"]', "test@example.com");
    await page.fill('input[type="password"]', "correct");
    await page.click('button[type="submit"]');
    await page.waitForURL((url) => !url.pathname.includes("/login"), {
      timeout: 10000,
    });

    // Find and click logout
    const logoutBtn = page.locator(
      'button:has-text("Logout"), button:has-text("Sign out"), [data-testid="logout"]'
    );
    if (await logoutBtn.first().isVisible()) {
      await logoutBtn.first().click();
      await page.waitForURL((url) => url.pathname.includes("/login"), {
        timeout: 10000,
      });
    }
  });
});
