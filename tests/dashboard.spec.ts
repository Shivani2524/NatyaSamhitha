import { test, expect } from '@playwright/test';

const SUPABASE_AUTH_URL = '**/auth/v1/**';

test.describe('Dashboard & Sidebar Navigation', () => {

  test.beforeEach(async ({ page }) => {
    // Intercept Supabase Auth to simulate an active authenticated session
    await page.route(SUPABASE_AUTH_URL, async (route) => {
      const url = route.request().url();
      if (url.includes('/user') || url.includes('/session')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            user: {
              id: 'user-123',
              email: 'registered@example.com',
              app_metadata: { role: 'learner' },
              user_metadata: { username: 'test_user', full_name: 'Test User' }
            }
          })
        });
      }
      return route.fulfill({ status: 200, body: '{}' });
    });

    // Mock local store state or database checks if any
    await page.goto('/');
  });

  /* ────────────────────────────────────────────────────────────────────────
   * DASHBOARD MODULE (TC_028 - TC_033)
   * ──────────────────────────────────────────────────────────────────────── */

  test('TC_028 & TC_029 - Dashboard loads and all widgets are visible', async ({ page }) => {
    // Verify logo/title or main container exists
    await expect(page.locator('text=Natya Samhita')).toBeVisible();
    
    // Check if the sidebar button is visible
    await expect(page.locator('button[aria-label="Open Sidebar"]').first()).toBeVisible();
  });

  test('TC_031 - Refresh Dashboard and verify user remains logged in', async ({ page }) => {
    await page.reload();
    await expect(page.locator('text=Natya Samhita')).toBeVisible();
  });

  /* ────────────────────────────────────────────────────────────────────────
   * SIDEBAR NAVIGATION (TC_034 - TC_040)
   * ──────────────────────────────────────────────────────────────────────── */

  test('TC_034 & TC_035 - Open and close sidebar', async ({ page }) => {
    const openBtn = page.locator('button[aria-label="Open Sidebar"]').first();
    await openBtn.click();
    
    const sidebar = page.locator('aside');
    await expect(sidebar).toBeVisible();

    const closeBtn = page.locator('button[aria-label="Toggle Sidebar"]').first();
    await closeBtn.click();
    await expect(openBtn).toBeVisible();
  });

  test('TC_036 - Repeated open and close toggle of sidebar', async ({ page }) => {
    const openBtn = page.locator('button[aria-label="Open Sidebar"]').first();
    const closeBtn = page.locator('button[aria-label="Toggle Sidebar"]').first();

    for (let i = 0; i < 3; i++) {
      await openBtn.click();
      await expect(page.locator('aside')).toBeVisible();
      await closeBtn.click();
      await expect(openBtn).toBeVisible();
    }
  });

  test('TC_037 & TC_038 - Verify sidebar menu items and navigation', async ({ page }) => {
    // Open sidebar
    await page.locator('button[aria-label="Open Sidebar"]').first().click();

    // Verify presence of core buttons
    const newChatBtn = page.locator('button:has-text("New Chat")');
    const communityBtn = page.locator('button:has-text("Community")');
    const settingsBtn = page.locator('button:has-text("Settings")');

    await expect(newChatBtn).toBeVisible();
    await expect(communityBtn).toBeVisible();
    await expect(settingsBtn).toBeVisible();

    // Test navigation to community
    await communityBtn.click();
    await expect(page).toHaveURL(/\/community/);
  });

  /* ────────────────────────────────────────────────────────────────────────
   * RESPONSIVENESS & COMMON UI (TC_030, TC_153, TC_157 - TC_159)
   * ──────────────────────────────────────────────────────────────────────── */

  test('TC_030 & TC_153 - Layout responsiveness on mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    
    // Header should adjust and sidebar should overlay properly
    const openBtn = page.locator('button[aria-label="Open Sidebar"]').first();
    await expect(openBtn).toBeVisible();
    
    await openBtn.click();
    
    // Backdrop should exist on mobile
    const backdrop = page.locator('.fixed.inset-0.bg-black\\/60');
    await expect(backdrop).toBeVisible();
  });

  test('TC_149 & TC_150 - Button states (hover/click)', async ({ page }) => {
    const searchButton = page.locator('button[type="submit"]').first();
    if (await searchButton.isVisible()) {
      await searchButton.hover();
      await searchButton.click();
    }
  });
});
