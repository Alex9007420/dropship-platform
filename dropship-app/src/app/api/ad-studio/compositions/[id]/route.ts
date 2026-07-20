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
  const composition = await prisma.adComposition.findUnique({
    where: { id },
    include: {
      clips: {
        orderBy: { sortOrder: "asc" },
        include: { clip: true },
      },
      voiceover: true,
    },
  });

  if (!composition) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  return Response.json(composition);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { name, aspectRatio, voiceoverId } = body;

  const data: Record<string, unknown> = {};
  if (name !== undefined) data.name = name;
  if (aspectRatio !== undefined) data.aspectRatio = aspectRatio;
  if (voiceoverId !== undefined) data.voiceoverId = voiceoverId;

  const composition = await prisma.adComposition.update({
    where: { id },
    data,
    include: {
      clips: {
        orderBy: { sortOrder: "asc" },
        include: { clip: true },
      },
      voiceover: true,
    },
  });

  return Response.json(composition);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const composition = await prisma.adComposition.findUnique({ where: { id } });

  if (!composition) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  if (composition.outputPath) {
    const filePath = join(DATA_DIR, composition.outputPath);
    if (existsSync(filePath)) unlinkSync(filePath);
  }

  await prisma.adComposition.delete({ where: { id } });
  return Response.json({ ok: true });
}
