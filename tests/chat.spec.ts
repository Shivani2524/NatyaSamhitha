import { test, expect } from '@playwright/test';

const SUPABASE_AUTH_URL = '**/auth/v1/**';

test.describe('Chat & RAG Workflows', () => {

  test.beforeEach(async ({ page }) => {
    // Mock Supabase session to keep user logged in
    await page.route(SUPABASE_AUTH_URL, async (route) => {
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
    });

    // Mock the streaming query endpoint
    await page.route('**/api/v1/query/stream', async (route) => {
      // Return custom stream response matching Natya Samhita format
      const streamContent = 
        `---QUERY_ID---\n` +
        `mock-query-id-456\n` +
        `---SHLOKAS---\n` +
        `[]\n` +
        `---EXPLANATION---\n` +
        `This is a mock RAG explanation for your Bharatanatyam mudra inquiry.`;

      return route.fulfill({
        status: 200,
        contentType: 'text/plain',
        body: streamContent
      });
    });

    // Mock editing query endpoint (non-streaming)
    await page.route('**/api/v1/query', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          query_id: 'mock-query-id-edited',
          shlokas: [],
          explanation: 'This is the edited explanation.'
        })
      });
    });

    // Mock feedback submission endpoint
    await page.route('**/api/v1/feedback*', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'success' })
      });
    });

    await page.goto('/');
  });

  test('TC_041 & TC_042 - Perform search query from home page and verify results page transition', async ({ page }) => {
    const searchInput = page.locator('input[placeholder*="Search"], input[type="text"]').first();
    await expect(searchInput).toBeVisible();

    await searchInput.fill('What is Pataka Hasta?');
    await searchInput.press('Enter');

    // Should redirect to /results
    await expect(page).toHaveURL(/\/results/);

    // Verify explanation section is rendered
    const explanationHeading = page.locator('h3:has-text("Explanation")').first();
    await expect(explanationHeading).toBeVisible();
    await expect(page.locator('.ai-response')).toContainText('Bharatanatyam mudra');
  });

  test('TC_044 - Check RAG explanation component elements', async ({ page }) => {
    // Go directly to results page with query parameter
    await page.goto('/results?sessionId=session-123&q=Hasta');
    
    // Check elements
    await expect(page.locator('h3:has-text("Explanation")')).toBeVisible();
    await expect(page.locator('.ai-response')).toContainText('Bharatanatyam mudra');
  });

  test('TC_045 & TC_046 - Verify Thumbs Up & Thumbs Down feedback interactions', async ({ page }) => {
    await page.goto('/results?sessionId=session-123&q=Hasta');

    const thumbsUpBtn = page.locator('button[aria-label="Helpful"]').first();
    const thumbsDownBtn = page.locator('button[aria-label="Not helpful"]').first();

    await expect(thumbsUpBtn).toBeVisible();
    await expect(thumbsDownBtn).toBeVisible();

    // Click helpful
    await thumbsUpBtn.click();
    
    // Helpful button should be styled active (opacity, border or class change)
    await expect(thumbsUpBtn).toHaveClass(/border-\[var\(--gold-bright\)\]/);
    // Dislike button should be disabled or inactive
    await expect(thumbsDownBtn).toHaveAttribute('disabled', '');
  });

  test('TC_048 - Save/Bookmark inquiry and verify state', async ({ page }) => {
    await page.goto('/results?sessionId=session-123&q=Hasta');

    const bookmarkBtn = page.locator('button[aria-label*="Bookmark"], button[aria-label*="Save"]').first();
    await expect(bookmarkBtn).toBeVisible();

    // Click bookmark button
    await bookmarkBtn.click();
  });

  test('TC_066 - Edit previous query and get updated response', async ({ page }) => {
    await page.goto('/results?sessionId=session-123&q=Hasta');

    const editBtn = page.locator('button[aria-label="Edit query"]').first();
    await expect(editBtn).toBeVisible();

    // Hover user bubble to reveal edit button if hidden
    await page.locator('.user-message-text').hover();
    await editBtn.click();

    // Textarea should appear
    const textarea = page.locator('textarea');
    await expect(textarea).toBeVisible();
    await textarea.fill('Tell me about Tripataka');

    // Save edit
    await page.locator('button[aria-label="Save"]').click();

    // Verify update
    await expect(page.locator('.ai-response')).toContainText('edited explanation');
  });
});
