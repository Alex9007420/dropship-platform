import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  const productId = request.nextUrl.searchParams.get("productId");
  if (!productId) {
    return Response.json({ error: "productId required" }, { status: 400 });
  }

  const label = request.nextUrl.searchParams.get("label");
  const favorite = request.nextUrl.searchParams.get("favorite");
  const sourceVideoId = request.nextUrl.searchParams.get("sourceVideoId");
  const sort = request.nextUrl.searchParams.get("sort") || "newest";

  const where: Record<string, unknown> = { productId };
  if (label) where.label = label;
  if (favorite === "true") where.favorite = true;
  if (sourceVideoId) where.sourceVideoId = sourceVideoId;

  const orderBy =
    sort === "oldest"
      ? { createdAt: "asc" as const }
      : sort === "duration"
        ? { durationSec: "desc" as const }
        : { createdAt: "desc" as const };

  const clips = await prisma.clip.findMany({
    where,
    orderBy,
    include: {
      sourceVideo: { select: { title: true, platform: true } },
    },
  });

  return Response.json(clips);
}

export async function PUT(request: NextRequest) {
  const body = await request.json();
  const { id, label, favorite, sortOrder } = body as {
    id: string;
    label?: string | null;
    favorite?: boolean;
    sortOrder?: number;
  };

  if (!id) {
    return Response.json({ error: "id required" }, { status: 400 });
  }

  const data: Record<string, unknown> = {};
  if (label !== undefined) data.label = label;
  if (favorite !== undefined) data.favorite = favorite;
  if (sortOrder !== undefined) data.sortOrder = sortOrder;

  const clip = await prisma.clip.update({
    where: { id },
    data,
  });

  return Response.json(clip);
}
