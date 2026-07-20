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
  const clip = await prisma.clip.findUnique({
    where: { id },
    include: {
      sourceVideo: { select: { title: true, platform: true } },
    },
  });

  if (!clip) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  return Response.json(clip);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const clip = await prisma.clip.findUnique({ where: { id } });

  if (!clip) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  // Delete local files
  const clipPath = join(DATA_DIR, clip.localPath);
  if (existsSync(clipPath)) unlinkSync(clipPath);
  if (clip.thumbnailPath) {
    const thumbPath = join(DATA_DIR, clip.thumbnailPath);
    if (existsSync(thumbPath)) unlinkSync(thumbPath);
  }

  await prisma.clip.delete({ where: { id } });
  return Response.json({ ok: true });
}
