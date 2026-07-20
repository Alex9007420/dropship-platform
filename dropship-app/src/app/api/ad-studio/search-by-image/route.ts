import { NextRequest } from "next/server";
import {
  searchTikTok,
  searchInstagram,
  searchYouTube,
  type DiscoveredVideo,
} from "@/lib/video-discovery";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { imageDataUrl, platforms } = body as {
    imageDataUrl: string;
    platforms?: string[];
  };

  if (!imageDataUrl) {
    return Response.json(
      { error: "imageDataUrl is required" },
      { status: 400 }
    );
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "OPENAI_API_KEY not configured" },
      { status: 503 }
    );
  }

  // Step 1: Analyze image with GPT-4o Vision to extract search queries
  let searchQueries: string[];
  try {
    const analysisRes = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o",
          messages: [
            {
              role: "system",
              content: `You are an expert at identifying products, trends, and viral content from images. The user will provide an image — it could be a product photo, a screenshot from a social media video, an ad, or any visual reference.

Your job is to generate search queries that would find similar videos on TikTok, Instagram, and YouTube. Think about:
- What product or item is shown
- The style, aesthetic, or trend it represents
- Common video formats for this type of content (reviews, unboxings, demos, hauls)

Return a JSON object with:
- "queries": An array of 3-5 short search strings (2-5 words each) optimized for social media search. Mix product-specific terms and trend/format terms.
- "description": A one-line description of what you see in the image.

Example: If shown a picture of a portable blender, return queries like:
["portable blender review", "mini blender tiktok", "blender smoothie hack", "portable blender unboxing"]`,
            },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: "Analyze this image and generate social media search queries to find similar video content.",
                },
                {
                  type: "image_url",
                  image_url: { url: imageDataUrl },
                },
              ],
            },
          ],
          max_tokens: 500,
          response_format: { type: "json_object" },
        }),
      }
    );

    if (!analysisRes.ok) {
      const err = await analysisRes.json();
      throw new Error(
        err.error?.message || `OpenAI API error: ${analysisRes.status}`
      );
    }

    const analysisData = await analysisRes.json();
    const content = analysisData.choices[0]?.message?.content;
    if (!content) throw new Error("No response from vision model");

    const parsed = JSON.parse(content);
    searchQueries = parsed.queries || [];

    if (searchQueries.length === 0) {
      return Response.json(
        { error: "Could not identify searchable content in the image" },
        { status: 422 }
      );
    }

    // Step 2: Search platforms with generated queries
    const enabledPlatforms = platforms?.length
      ? platforms
      : ["tiktok", "youtube"];

    const allResults: DiscoveredVideo[] = [];

    // Use top 3 queries to avoid excessive API calls
    const queriesToUse = searchQueries.slice(0, 3);

    for (const query of queriesToUse) {
      const searches: Promise<DiscoveredVideo[]>[] = [];

      if (enabledPlatforms.includes("tiktok")) {
        searches.push(searchTikTok(query, 5));
      }
      if (enabledPlatforms.includes("instagram")) {
        searches.push(searchInstagram(query, 5));
      }
      if (enabledPlatforms.includes("youtube")) {
        searches.push(searchYouTube(query, 5));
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

    return Response.json({
      description: parsed.description || "",
      queries: searchQueries,
      results: unique,
    });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Image search failed" },
      { status: 500 }
    );
  }
}
