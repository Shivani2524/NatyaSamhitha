import { test, expect } from '@playwright/test';

// Supabase endpoint matcher
const SUPABASE_AUTH_URL = '**/auth/v1/**';

test.describe('Authentication - Login & Registration', () => {

  test.beforeEach(async ({ page }) => {
    // Intercept Supabase Auth calls to prevent actual API calls and return mock data
    await page.route(SUPABASE_AUTH_URL, async (route) => {
      const url = route.request().url();
      const method = route.request().method();

      if (url.includes('/token') && method === 'POST') {
        const body = JSON.parse(route.request().postData() || '{}');
        if (body.email === 'registered@example.com' && body.password === 'ValidPassword123!') {
          // Success Response for valid credentials
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              access_token: 'mock-access-token',
              token_type: 'bearer',
              expires_in: 3600,
              refresh_token: 'mock-refresh-token',
              user: {
                id: 'user-123',
                email: 'registered@example.com',
                user_metadata: { username: 'registered_user', full_name: 'Registered User', role: 'learner' }
              }
            })
          });
        } else if (body.email === 'lockout@example.com') {
          // Lockout response
          return route.fulfill({
            status: 423,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'locked_out', message: 'Account is temporarily locked due to multiple failed attempts' })
          });
        } else {
          // Failure Response for invalid credentials
          return route.fulfill({
            status: 400,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'invalid_grant', message: 'Invalid login credentials' })
          });
        }
      }

      if (url.includes('/signup') && method === 'POST') {
        const body = JSON.parse(route.request().postData() || '{}');
        if (body.email === 'existing@example.com') {
          return route.fulfill({
            status: 400,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'email_taken', message: 'Email already in use' })
          });
        } else {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              user: {
                id: 'new-user-123',
                email: body.email,
                user_metadata: body.options?.data || {}
              }
            })
          });
        }
      }

      // Default fallback for other Supabase auth calls (e.g. user session check)
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ user: null })
      });
    });

    // Mock username check endpoint of local API
    await page.route('**/api/v1/community/username/check*', async (route) => {
      const url = new URL(route.request().url());
      const username = url.searchParams.get('username');
      if (username === 'taken_username') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ available: false })
        });
      } else {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ available: true })
        });
      }
    });

    await page.goto('/login');
  });

  /* ────────────────────────────────────────────────────────────────────────
   * LOGIN MODULE (TC_001 - TC_014)
   * ──────────────────────────────────────────────────────────────────────── */

  test('TC_001 - Login with valid email and password', async ({ page }) => {
    await page.locator('#signin-email').fill('registered@example.com');
    await page.locator('#signin-password').fill('ValidPassword123!');
    await page.click('button[type="submit"]:has-text("ENTER")');
    
    // Verify successful login redirection or success text
    await expect(page.locator('role=alert')).toHaveText('Success');
  });

  test('TC_002 - Login with invalid email format (no domain)', async ({ page }) => {
    // Standard HTML5 validation triggers or UI checks
    const emailInput = page.locator('#signin-email');
    await emailInput.fill('user@');
    await page.locator('#signin-password').fill('AnyPassword123');
    await page.click('button[type="submit"]:has-text("ENTER")');
    
    // Check standard HTML5 email validation validation state or UI alert
    const isValid = await emailInput.evaluate((el: HTMLInputElement) => el.checkValidity());
    expect(isValid).toBe(false);
  });

  test('TC_003 - Login with malformed email', async ({ page }) => {
    const emailInput = page.locator('#signin-email');
    await emailInput.fill('userexample');
    await page.locator('#signin-password').fill('AnyPassword123');
    await page.click('button[type="submit"]:has-text("ENTER")');
    
    const isValid = await emailInput.evaluate((el: HTMLInputElement) => el.checkValidity());
    expect(isValid).toBe(false);
  });

  test('TC_004 - Login with incorrect password', async ({ page }) => {
    await page.locator('#signin-email').fill('registered@example.com');
    await page.locator('#signin-password').fill('WrongPassword123');
    await page.click('button[type="submit"]:has-text("ENTER")');
    
    await expect(page.locator('role=alert')).toHaveText('Invalid login credentials');
  });

  test('TC_005 - Login with unregistered email', async ({ page }) => {
    await page.locator('#signin-email').fill('unregistered@example.com');
    await page.locator('#signin-password').fill('AnyPassword123');
    await page.click('button[type="submit"]:has-text("ENTER")');
    
    await expect(page.locator('role=alert')).toHaveText('Invalid login credentials');
  });

  test('TC_006 - Login with blank email field', async ({ page }) => {
    await page.locator('#signin-email').fill('');
    await page.locator('#signin-password').fill('AnyPassword123');
    await page.click('button[type="submit"]:has-text("ENTER")');
    
    await expect(page.locator('role=alert')).toHaveText('Email is required');
  });

  test('TC_007 - Login with blank password field', async ({ page }) => {
    await page.locator('#signin-email').fill('registered@example.com');
    await page.locator('#signin-password').fill('');
    await page.click('button[type="submit"]:has-text("ENTER")');
    
    await expect(page.locator('role=alert')).toHaveText('Password is required');
  });

  test('TC_008 - Login with both fields blank', async ({ page }) => {
    await page.locator('#signin-email').fill('');
    await page.locator('#signin-password').fill('');
    await page.click('button[type="submit"]:has-text("ENTER")');
    
    await expect(page.locator('role=alert')).toHaveText('Email is required');
  });

  test('TC_009 - Verify password masking', async ({ page }) => {
    const passwordInput = page.locator('#signin-password');
    await expect(passwordInput).toHaveAttribute('type', 'password');
  });

  test('TC_010 - Verify Show/Hide password toggle', async ({ page }) => {
    const passwordInput = page.locator('#signin-password');
    const toggleButton = page.locator('.relative button:has(svg)');
    
    await passwordInput.fill('MySecretPassword');
    
    // Toggle on (show password)
    await toggleButton.click();
    await expect(passwordInput).toHaveAttribute('type', 'text');
    
    // Toggle off (hide password)
    await toggleButton.click();
    await expect(passwordInput).toHaveAttribute('type', 'password');
  });

  test('TC_011 - Account lockout after failed login attempts', async ({ page }) => {
    await page.locator('#signin-email').fill('lockout@example.com');
    await page.locator('#signin-password').fill('WrongPassword123');
    await page.click('button[type="submit"]:has-text("ENTER")');
    
    await expect(page.locator('role=alert')).toContainText('locked');
  });

  test('TC_012 - Login using Enter key', async ({ page }) => {
    await page.locator('#signin-email').fill('registered@example.com');
    await page.locator('#signin-password').fill('ValidPassword123!');
    await page.locator('#signin-password').press('Enter');
    
    await expect(page.locator('role=alert')).toHaveText('Success');
  });

  /* ────────────────────────────────────────────────────────────────────────
   * REGISTRATION MODULE (TC_015 - TC_024)
   * ──────────────────────────────────────────────────────────────────────── */

  test.describe('Registration Form Tests', () => {
    test.beforeEach(async ({ page }) => {
      // Toggle register tab
      await page.click('button:has-text("Register")');
    });

    test('TC_015 - Register with valid data', async ({ page }) => {
      await page.locator('#reg-name').fill('NewUser');
      await page.locator('#reg-email').fill('new@example.com');
      await page.locator('#reg-password').fill('StrongPassword123!');
      await page.locator('#reg-confirm').fill('StrongPassword123!');
      await page.locator('#reg-terms').check();
      
      await page.click('button[type="submit"]:has-text("BEGIN THE JOURNEY")');
      await expect(page.locator('role=alert')).toHaveText('Account created successfully!');
    });

    test('TC_016 - Register with existing email', async ({ page }) => {
      await page.locator('#reg-name').fill('NewUser');
      await page.locator('#reg-email').fill('existing@example.com');
      await page.locator('#reg-password').fill('StrongPassword123!');
      await page.locator('#reg-confirm').fill('StrongPassword123!');
      await page.locator('#reg-terms').check();
      
      await page.click('button[type="submit"]:has-text("BEGIN THE JOURNEY")');
      await expect(page.locator('role=alert')).toHaveText('Email already in use');
    });

    test('TC_018 - Register with weak password', async ({ page }) => {
      await page.locator('#reg-name').fill('NewUser');
      await page.locator('#reg-email').fill('new@example.com');
      await page.locator('#reg-password').fill('weak'); // Less than 8 chars
      await page.locator('#reg-confirm').fill('weak');
      await page.locator('#reg-terms').check();
      
      await page.click('button[type="submit"]:has-text("BEGIN THE JOURNEY")');
      await expect(page.locator('role=alert')).toContainText('at least 8 characters');
    });

    test('TC_019 - Register with mismatching passwords', async ({ page }) => {
      await page.locator('#reg-name').fill('NewUser');
      await page.locator('#reg-email').fill('new@example.com');
      await page.locator('#reg-password').fill('StrongPassword123!');
      await page.locator('#reg-confirm').fill('MismatchPassword123!');
      await page.locator('#reg-terms').check();
      
      await page.click('button[type="submit"]:has-text("BEGIN THE JOURNEY")');
      await expect(page.locator('role=alert')).toContainText('Passwords do not match');
    });

    test('TC_020 - Mandatory field validation (empty name)', async ({ page }) => {
      await page.locator('#reg-name').fill('');
      await page.locator('#reg-email').fill('new@example.com');
      await page.locator('#reg-password').fill('StrongPassword123!');
      await page.locator('#reg-confirm').fill('StrongPassword123!');
      await page.locator('#reg-terms').check();
      
      await page.click('button[type="submit"]:has-text("BEGIN THE JOURNEY")');
      await expect(page.locator('role=alert')).toContainText('Username is required');
    });

    test('TC_021 - Special character validation in name field', async ({ page }) => {
      await page.locator('#reg-name').fill('InvalidName#@');
      await page.locator('#reg-email').fill('new@example.com');
      await page.locator('#reg-password').fill('StrongPassword123!');
      await page.locator('#reg-confirm').fill('StrongPassword123!');
      await page.locator('#reg-terms').check();
      
      await page.click('button[type="submit"]:has-text("BEGIN THE JOURNEY")');
      await expect(page.locator('role=alert')).toContainText('Invalid Fullname');
    });
  });
});
