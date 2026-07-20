import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const storeId = request.nextUrl.searchParams.get("storeId");
  const category = request.nextUrl.searchParams.get("category");

  const where: Record<string, unknown> = {};
  if (storeId) where.storeId = storeId;
  if (category) where.category = category;

  const images = await prisma.generatedImage.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });

  return Response.json(images);
}

export async function PUT(request: NextRequest) {
  const body = await request.json();
  const { id, selected } = body;

  if (!id) {
    return Response.json({ error: "id is required" }, { status: 400 });
  }

  const image = await prisma.generatedImage.update({
    where: { id },
    data: { selected },
  });

  return Response.json(image);
}

export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return Response.json({ error: "id is required" }, { status: 400 });
  }

  await prisma.generatedImage.delete({ where: { id } });
  return Response.json({ ok: true });
}
