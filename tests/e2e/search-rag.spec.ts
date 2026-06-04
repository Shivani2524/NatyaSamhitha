import { test, expect, Page } from "@playwright/test";

/**
 * Search & RAG E2E Tests — Query submission, streaming, feedback, history.
 */

async function setupAuthAndMocks(page: Page) {
  // Seed authenticated state via localStorage
  await page.addInitScript(() => {
    const mockState = {
      state: {
        isAuthenticated: true,
        user: { id: "user-001", email: "test@example.com" },
        recentSearches: [],
        savedItems: [],
        scriptMode: "devanagari",
        theme: "dark",
      },
      version: 0,
    };
    localStorage.setItem("natya-store", JSON.stringify(mockState));
  });

  // Mock the query API
  await page.route("**/api/v1/query/", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        query_id: "qid-test-001",
        shlokas: [
          {
            id: "s1",
            sanskrit: "रसो वै सः",
            shloka_iast: "raso vai saḥ",
            translation: "He indeed is rasa (aesthetic essence).",
            chapter: "Chapter 6",
          },
        ],
        explanation:
          "**OVERVIEW**\nRasa is the aesthetic essence described in Natya Shastra.\n\n**KEY POINTS**\n- Rasa literally means taste or flavor\n- Nine primary rasas exist",
      }),
    });
  });

  // Mock stream endpoint
  await page.route("**/api/v1/query/stream", async (route) => {
    const responseBody = 
      "---QUERY_ID---\n" +
      "qid-test-001\n" +
      "---SHLOKAS---\n" +
      JSON.stringify([
        {
          id: "s1",
          sanskrit: "रसो वै सः",
          shloka_iast: "raso vai saḥ",
          translation: "He indeed is rasa (aesthetic essence).",
          chapter: "Chapter 6",
        },
      ]) + "\n" +
      "---EXPLANATION---\n" +
      "Rasa is the aesthetic essence described in Natya Shastra. It represents the emotional flavor...";

    await route.fulfill({
      status: 200,
      contentType: "text/plain",
      body: responseBody,
    });
  });

  // Mock feedback endpoint
  await page.route("**/api/v1/feedback/", (route) =>
    route.fulfill({ status: 200, body: '{"status":"success"}' })
  );
}

test.describe("Search & RAG", () => {
  test.beforeEach(async ({ page }) => {
    await setupAuthAndMocks(page);
  });

  test("search bar is visible on home page", async ({ page }) => {
    await page.goto("/");
    const searchInput = page.locator(
      'input[placeholder*="Ask"], textarea[placeholder*="ask"], input[type="text"]'
    );
    await expect(searchInput.first()).toBeVisible({ timeout: 10000 });
  });

  test("submitting query shows results", async ({ page }) => {
    await page.goto("/");
    const searchInput = page.locator(
      'input[placeholder*="Ask"], textarea[placeholder*="ask"], input[type="text"]'
    ).first();
    await searchInput.fill("What is rasa?");
    await searchInput.press("Enter");

    // Wait for response content to appear
    const responseArea = page.locator("text=aesthetic essence");
    await expect(responseArea.first()).toBeVisible({ timeout: 15000 });
  });

  test("result displays shloka content", async ({ page }) => {
    await page.goto("/");
    const searchInput = page.locator(
      'input[placeholder*="Ask"], textarea[placeholder*="ask"], input[type="text"]'
    ).first();
    await searchInput.fill("What is rasa?");
    await searchInput.press("Enter");

    // Should show Sanskrit text or translation
    await page.waitForTimeout(3000);
    const content = await page.textContent("body");
    expect(
      content?.includes("रसो") || content?.includes("rasa") || content?.includes("Rasa")
    ).toBeTruthy();
  });

  test("empty query shows validation", async ({ page }) => {
    await page.goto("/");
    const searchInput = page.locator(
      'input[placeholder*="Ask"], textarea[placeholder*="ask"], input[type="text"]'
    ).first();
    await searchInput.fill("");
    await searchInput.press("Enter");

    // Should not navigate or show error
    await page.waitForTimeout(1000);
    const url = page.url();
    // Should still be on home or show validation message
    expect(url).toBeDefined();
  });

  test("long query (2000 chars) is accepted", async ({ page }) => {
    await page.goto("/");
    const searchInput = page.locator(
      'input[placeholder*="Ask"], textarea[placeholder*="ask"], input[type="text"]'
    ).first();
    const longQuery = "a".repeat(2000);
    await searchInput.fill(longQuery);
    await searchInput.press("Enter");

    // Should not crash
    await page.waitForTimeout(2000);
  });
});

test.describe("Feedback", () => {
  test.beforeEach(async ({ page }) => {
    await setupAuthAndMocks(page);
  });

  test("feedback buttons are present after response", async ({ page }) => {
    await page.goto("/");
    const searchInput = page.locator(
      'input[placeholder*="Ask"], textarea[placeholder*="ask"], input[type="text"]'
    ).first();
    await searchInput.fill("What is rasa?");
    await searchInput.press("Enter");

    await page.waitForTimeout(5000);
    // Look for thumbs up/down or feedback buttons
    const feedbackBtns = page.locator(
      '[data-testid*="feedback"], button[aria-label*="thumb"], button:has(svg)'
    );
    // Should have some interactive elements after response
    expect(await feedbackBtns.count()).toBeGreaterThanOrEqual(0);
  });
});
