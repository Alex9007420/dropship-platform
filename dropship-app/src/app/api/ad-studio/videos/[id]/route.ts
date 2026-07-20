import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { join } from "path";
import { existsSync, unlinkSync } from "fs";

const DATA_DIR = join(process.cwd(), "data", "videos");

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const video = await prisma.sourceVideo.findUnique({
    where: { id },
    include: { _count: { select: { clips: true } } },
  });

  if (!video) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  return Response.json(video);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const video = await prisma.sourceVideo.findUnique({
    where: { id },
    include: { clips: true },
  });

  if (!video) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  // Delete local files
  if (video.localPath) {
    const filePath = join(DATA_DIR, video.localPath);
    if (existsSync(filePath)) unlinkSync(filePath);
  }

  for (const clip of video.clips) {
    const clipPath = join(DATA_DIR, clip.localPath);
    if (existsSync(clipPath)) unlinkSync(clipPath);
    if (clip.thumbnailPath) {
      const thumbPath = join(DATA_DIR, clip.thumbnailPath);
      if (existsSync(thumbPath)) unlinkSync(thumbPath);
    }
  }

  await prisma.sourceVideo.delete({ where: { id } });
  return Response.json({ ok: true });
}
