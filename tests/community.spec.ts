import { test, expect } from '@playwright/test';

const SUPABASE_AUTH_URL = '**/auth/v1/**';

test.describe('Community Features', () => {

  test.beforeEach(async ({ page }) => {
    // Mock user login session
    await page.route(SUPABASE_AUTH_URL, async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: {
            id: 'user-123',
            email: 'guru@example.com',
            app_metadata: { role: 'guru' },
            user_metadata: { username: 'test_guru', full_name: 'Test Guru' }
          }
        })
      });
    });

    // Mock profile sync
    await page.route('**/api/v1/community/profile/sync', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          profile: {
            id: 'prof-123',
            username: 'test_guru',
            display_name: 'Test Guru',
            avatar_url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=test_guru',
            user_role: 'guru'
          }
        })
      });
    });

    // Mock channels list
    await page.route('**/api/v1/community/channels', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { id: 'chan-mudras', name: 'Mudras & Hastas', description: 'Discussion about mudras' },
          { id: 'chan-rhythm', name: 'Tala & Rhythm', description: 'Discussion about rhythm' }
        ])
      });
    });

    // Mock posts list
    await page.route('**/api/v1/community/posts*', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'post-1',
            channel_id: 'chan-mudras',
            channel_name: 'Mudras & Hastas',
            title: 'How to practice Alapadma mudra?',
            content: 'I find it hard to stretch my fingers perfectly. Any tips?',
            hashtags: ['mudras', 'beginner'],
            stars_count: 3,
            replies_count: 1,
            best_answer_id: null,
            created_at: new Date().toISOString(),
            username: 'learner_jane',
            display_name: 'Jane Doe',
            avatar_url: '',
            user_role: 'learner',
            is_starred: false
          }
        ])
      });
    });

    // Mock post detail
    await page.route('**/api/v1/community/posts/post-1', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'post-1',
          channel_id: 'chan-mudras',
          channel_name: 'Mudras & Hastas',
          title: 'How to practice Alapadma mudra?',
          content: 'I find it hard to stretch my fingers perfectly. Any tips?',
          hashtags: ['mudras', 'beginner'],
          stars_count: 3,
          replies_count: 1,
          best_answer_id: null,
          created_at: new Date().toISOString(),
          user_id: 'jane-123',
          username: 'learner_jane',
          display_name: 'Jane Doe',
          avatar_url: '',
          user_role: 'learner',
          is_starred: false,
          replies: [
            {
              id: 'reply-1',
              post_id: 'post-1',
              parent_reply_id: null,
              content: 'Try stretching your fingers daily and massaging the palm.',
              stars_count: 2,
              is_best: false,
              created_at: new Date().toISOString(),
              user_id: 'guru-456',
              username: 'guru_ram',
              display_name: 'Ram Guru',
              avatar_url: '',
              user_role: 'guru',
              is_starred: false,
              replies: []
            }
          ]
        })
      });
    });

    // Mock post replies creation
    await page.route('**/api/v1/community/posts/post-1/replies', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'success' })
      });
    });

    // Mock live chat messages list
    await page.route('**/api/v1/community/chat/*', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'chat-1',
            room_id: 'general',
            message: 'Hello everyone!',
            created_at: new Date().toISOString(),
            username: 'learner_jane',
            display_name: 'Jane Doe',
            avatar_url: '',
            user_role: 'learner'
          }
        ])
      });
    });

    await page.goto('/community');
  });

  /* ────────────────────────────────────────────────────────────────────────
   * DISCUSSIONS & CHANNELS (TC_051 - TC_053)
   * ──────────────────────────────────────────────────────────────────────── */

  test('TC_051 & TC_052 - Community page loads lists and channels successfully', async ({ page }) => {
    // Check header
    await expect(page.locator('h1')).toContainText('Community');
    
    // Check channel list
    await expect(page.locator('text=All Discussions')).toBeVisible();
    await expect(page.locator('text=Mudras & Hastas')).toBeVisible();

    // Check post list
    await expect(page.locator('text=How to practice Alapadma mudra?')).toBeVisible();
  });

  test('TC_053 - Filter discussions by channel category click', async ({ page }) => {
    // Click category channel button
    await page.click('button:has-text("Mudras & Hastas")');
    await expect(page.locator('text=How to practice Alapadma mudra?')).toBeVisible();
  });

  /* ────────────────────────────────────────────────────────────────────────
   * DOUBT SUBMISSION MODAL (TC_055, TC_056)
   * ──────────────────────────────────────────────────────────────────────── */

  test('TC_055 - Open post creation modal, fill, and submit new discussion', async ({ page }) => {
    // Setup mock post submit response
    await page.route('**/api/v1/community/posts', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'success' })
      });
    });

    await page.click('button:has-text("Ask a Doubt")');

    // Modal elements
    await expect(page.locator('h3:has-text("Create Community Doubt")')).toBeVisible();

    await page.locator('input[placeholder*="improve balance"]').fill('Doubt about Rhythm');
    await page.locator('select').selectOption({ label: 'Mudras & Hastas' });
    await page.locator('textarea[placeholder*="detailed query"]').fill('My detail explanation of my doubt.');
    await page.locator('input[placeholder*="balance, kathak"]').fill('rhythm, beginner');

    await page.click('button[type="submit"]:has-text("Post to Community")');
    
    // Modal should close
    await expect(page.locator('h3:has-text("Create Community Doubt")')).not.toBeVisible();
  });

  /* ────────────────────────────────────────────────────────────────────────
   * POST DETAIL & COMMENTS (TC_054, TC_058)
   * ──────────────────────────────────────────────────────────────────────── */

  test('TC_054 & TC_058 - View post detail page and submit comment reply', async ({ page }) => {
    // Click on the post card to navigate to details
    await page.click('text=How to practice Alapadma mudra?');

    // Verify detail view URL
    await expect(page).toHaveURL(/\/community\/post\/post-1/);

    // Verify post title is visible
    await expect(page.locator('h1')).toContainText('How to practice Alapadma mudra?');

    // Submit reply
    const replyInput = page.locator('textarea[placeholder*="Join the discussion"]');
    await expect(replyInput).toBeVisible();

    await replyInput.fill('This is my Guru answer for you.');
    await page.click('button[type="submit"]:has-text("Submit Reply")');
  });

  /* ────────────────────────────────────────────────────────────────────────
   * LIVE CHAT (TC_057)
   * ──────────────────────────────────────────────────────────────────────── */

  test('TC_057 - Post live chat message and verify chat list rendering', async ({ page }) => {
    // Setup chat sending mock
    await page.route('**/api/v1/community/chat/general', async (route) => {
      if (route.request().method() === 'POST') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            message: {
              id: 'chat-new',
              room_id: 'general',
              message: 'My general chat message',
              created_at: new Date().toISOString(),
              username: 'test_guru',
              display_name: 'Test Guru',
              avatar_url: '',
              user_role: 'guru'
            }
          })
        });
      }
    });

    const chatInput = page.locator('input[placeholder*="thoughts..."]').first();
    await expect(chatInput).toBeVisible();

    await chatInput.fill('My general chat message');
    await page.click('button[aria-label="Send chat message"]');

    // Message should render in the chat feed
    await expect(page.locator('text=My general chat message')).toBeVisible();
  });

});
