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
  const voiceover = await prisma.voiceover.findUnique({ where: { id } });

  if (!voiceover) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  return Response.json(voiceover);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { script, voiceId, voiceName } = body;

  const data: Record<string, unknown> = {};
  if (script !== undefined) data.script = script;
  if (voiceId !== undefined) data.voiceId = voiceId;
  if (voiceName !== undefined) data.voiceName = voiceName;

  const voiceover = await prisma.voiceover.update({
    where: { id },
    data,
  });

  return Response.json(voiceover);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const voiceover = await prisma.voiceover.findUnique({ where: { id } });

  if (!voiceover) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  if (voiceover.localPath) {
    const filePath = join(DATA_DIR, voiceover.localPath);
    if (existsSync(filePath)) unlinkSync(filePath);
  }

  await prisma.voiceover.delete({ where: { id } });
  return Response.json({ ok: true });
}
