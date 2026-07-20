import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  const productId = request.nextUrl.searchParams.get("productId");
  if (!productId) {
    return Response.json({ error: "productId required" }, { status: 400 });
  }

  const compositions = await prisma.adComposition.findMany({
    where: { productId },
    orderBy: { createdAt: "desc" },
    include: {
      clips: {
        orderBy: { sortOrder: "asc" },
        include: { clip: true },
      },
      voiceover: { select: { id: true, voiceName: true, status: true } },
    },
  });

  return Response.json(compositions);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { productId, name, aspectRatio } = body;

  if (!productId || !name) {
    return Response.json(
      { error: "productId and name required" },
      { status: 400 }
    );
  }

  const composition = await prisma.adComposition.create({
    data: {
      productId,
      name,
      aspectRatio: aspectRatio || "9:16",
    },
  });

  return Response.json(composition, { status: 201 });
}
