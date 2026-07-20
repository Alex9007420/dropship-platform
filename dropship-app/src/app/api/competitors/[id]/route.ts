import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const competitor = await prisma.competitor.findUnique({
    where: { id },
    include: { products: true },
  });
  if (!competitor)
    return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(competitor);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();

  const allowed = [
    "type",
    "name",
    "url",
    "imageUrls",
    "notes",
    "adCopy",
    "platform",
    "adFormat",
    "price",
    "logoUrl",
    "scrapedProducts",
  ];

  const data: Record<string, unknown> = {};
  for (const key of allowed) {
    if (key in body) data[key] = body[key];
  }

  if ("price" in data && data.price !== null) {
    data.price = parseFloat(data.price as string);
  }

  // Handle many-to-many product relation — replace with new set
  if ("productIds" in body) {
    const productIds: string[] = Array.isArray(body.productIds)
      ? body.productIds
      : [];
    data.products = {
      set: productIds.map((pid: string) => ({ id: pid })),
    };
  }

  const competitor = await prisma.competitor.update({
    where: { id },
    data,
    include: { products: true },
  });

  return Response.json(competitor);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await prisma.competitor.delete({ where: { id } });
  return new Response(null, { status: 204 });
}
