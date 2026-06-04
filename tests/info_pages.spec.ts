import { test, expect } from '@playwright/test';

test.describe('Information & Help Pages', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/settings');
  });

  /* ────────────────────────────────────────────────────────────────────────
   * ABOUT SECTION (TC_104 - TC_113)
   * ──────────────────────────────────────────────────────────────────────── */

  test('TC_104 & TC_105 - Navigate to About page and verify content details', async ({ page }) => {
    // Click on About tab
    await page.click('button:has-text("About")');

    // Header check
    await expect(page.locator('h2:has-text("About")')).toBeVisible();

    // App name & version
    await expect(page.locator('h3:has-text("Natya Samhita")')).toBeVisible();
    await expect(page.locator('text=Version 1.0.0-beta')).toBeVisible();

    // Verify credits listing
    await expect(page.locator('text=Source texts from traditional Sanskrit manuscripts')).toBeVisible();
    await expect(page.locator('text=RAG pipeline powered by OpenRouter AI')).toBeVisible();

    // External Github link verification
    const gitHubLink = page.locator('a[href*="github.com/Alonzo-Spark/natyaSamhita"]');
    await expect(gitHubLink).toBeVisible();
  });

  /* ────────────────────────────────────────────────────────────────────────
   * FAQ SECTION (TC_136 - TC_142)
   * ──────────────────────────────────────────────────────────────────────── */

  test('TC_136 & TC_137 - Navigate to FAQ and test accordion interactions', async ({ page }) => {
    // Click FAQ tab
    await page.click('button:has-text("FAQ")');

    // Header check
    await expect(page.locator('h2:has-text("FAQ")')).toBeVisible();

    // Check list of questions
    const questionText = 'What is Natya Samhita?';
    const answerText = 'Natya Samhita is an AI-powered research tool';

    const questionButton = page.locator(`button:has-text("${questionText}")`);
    await expect(questionButton).toBeVisible();

    // Answer should not be visible initially
    await expect(page.locator(`text=${answerText}`)).not.toBeVisible();

    // Click to expand
    await questionButton.click();

    // Answer should be visible
    await expect(page.locator(`text=${answerText}`)).toBeVisible();

    // Click to collapse
    await questionButton.click();
    await expect(page.locator(`text=${answerText}`)).not.toBeVisible();
  });

  /* ────────────────────────────────────────────────────────────────────────
   * TERMS SECTION (TC_143 - TC_148)
   * ──────────────────────────────────────────────────────────────────────── */

  test('TC_143 & TC_144 - Navigate to Terms & Conditions section', async ({ page }) => {
    // Click Terms tab
    await page.click('button:has-text("Terms")');

    // Header check
    await expect(page.locator('h2:has-text("Terms")')).toBeVisible();
    await expect(page.locator('text=Terms of Service')).toBeVisible();
  });
});
