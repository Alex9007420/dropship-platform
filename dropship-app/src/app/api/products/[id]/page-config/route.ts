import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const config = await prisma.productPageConfig.findUnique({
    where: { productId: id },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      funnelSections: { orderBy: { sortOrder: "asc" } },
    },
  });

  if (!config) {
    return Response.json(null);
  }

  return Response.json(config);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();

  const config = await prisma.productPageConfig.upsert({
    where: { productId: id },
    create: {
      productId: id,
      galleryStyle: body.galleryStyle ?? "carousel",
      showTrustBadges: body.showTrustBadges ?? true,
      trustBadgeText:
        body.trustBadgeText ??
        "Free Shipping | 30-Day Returns | Secure Checkout",
      stickyAddToCart: body.stickyAddToCart ?? true,
      showComparePrice: body.showComparePrice ?? true,
      customCss: body.customCss ?? null,
      shopifyProductId: body.shopifyProductId ?? null,
    },
    update: {
      galleryStyle: body.galleryStyle,
      showTrustBadges: body.showTrustBadges,
      trustBadgeText: body.trustBadgeText,
      stickyAddToCart: body.stickyAddToCart,
      showComparePrice: body.showComparePrice,
      customCss: body.customCss,
      shopifyProductId: body.shopifyProductId,
    },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      funnelSections: { orderBy: { sortOrder: "asc" } },
    },
  });

  return Response.json(config);
}
