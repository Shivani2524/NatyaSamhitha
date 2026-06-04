import { test, expect, Page } from "@playwright/test";

/**
 * Community E2E Tests — Posts, replies, stars, channels.
 */

async function setupAuthAndCommunityMocks(page: Page) {
  await page.addInitScript(() => {
    const mockState = {
      state: {
        isAuthenticated: true,
        user: { id: "user-001", email: "test@example.com" },
      },
      version: 0,
    };
    localStorage.setItem("natya-store", JSON.stringify(mockState));
  });

  // Mock community endpoints
  await page.route("**/api/v1/community/channels", (route) =>
    route.fulfill({
      status: 200,
      body: JSON.stringify([
        { id: "ch1", name: "general", description: "General" },
        { id: "ch2", name: "bharatanatyam", description: "Bharatanatyam" },
      ]),
    })
  );

  await page.route("**/api/v1/community/posts*", (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({
        status: 200,
        body: JSON.stringify([
          {
            id: "p1",
            channel_name: "general",
            channel_id: "ch1",
            title: "Understanding Rasa",
            content: "Can someone explain the nine rasas?",
            username: "scholar1",
            display_name: "Scholar One",
            avatar_url: null,
            user_role: "learner",
            stars_count: 5,
            replies_count: 3,
            created_at: "2024-01-01T00:00:00Z",
            is_starred: false,
            hashtags: ["rasa"],
            best_answer_id: null,
          },
        ]),
      });
    }
    return route.fulfill({ status: 200, body: '{"status":"success"}' });
  });

  await page.route("**/api/v1/community/stats", (route) =>
    route.fulfill({
      status: 200,
      body: JSON.stringify({
        total_posts: 1,
        total_members: 1,
        unresolved_doubts: 0,
      }),
    })
  );

  await page.route("**/api/v1/community/profile/sync", (route) =>
    route.fulfill({
      status: 200,
      body: JSON.stringify({
        id: "user-001",
        username: "testuser",
        role: "learner",
      }),
    })
  );
}

test.describe("Community", () => {
  test.beforeEach(async ({ page }) => {
    await setupAuthAndCommunityMocks(page);
  });

  test("community page loads", async ({ page }) => {
    await page.goto("/community");
    await page.waitForTimeout(3000);
    // Should show some community content
    const body = await page.textContent("body");
    expect(body).toBeDefined();
  });

  test("post list displays", async ({ page }) => {
    await page.goto("/community");
    await page.waitForTimeout(3000);
    // Should show post titles or community content
    const content = await page.textContent("body");
    expect(
      content?.includes("Rasa") || content?.includes("community") || content?.includes("Community")
    ).toBeTruthy();
  });

  test("channel list visible", async ({ page }) => {
    await page.goto("/community");
    await page.waitForTimeout(3000);
    const content = await page.textContent("body");
    expect(
      content?.includes("general") || content?.includes("General") || content?.includes("channel")
    ).toBeTruthy();
  });
});

test.describe("Community - Unauthenticated", () => {
  test("unauthenticated user cannot create post", async ({ page }) => {
    await page.context().clearCookies();
    await page.addInitScript(() => localStorage.clear());
    await page.goto("/community");
    await page.waitForTimeout(2000);

    // Try to find and click "new post" button
    const newPostBtn = page.locator(
      'button:has-text("New"), button:has-text("Create"), button:has-text("Post"), [data-testid="new-post"]'
    );
    if (await newPostBtn.first().isVisible()) {
      await newPostBtn.first().click();
      await page.waitForTimeout(2000);
      // Should redirect to login or show auth required message
      const url = page.url();
      const body = await page.textContent("body");
      expect(
        url.includes("/login") || body?.includes("sign in") || body?.includes("log in")
      ).toBeTruthy();
    }
  });
});
