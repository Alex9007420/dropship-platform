import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

export async function GET() {
  const stores = await prisma.store.findMany({
    orderBy: { createdAt: "desc" },
  });
  return Response.json(stores);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const store = await prisma.store.create({
    data: {
      name: body.name,
      url: body.url || "",
      niche: body.niche || "",
      shopDomain: body.shopDomain,
      status: body.status || "pre-launch",
      brandColors: body.brandColors,
      logoUrl: body.logoUrl,
      tagline: body.tagline,
      fontHeading: body.fontHeading,
      fontBody: body.fontBody,
    },
  });
  return Response.json(store, { status: 201 });
}
