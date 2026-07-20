import { execFile } from "child_process";
import { promisify } from "util";
import { join } from "path";
import { existsSync } from "fs";

const exec = promisify(execFile);

const COOKIES_PATH = join(process.cwd(), "data", "cookies.txt");

/** Extra yt-dlp args: JS runtime + cookies file when present. */
function ytdlpExtras(): string[] {
  const args = ["--js-runtimes", "node"];
  if (existsSync(COOKIES_PATH)) {
    args.push("--cookies", COOKIES_PATH);
  }
  return args;
}

export interface DiscoveredVideo {
  url: string;
  title: string;
  author: string;
  platform: string;
  thumbnailUrl: string | null;
  durationSec: number | null;
}

/**
 * Search TikTok for product-related videos.
 * Uses Playwright to scrape TikTok's search page (yt-dlp doesn't support TikTok search URLs).
 */
export async function searchTikTok(
  query: string,
  maxResults = 10
): Promise<DiscoveredVideo[]> {
  try {
    const { searchTikTok: playwrightSearch } = await import("./tiktok-search");
    return await playwrightSearch(query, maxResults);
  } catch {
    return [];
  }
}

/**
 * Search Instagram for product-related reels.
 * Instagram search is not reliably supported by yt-dlp, so this
 * searches Instagram hashtag pages as a best-effort approach.
 */
export async function searchInstagram(
  query: string,
  maxResults = 10
): Promise<DiscoveredVideo[]> {
  try {
    const tag = query.replace(/\s+/g, "").toLowerCase();
    const { stdout } = await exec(
      "yt-dlp",
      [
        `https://www.instagram.com/explore/tags/${encodeURIComponent(tag)}/`,
        "--dump-json",
        "--flat-playlist",
        "--no-download",
        "--playlist-items",
        `1:${maxResults}`,
        ...ytdlpExtras(),
      ],
      { maxBuffer: 10 * 1024 * 1024, timeout: 30000 }
    );
    return parseYtDlpOutput(stdout, "instagram");
  } catch {
    return [];
  }
}

/**
 * Search YouTube Shorts for product-related videos.
 */
export async function searchYouTube(
  query: string,
  maxResults = 10
): Promise<DiscoveredVideo[]> {
  try {
    const { stdout } = await exec(
      "yt-dlp",
      [
        `ytsearch${maxResults}:${query}`,
        "--dump-json",
        "--flat-playlist",
        "--no-download",
        ...ytdlpExtras(),
      ],
      { maxBuffer: 10 * 1024 * 1024, timeout: 30000 }
    );
    return parseYtDlpOutput(stdout, "youtube");
  } catch {
    return [];
  }
}

function parseYtDlpOutput(
  stdout: string,
  fallbackPlatform: string
): DiscoveredVideo[] {
  const results: DiscoveredVideo[] = [];
  const lines = stdout.trim().split("\n");

  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      const data = JSON.parse(line);
      const url = data.webpage_url || data.url || "";
      // Detect real platform from URL to avoid mislabeling
      const platform = detectPlatform(url) || fallbackPlatform;
      results.push({
        url,
        title: data.title || data.description?.substring(0, 100) || "Untitled",
        author: data.uploader || data.channel || "Unknown",
        platform,
        thumbnailUrl: data.thumbnail || null,
        durationSec: data.duration || null,
      });
    } catch {
      // skip malformed lines
    }
  }

  return results;
}

/**
 * Detect platform from a URL.
 */
export function detectPlatform(url: string): string | null {
  if (/tiktok\.com/i.test(url)) return "tiktok";
  if (/instagram\.com/i.test(url)) return "instagram";
  if (/youtube\.com|youtu\.be/i.test(url)) return "youtube";
  if (/facebook\.com|fb\.com|fb\.watch/i.test(url)) return "facebook";
  return null;
}

/**
 * Get metadata for a single video URL using yt-dlp.
 */
export async function getVideoMetadata(
  url: string
): Promise<DiscoveredVideo | null> {
  try {
    const args = ["--dump-json", "--no-download", ...ytdlpExtras()];

    // Facebook/Meta Ad Library needs extra handling
    const platform = detectPlatform(url);
    if (platform === "facebook") {
      // Force the facebook extractor and add a browser user-agent
      args.push(
        "--user-agent",
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"
      );
      // If URL is an Ad Library link, try to extract with the ads extractor
      if (/\/ads\/library/i.test(url)) {
        // Extract the ad ID from the URL if present
        const adIdMatch = url.match(/[?&]id=(\d+)/);
        if (adIdMatch) {
          // Use the direct ad URL format that yt-dlp's facebook:ads extractor handles
          args.push("--extractor-args", "facebook:ads");
        }
      }
    }

    args.push(url);

    const { stdout } = await exec("yt-dlp", args, {
      maxBuffer: 10 * 1024 * 1024,
      timeout: 45000,
    });

    // yt-dlp may return multiple JSON lines (playlist); take the first with a video
    const lines = stdout.trim().split("\n");
    let data = null;
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const parsed = JSON.parse(line);
        // Prefer entries that have a duration (i.e. actual videos)
        if (parsed.duration || !data) data = parsed;
        if (parsed.duration) break;
      } catch {
        // skip malformed
      }
    }

    if (!data) return null;

    return {
      url: data.webpage_url || url,
      title: data.title || data.description?.substring(0, 100) || "Untitled",
      author: data.uploader || data.channel || "Unknown",
      platform: platform || "unknown",
      thumbnailUrl: data.thumbnail || null,
      durationSec: data.duration || null,
    };
  } catch (err) {
    console.error("[getVideoMetadata] yt-dlp failed for", url, err);
    return null;
  }
}
