import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const config = await prisma.reviewWidgetConfig.findFirst({
    where: { storeId: id },
  });

  return Response.json(config);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();

  const existing = await prisma.reviewWidgetConfig.findFirst({
    where: { storeId: id },
  });

  if (existing) {
    const config = await prisma.reviewWidgetConfig.update({
      where: { id: existing.id },
      data: {
        layout: body.layout,
        showPhotos: body.showPhotos,
        showVerified: body.showVerified,
        showRatingFilter: body.showRatingFilter,
        maxDisplay: body.maxDisplay,
        headerText: body.headerText,
        customCss: body.customCss,
      },
    });
    return Response.json(config);
  }

  const config = await prisma.reviewWidgetConfig.create({
    data: {
      storeId: id,
      layout: body.layout ?? "list",
      showPhotos: body.showPhotos ?? true,
      showVerified: body.showVerified ?? true,
      showRatingFilter: body.showRatingFilter ?? true,
      maxDisplay: body.maxDisplay ?? 10,
      headerText: body.headerText ?? "Customer Reviews",
      customCss: body.customCss ?? null,
    },
  });

  return Response.json(config, { status: 201 });
}
