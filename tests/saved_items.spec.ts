import { test, expect } from '@playwright/test';

const SUPABASE_AUTH_URL = '**/auth/v1/**';

test.describe('Saved Items & Bookmarks', () => {

  test.beforeEach(async ({ page }) => {
    // Mock user login
    await page.route(SUPABASE_AUTH_URL, async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: {
            id: 'user-123',
            email: 'learner@example.com',
            app_metadata: { role: 'learner' },
            user_metadata: { username: 'test_learner', full_name: 'Test Learner' }
          }
        })
      });
    });

    // Seed localStorage with Zustand store state containing saved items
    await page.addInitScript(() => {
      const mockStore = {
        state: {
          savedItems: [
            {
              id: 'saved-query-1',
              sessionId: 'session-abc',
              topic: 'What is Alapadma mudra?',
              blockType: 'query_response',
              content: 'Alapadma stands for fully bloomed lotus...',
              timestamp: Date.now()
            },
            {
              id: 'saved-post-1',
              sessionId: 'community',
              topic: 'Guru tips on Abhinaya',
              blockType: 'community_post',
              content: 'Always focus on the eyes...',
              timestamp: Date.now()
            }
          ],
          userSettings: {
            fontSize: 'medium',
            theme: 'dark',
            defaultScript: 'devanagari',
            dailyShloka: true,
            inlineTranslation: 'hover'
          }
        },
        version: 0
      };
      window.localStorage.setItem('natya-samhita-store', JSON.stringify(mockStore));
    });

    // Mock community post detail endpoint in case user navigates to it
    await page.route('**/api/v1/community/posts/saved-post-1', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'saved-post-1',
          channel_id: 'chan-1',
          channel_name: 'Abhinaya',
          title: 'Guru tips on Abhinaya',
          content: 'Always focus on the eyes...',
          hashtags: ['abhinaya', 'tips'],
          stars_count: 5,
          replies_count: 0,
          best_answer_id: null,
          created_at: new Date().toISOString(),
          user_id: 'guru-999',
          username: 'guru_expert',
          display_name: 'Guru Expert',
          avatar_url: '',
          user_role: 'guru',
          is_starred: false,
          replies: []
        })
      });
    });

    await page.goto('/');
    
    // Ensure sidebar is open
    const sidebar = page.locator('aside, .sidebar, div:has-text("Saved")').first();
    await expect(sidebar).toBeVisible();
  });

  test('TC_059 & TC_060 - Verify saved items are listed in the sidebar', async ({ page }) => {
    // Wait for the saved section to render
    const savedQueryItem = page.locator('text=What is Alapadma mudra?');
    const savedPostItem = page.locator('text=Guru tips on Abhinaya');

    await expect(savedQueryItem).toBeVisible();
    await expect(savedPostItem).toBeVisible();
  });

  test('TC_061 & TC_062 - Click saved query item and verify redirection/session action', async ({ page }) => {
    // Setup mock query stream endpoint for session-abc load
    await page.route('**/api/v1/query/stream', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'text/plain',
        body: '---QUERY_ID---\nsession-abc\n---SHLOKAS---\n[]\n---EXPLANATION---\nAlapadma explanation'
      });
    });

    // Click on saved query
    await page.click('text=What is Alapadma mudra?');
    
    // Verify redirection to /results
    await expect(page).toHaveURL(/\/results/);
  });

  test('TC_061 - Click saved community post and verify detail redirection', async ({ page }) => {
    // Click on saved community post
    await page.click('text=Guru tips on Abhinaya');
    
    // Verify redirection to community post page
    await expect(page).toHaveURL(/\/community\/post\/saved-post-1/);
  });

  test('TC_063 & TC_064 - Click remove button and verify item is removed', async ({ page }) => {
    const savedItemCard = page.locator('div:has-text("What is Alapadma mudra?")').first();
    await expect(savedItemCard).toBeVisible();

    // Hover to reveal X button
    await savedItemCard.hover();
    
    const removeBtn = savedItemCard.locator('button').first();
    await expect(removeBtn).toBeVisible();

    await removeBtn.click();

    // Should no longer be visible
    await expect(page.locator('text=What is Alapadma mudra?')).not.toBeVisible();
  });
});
