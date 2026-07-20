import { chromium, type Browser } from "playwright";
import type { DiscoveredVideo } from "./video-discovery";

let browser: Browser | null = null;

async function getBrowser(): Promise<Browser> {
  if (browser && browser.isConnected()) return browser;
  browser = await chromium.launch({
    headless: true,
    args: ["--disable-blink-features=AutomationControlled", "--no-sandbox"],
  });
  return browser;
}

export async function searchTikTok(
  query: string,
  maxResults = 10
): Promise<DiscoveredVideo[]> {
  const b = await getBrowser();
  const context = await b.newContext({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    viewport: { width: 1280, height: 800 },
    locale: "en-US",
    timezoneId: "America/New_York",
  });

  await context.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => false });
  });

  const page = await context.newPage();
  const results: DiscoveredVideo[] = [];

  try {
    const url = `https://www.tiktok.com/search?q=${encodeURIComponent(query)}`;
    await page.goto(url, { waitUntil: "networkidle", timeout: 20000 });

    // Dismiss cookie/GDPR banners
    for (const text of ["Got it", "Allow all", "Accept all"]) {
      try {
        await page
          .locator(`button:has-text("${text}")`)
          .first()
          .click({ timeout: 2000 });
      } catch {
        // No banner
      }
    }

    await page.waitForTimeout(2000);
    await page.mouse.wheel(0, 1000);
    await page.waitForTimeout(1500);

    // Each video is in a DivItemContainerV2 card
    const cards = await page
      .locator('[class*="DivItemContainerV2"]')
      .all();

    for (const card of cards.slice(0, maxResults)) {
      try {
        // Video URL from the link
        const link = await card
          .locator("a[href*='/video/']")
          .first()
          .getAttribute("href");
        if (!link) continue;

        const videoUrl = link.startsWith("http")
          ? link
          : `https://www.tiktok.com${link}`;

        if (results.some((r) => r.url === videoUrl)) continue;

        // Title from data-e2e="search-card-desc"
        const title =
          (await card
            .locator('[data-e2e="search-card-desc"]')
            .first()
            .textContent({ timeout: 500 })
            .catch(() => null)) || "Untitled";

        // Author from data-e2e="search-card-user-unique-id"
        const author =
          (await card
            .locator('[data-e2e="search-card-user-unique-id"]')
            .first()
            .textContent({ timeout: 500 })
            .catch(() => null)) || "Unknown";

        // Thumbnail from first img
        const thumbnail = await card
          .locator("img")
          .first()
          .getAttribute("src", { timeout: 500 })
          .catch(() => null);

        results.push({
          url: videoUrl,
          title: title.trim().substring(0, 100),
          author: author.trim(),
          platform: "tiktok",
          thumbnailUrl: thumbnail,
          durationSec: null,
        });
      } catch {
        // Skip card
      }
    }
  } catch {
    // Return whatever we collected
  } finally {
    await context.close();
  }

  return results;
}
