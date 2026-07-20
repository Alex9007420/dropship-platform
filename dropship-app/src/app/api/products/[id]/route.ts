import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const product = await prisma.product.findUnique({
    where: { id },
    include: { store: true },
  });
  if (!product) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(product);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();

  const allowed = [
    "name",
    "niche",
    "stage",
    "notes",
    "aliexpressUrl",
    "cogs",
    "sellPrice",
    "margin",
    "briefing",
    "imageUrls",
  ];

  const data: Record<string, unknown> = {};
  for (const key of allowed) {
    if (key in body) data[key] = body[key];
  }

  // Parse numeric fields
  if ("cogs" in data && data.cogs !== null)
    data.cogs = parseFloat(data.cogs as string);
  if ("sellPrice" in data && data.sellPrice !== null)
    data.sellPrice = parseFloat(data.sellPrice as string);
  if ("margin" in data && data.margin !== null)
    data.margin = parseFloat(data.margin as string);

  // Handle store relation
  if ("storeId" in body) {
    const storeId = body.storeId;
    if (storeId && storeId !== "") {
      data.store = { connect: { id: storeId } };
    } else {
      data.store = { disconnect: true };
    }
  }

  const product = await prisma.product.update({
    where: { id },
    data,
    include: { store: true },
  });

  return Response.json(product);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await prisma.product.delete({ where: { id } });
  return new Response(null, { status: 204 });
}
