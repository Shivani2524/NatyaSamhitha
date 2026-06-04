import { test, expect } from '@playwright/test';

const SUPABASE_AUTH_URL = '**/auth/v1/**';

test.describe('Profile & Preferences Workflows', () => {

  test.beforeEach(async ({ page }) => {
    // Mock user login and profile syncing endpoints
    await page.route('**/auth/v1/user', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'user-123',
          email: 'registered@example.com',
          user_metadata: {
            display_name: 'Natya Learner',
            avatar_url: null
          }
        })
      });
    });

    await page.route(SUPABASE_AUTH_URL, async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: {
            id: 'user-123',
            email: 'registered@example.com',
            user_metadata: {
              display_name: 'Natya Learner',
              avatar_url: null
            }
          }
        })
      });
    });

    await page.route('**/api/v1/community/profile/sync', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'success' })
      });
    });

    await page.goto('/settings');
  });

  /* ────────────────────────────────────────────────────────────────────────
   * MY PROFILE (TC_072 - TC_093)
   * ──────────────────────────────────────────────────────────────────────── */

  test('TC_072 & TC_073 - Verify profile page loads registered user details', async ({ page }) => {
    // Check header
    await expect(page.locator('h2:has-text("My Profile")')).toBeVisible();

    // Check email display
    await expect(page.locator('text=registered@example.com')).toBeVisible();

    // Check display name input contains current name
    const nameInput = page.locator('input[value="Natya Learner"]');
    await expect(nameInput).toBeVisible();
  });

  test('TC_074 - Update display name and save successfully', async ({ page }) => {
    // Mock supabase updateUser endpoint
    await page.route('**/auth/v1/user', async (route) => {
      if (route.request().method() === 'PUT') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            user: {
              id: 'user-123',
              email: 'registered@example.com',
              user_metadata: {
                display_name: 'New Natya Learner',
                avatar_url: null
              }
            }
          })
        });
      }
      return route.fallback();
    });

    const nameInput = page.locator('input[value="Natya Learner"]').first();
    await nameInput.fill('New Natya Learner');

    await page.click('button:has-text("Save")');
  });

  /* ────────────────────────────────────────────────────────────────────────
   * PASSWORD CHANGE & SECURITY (TC_114 - TC_121)
   * ──────────────────────────────────────────────────────────────────────── */

  test('TC_114 & TC_115 - Toggle password change section and validate password match errors', async ({ page }) => {
    // Click change password toggle
    await page.click('text=Change Password');

    const currentPwInput = page.locator('input[placeholder="Current password"]');
    const newPwInput = page.locator('input[placeholder="New password"]');
    const confirmPwInput = page.locator('input[placeholder="Confirm new password"]');

    await expect(currentPwInput).toBeVisible();
    await expect(newPwInput).toBeVisible();
    await expect(confirmPwInput).toBeVisible();

    // Try mismatched passwords
    await currentPwInput.fill('current-password-123');
    await newPwInput.fill('new-password-123');
    await confirmPwInput.fill('different-password-abc');

    await page.click('button:has-text("Update Password")');

    // Verify error msg
    await expect(page.locator('text=Passwords do not match')).toBeVisible();
  });

  test('TC_116 - Validate incorrect current password response', async ({ page }) => {
    await page.click('text=Change Password');

    const currentPwInput = page.locator('input[placeholder="Current password"]');
    const newPwInput = page.locator('input[placeholder="New password"]');
    const confirmPwInput = page.locator('input[placeholder="Confirm new password"]');

    // Mock verification login failure
    await page.route('**/auth/v1/token?grant_type=password', async (route) => {
      return route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid login credentials' })
      });
    });

    await currentPwInput.fill('wrong-current-pw');
    await newPwInput.fill('valid-pw-123');
    await confirmPwInput.fill('valid-pw-123');

    await page.click('button:has-text("Update Password")');
    await expect(page.locator('text=current password in Incorrect')).toBeVisible();
  });

  /* ────────────────────────────────────────────────────────────────────────
   * USER PREFERENCES (TC_094 - TC_103)
   * ──────────────────────────────────────────────────────────────────────── */

  test('TC_094 - Navigate to Preferences tab and change settings', async ({ page }) => {
    // Click on Preferences tab in side menu
    await page.click('button:has-text("Preferences")');

    // Verify Preferences header
    await expect(page.locator('h2:has-text("Preferences")')).toBeVisible();

    // Check script mode switch buttons
    const devanagariBtn = page.locator('button:has-text("देवनागरी")');
    const iastBtn = page.locator('button:has-text("IAST")');
    await expect(devanagariBtn).toBeVisible();
    await expect(iastBtn).toBeVisible();

    // Click script button
    await iastBtn.click();
    await expect(iastBtn).toHaveClass(/text-\[var\(--gold-bright\)\]/);

    // Font size selector
    const largeBtn = page.locator('button:has-text("large")');
    await expect(largeBtn).toBeVisible();
    await largeBtn.click();
    await expect(largeBtn).toHaveClass(/text-\[var\(--gold-bright\)\]/);
  });
});
