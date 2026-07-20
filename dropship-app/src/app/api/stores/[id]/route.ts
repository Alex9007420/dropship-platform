import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const store = await prisma.store.findUnique({ where: { id } });
  if (!store) return Response.json({ error: "Store not found" }, { status: 404 });
  return Response.json(store);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const store = await prisma.store.update({
    where: { id },
    data: {
      name: body.name,
      url: body.url,
      niche: body.niche,
      shopDomain: body.shopDomain,
      status: body.status,
      brandColors: body.brandColors,
      logoUrl: body.logoUrl,
      tagline: body.tagline,
      fontHeading: body.fontHeading,
      fontBody: body.fontBody,
    },
  });
  return Response.json(store);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await prisma.store.delete({ where: { id } });
  return Response.json({ ok: true });
}
