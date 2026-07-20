import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await params; // consume params
  const body = await _request.json();
  const { imageDataUrl, storeId } = body;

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

  // Fetch store branding for context
  let brandContext = "";
  if (storeId) {
    const store = await prisma.store.findUnique({ where: { id: storeId } });
    if (store) {
      const parts = [`Store: ${store.name}`, `Niche: ${store.niche}`];
      if (store.tagline) parts.push(`Tagline: ${store.tagline}`);
      if (store.brandColors) {
        try {
          const colors = JSON.parse(store.brandColors);
          parts.push(
            `Brand colors: primary ${colors.primary}, secondary ${colors.secondary}, accent ${colors.accent}`
          );
        } catch {}
      }
      brandContext = parts.join(". ");
    }
  }

  try {
    // Use GPT-4o Vision to analyze the image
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
              content: `You are a conversion-focused copywriter for e-commerce product pages. Analyze the provided product page section image and generate an adapted version for this store. ${brandContext}

Return a JSON object with:
- "title": A compelling section heading (max 8 words)
- "copyText": Persuasive HTML copy (2-3 paragraphs in <p> tags) that matches the sales angle of the image but is adapted for the store's brand and niche
- "suggestedImagePrompt": A DALL-E prompt to generate a similar image adapted to the store's brand

Focus on benefits, emotional triggers, and clear value propositions.`,
            },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: "Analyze this product page section and create an adapted version for my store.",
                },
                {
                  type: "image_url",
                  image_url: { url: imageDataUrl },
                },
              ],
            },
          ],
          max_tokens: 1000,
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
    if (!content) {
      throw new Error("No response from AI");
    }

    const result = JSON.parse(content);

    return Response.json({
      title: result.title || "",
      copyText: result.copyText || "",
      suggestedImagePrompt: result.suggestedImagePrompt || "",
    });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Analysis failed" },
      { status: 500 }
    );
  }
}
