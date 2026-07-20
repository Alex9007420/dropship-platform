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

  const image = await prisma.productImage.create({
    data: {
      productPageConfigId: config.id,
      imageUrl: body.imageUrl,
      altText: body.altText || null,
      sortOrder: body.sortOrder ?? 0,
    },
  });

  return Response.json(image, { status: 201 });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();

  // Bulk reorder: body.images = [{id, sortOrder}]
  if (body.images && Array.isArray(body.images)) {
    await Promise.all(
      body.images.map((img: { id: string; sortOrder: number }) =>
        prisma.productImage.update({
          where: { id: img.id },
          data: { sortOrder: img.sortOrder },
        })
      )
    );

    const config = await prisma.productPageConfig.findUnique({
      where: { productId: id },
      include: { images: { orderBy: { sortOrder: "asc" } } },
    });

    return Response.json(config?.images || []);
  }

  return Response.json({ error: "images array required" }, { status: 400 });
}

export async function DELETE(request: NextRequest) {
  const imageId = request.nextUrl.searchParams.get("imageId");
  if (!imageId) {
    return Response.json({ error: "imageId required" }, { status: 400 });
  }

  await prisma.productImage.delete({ where: { id: imageId } });
  return Response.json({ ok: true });
}
