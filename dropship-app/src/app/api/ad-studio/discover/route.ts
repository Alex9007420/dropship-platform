import { NextRequest } from "next/server";
import {
  searchTikTok,
  searchInstagram,
  searchYouTube,
  getVideoMetadata,
  detectPlatform,
  type DiscoveredVideo,
} from "@/lib/video-discovery";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { query, keywords, platforms, url } = body as {
    query?: string;
    keywords?: string[];
    platforms?: string[];
    url?: string;
  };

  // Single URL metadata lookup (for manual paste)
  if (url) {
    const meta = await getVideoMetadata(url);
    if (!meta) {
      const platform = detectPlatform(url);
      let hint = "Check the URL.";
      if (platform === "facebook") {
        hint =
          "Facebook/Meta Ad Library videos may require authentication. " +
          "Place a Netscape-format cookies.txt file in data/cookies.txt " +
          "(export from browser with a cookies extension while logged into Facebook).";
      }
      return Response.json(
        { error: `Could not fetch video metadata. ${hint}` },
        { status: 400 }
      );
    }
    // Override platform detection if we can
    meta.platform = detectPlatform(url) || meta.platform;
    return Response.json({ results: [meta] });
  }

  // Search across platforms
  if (!query) {
    return Response.json({ error: "query or url required" }, { status: 400 });
  }

  const searchTerms = keywords?.length
    ? keywords.map((kw) => `${query} ${kw}`)
    : [query];

  const enabledPlatforms = platforms?.length
    ? platforms
    : ["tiktok", "youtube"];

  const allResults: DiscoveredVideo[] = [];

  for (const term of searchTerms) {
    const searches: Promise<DiscoveredVideo[]>[] = [];

    if (enabledPlatforms.includes("tiktok")) {
      searches.push(searchTikTok(term, 5));
    }
    if (enabledPlatforms.includes("instagram")) {
      searches.push(searchInstagram(term, 5));
    }
    if (enabledPlatforms.includes("youtube")) {
      searches.push(searchYouTube(term, 5));
    }

    const results = await Promise.allSettled(searches);
    for (const r of results) {
      if (r.status === "fulfilled") {
        allResults.push(...r.value);
      }
    }
  }

  // Deduplicate by URL
  const seen = new Set<string>();
  const unique = allResults.filter((v) => {
    if (seen.has(v.url)) return false;
    seen.add(v.url);
    return true;
  });

  return Response.json({ results: unique });
}
