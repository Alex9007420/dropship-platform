import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { generateSpeech } from "@/lib/elevenlabs";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const voiceover = await prisma.voiceover.findUnique({ where: { id } });

  if (!voiceover) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  if (voiceover.status === "generating") {
    return Response.json({ error: "Already generating" }, { status: 409 });
  }

  if (!process.env.ELEVENLABS_API_KEY) {
    return Response.json(
      { error: "ELEVENLABS_API_KEY not configured" },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const options = body as {
    stability?: number;
    similarityBoost?: number;
    speed?: number;
  };

  // Mark as generating
  await prisma.voiceover.update({
    where: { id },
    data: { status: "generating", errorMessage: null },
  });

  // Run generation async
  generateSpeech(voiceover.script, voiceover.voiceId, voiceover.productId, id, options)
    .then(async ({ localPath, durationSec }) => {
      await prisma.voiceover.update({
        where: { id },
        data: { status: "ready", localPath, durationSec },
      });
    })
    .catch(async (err: Error) => {
      await prisma.voiceover.update({
        where: { id },
        data: { status: "error", errorMessage: err.message },
      });
    });

  return Response.json({ status: "generating" });
}
