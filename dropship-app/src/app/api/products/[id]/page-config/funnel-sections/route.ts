import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();

  // Ensure config exists
  const config = await prisma.productPageConfig.upsert({
    where: { productId: id },
    create: { productId: id },
    update: {},
  });

  const section = await prisma.funnelSection.create({
    data: {
      productPageConfigId: config.id,
      title: body.title || null,
      copyText: body.copyText || "",
      imageUrl: body.imageUrl || null,
      sortOrder: body.sortOrder ?? 0,
      sourceImageUrl: body.sourceImageUrl || null,
    },
  });

  return Response.json(section, { status: 201 });
}

export async function PUT(request: NextRequest) {
  const body = await request.json();

  if (!body.id) {
    return Response.json({ error: "id required" }, { status: 400 });
  }

  const section = await prisma.funnelSection.update({
    where: { id: body.id },
    data: {
      title: body.title,
      copyText: body.copyText,
      imageUrl: body.imageUrl,
      sortOrder: body.sortOrder,
      sourceImageUrl: body.sourceImageUrl,
    },
  });

  return Response.json(section);
}

export async function DELETE(request: NextRequest) {
  const sectionId = request.nextUrl.searchParams.get("sectionId");
  if (!sectionId) {
    return Response.json({ error: "sectionId required" }, { status: 400 });
  }

  await prisma.funnelSection.delete({ where: { id: sectionId } });
  return Response.json({ ok: true });
}
