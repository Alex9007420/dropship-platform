import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  const productId = request.nextUrl.searchParams.get("productId");
  if (!productId) {
    return Response.json({ error: "productId required" }, { status: 400 });
  }

  const voiceovers = await prisma.voiceover.findMany({
    where: { productId },
    orderBy: { createdAt: "desc" },
  });

  return Response.json(voiceovers);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { productId, script, voiceId, voiceName } = body;

  if (!productId || !script || !voiceId) {
    return Response.json(
      { error: "productId, script, and voiceId required" },
      { status: 400 }
    );
  }

  const voiceover = await prisma.voiceover.create({
    data: {
      productId,
      script,
      voiceId,
      voiceName: voiceName || null,
    },
  });

  return Response.json(voiceover, { status: 201 });
}
