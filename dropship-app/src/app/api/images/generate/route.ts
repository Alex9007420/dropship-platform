import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

interface GenerateRequest {
  prompt: string;
  model: "dall-e-3" | "gemini-imagen";
  category: string;
  storeId?: string;
  size?: string;
  quality?: string;
}

async function generateWithDallE(
  prompt: string,
  apiKey: string,
  size: string,
  quality: string
): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "dall-e-3",
      prompt,
      n: 1,
      size,
      quality,
      response_format: "url",
    }),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(
      err.error?.message || `DALL-E API error: ${res.status}`
    );
  }

  const data = await res.json();
  return data.data[0].url;
}

async function generateWithGemini(
  prompt: string,
  apiKey: string
): Promise<string> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        instances: [{ prompt }],
        parameters: {
          sampleCount: 1,
          aspectRatio: "1:1",
        },
      }),
    }
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      (err as { error?: { message?: string } }).error?.message || `Imagen API error: ${res.status}`
    );
  }

  const data = await res.json();
  const base64 = data.predictions?.[0]?.bytesBase64Encoded;
  if (!base64) throw new Error("No image returned from Imagen");

  return `data:image/png;base64,${base64}`;
}

export async function POST(request: NextRequest) {
  const body: GenerateRequest = await request.json();
  const { prompt, model, category, storeId, size, quality } = body;

  if (!prompt || !model) {
    return Response.json(
      { error: "prompt and model are required" },
      { status: 400 }
    );
  }

  try {
    let imageUrl: string;

    if (model === "dall-e-3") {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) {
        return Response.json(
          { error: "OPENAI_API_KEY not configured" },
          { status: 503 }
        );
      }
      imageUrl = await generateWithDallE(
        prompt,
        apiKey,
        size || "1024x1024",
        quality || "standard"
      );
    } else if (model === "gemini-imagen") {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return Response.json(
          { error: "GEMINI_API_KEY not configured" },
          { status: 503 }
        );
      }
      imageUrl = await generateWithGemini(prompt, apiKey);
    } else {
      return Response.json(
        { error: `Unknown model: ${model}` },
        { status: 400 }
      );
    }

    // Save to database
    const image = await prisma.generatedImage.create({
      data: {
        prompt,
        model,
        imageUrl,
        category: category || "brand-asset",
        storeId: storeId || null,
      },
    });

    return Response.json(image, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Image generation failed";
    return Response.json({ error: message }, { status: 500 });
  }
}
