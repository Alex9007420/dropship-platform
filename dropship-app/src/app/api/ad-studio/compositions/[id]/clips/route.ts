import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { clipId, sortOrder, trimStartSec, trimEndSec, transition } = body;

  if (!clipId) {
    return Response.json({ error: "clipId required" }, { status: 400 });
  }

  // Get current max sort order
  const existing = await prisma.adCompositionClip.findMany({
    where: { adCompositionId: id },
    orderBy: { sortOrder: "desc" },
    take: 1,
  });
  const nextOrder = sortOrder ?? (existing[0]?.sortOrder ?? -1) + 1;

  const compositionClip = await prisma.adCompositionClip.create({
    data: {
      adCompositionId: id,
      clipId,
      sortOrder: nextOrder,
      trimStartSec: trimStartSec ?? null,
      trimEndSec: trimEndSec ?? null,
      transition: transition || "cut",
    },
    include: { clip: true },
  });

  return Response.json(compositionClip, { status: 201 });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { clips } = body as {
    clips: Array<{
      id: string;
      sortOrder: number;
      trimStartSec?: number | null;
      trimEndSec?: number | null;
      transition?: string;
    }>;
  };

  if (!clips || !Array.isArray(clips)) {
    return Response.json({ error: "clips array required" }, { status: 400 });
  }

  // Update each clip in order
  for (const clip of clips) {
    const data: Record<string, unknown> = { sortOrder: clip.sortOrder };
    if (clip.trimStartSec !== undefined) data.trimStartSec = clip.trimStartSec;
    if (clip.trimEndSec !== undefined) data.trimEndSec = clip.trimEndSec;
    if (clip.transition !== undefined) data.transition = clip.transition;

    await prisma.adCompositionClip.update({
      where: { id: clip.id },
      data,
    });
  }

  // Return updated composition
  const composition = await prisma.adComposition.findUnique({
    where: { id },
    include: {
      clips: {
        orderBy: { sortOrder: "asc" },
        include: { clip: true },
      },
    },
  });

  return Response.json(composition);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const clipId = request.nextUrl.searchParams.get("clipId");

  if (!clipId) {
    return Response.json({ error: "clipId required" }, { status: 400 });
  }

  await prisma.adCompositionClip.deleteMany({
    where: { adCompositionId: id, clipId },
  });

  return Response.json({ ok: true });
}
