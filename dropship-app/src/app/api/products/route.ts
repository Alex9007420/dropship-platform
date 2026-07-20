import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const storeId = request.nextUrl.searchParams.get("storeId");
  const where: Record<string, unknown> = {};
  if (storeId) where.storeId = storeId;

  const products = await prisma.product.findMany({
    where,
    include: { store: true },
    orderBy: { updatedAt: "desc" },
  });
  return Response.json(products);
}

export async function POST(request: NextRequest) {
  const body = await request.json();

  const scoreTotal =
    (body.scoreTrend ?? 0) +
    (body.scoreMargin ?? 0) +
    (body.scoreWow ?? 0) +
    (body.scoreCompetition ?? 0) +
    (body.scoreShipping ?? 0);

  const product = await prisma.product.create({
    data: {
      name: body.name,
      niche: body.niche,
      stage: scoreTotal >= 20 ? "validated" : "research",
      aliexpressUrl: body.aliexpressUrl || null,
      cogs: body.cogs ? parseFloat(body.cogs) : null,
      sellPrice: body.sellPrice ? parseFloat(body.sellPrice) : null,
      margin: body.margin ? parseFloat(body.margin) : null,
      scoreTrend: body.scoreTrend ?? null,
      scoreMargin: body.scoreMargin ?? null,
      scoreWow: body.scoreWow ?? null,
      scoreCompetition: body.scoreCompetition ?? null,
      scoreShipping: body.scoreShipping ?? null,
      scoreTotal: scoreTotal || null,
      notes: body.notes || null,
      shopifyProductId: body.shopifyProductId || null,
      storeId: body.storeId || null,
    },
  });

  return Response.json(product, { status: 201 });
}
