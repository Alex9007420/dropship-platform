import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const type = request.nextUrl.searchParams.get("type");
  const productId = request.nextUrl.searchParams.get("productId");

  const where: Record<string, unknown> = {};
  if (type) where.type = type;
  if (productId) where.products = { some: { id: productId } };

  const competitors = await prisma.competitor.findMany({
    where,
    include: { products: true },
    orderBy: { updatedAt: "desc" },
  });
  return Response.json(competitors);
}

export async function POST(request: NextRequest) {
  const body = await request.json();

  const productIds: string[] = Array.isArray(body.productIds)
    ? body.productIds
    : [];

  const competitor = await prisma.competitor.create({
    data: {
      type: body.type,
      name: body.name,
      url: body.url || null,
      imageUrls: body.imageUrls || null,
      notes: body.notes || null,
      adCopy: body.adCopy || null,
      platform: body.platform || null,
      adFormat: body.adFormat || null,
      price: body.price ? parseFloat(body.price) : null,
      logoUrl: body.logoUrl || null,
      scrapedProducts: body.scrapedProducts || null,
      products: productIds.length
        ? { connect: productIds.map((id: string) => ({ id })) }
        : undefined,
    },
    include: { products: true },
  });

  return Response.json(competitor, { status: 201 });
}
