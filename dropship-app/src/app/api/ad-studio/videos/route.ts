import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  const productId = request.nextUrl.searchParams.get("productId");
  if (!productId) {
    return Response.json({ error: "productId required" }, { status: 400 });
  }

  const videos = await prisma.sourceVideo.findMany({
    where: { productId },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { clips: true } } },
  });

  return Response.json(videos);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { productId, platform, sourceUrl, title, author, thumbnailUrl, durationSec } = body;

  if (!productId || !sourceUrl) {
    return Response.json(
      { error: "productId and sourceUrl required" },
      { status: 400 }
    );
  }

  // Check for duplicate URL
  const existing = await prisma.sourceVideo.findFirst({
    where: { productId, sourceUrl },
  });
  if (existing) {
    return Response.json(
      { error: "Video already saved for this product" },
      { status: 409 }
    );
  }

  const video = await prisma.sourceVideo.create({
    data: {
      productId,
      platform: platform || "unknown",
      sourceUrl,
      title: title || null,
      author: author || null,
      thumbnailUrl: thumbnailUrl || null,
      durationSec: durationSec || null,
    },
  });

  return Response.json(video, { status: 201 });
}
