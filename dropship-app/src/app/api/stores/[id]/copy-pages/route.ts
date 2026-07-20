import { prisma } from "@/lib/db";
import { isConfigured, getShopDomainForStore } from "@/lib/shopify";
import {
  getPublishedTheme,
  getAsset,
  putAsset,
} from "@/lib/shopify-themes";
import { NextRequest } from "next/server";

interface CopyRequest {
  sourceStoreId: string;
  copyProductPage: boolean;
  copyHomePage: boolean;
  adaptBranding: boolean;
}

function adaptBrandingInLiquid(
  liquid: string,
  sourceColors: Record<string, string>,
  targetColors: Record<string, string>
): string {
  let result = liquid;
  for (const [key, sourceVal] of Object.entries(sourceColors)) {
    const targetVal = targetColors[key];
    if (sourceVal && targetVal && sourceVal !== targetVal) {
      result = result.replaceAll(sourceVal, targetVal);
    }
  }
  return result;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (!isConfigured()) {
    return Response.json({ error: "Shopify not configured" }, { status: 503 });
  }

  const body: CopyRequest = await request.json();
  const { sourceStoreId, copyProductPage, copyHomePage, adaptBranding } = body;

  // Load both stores
  const [targetStore, sourceStore] = await Promise.all([
    prisma.store.findUnique({ where: { id } }),
    prisma.store.findUnique({ where: { id: sourceStoreId } }),
  ]);

  if (!targetStore || !sourceStore) {
    return Response.json({ error: "Store not found" }, { status: 404 });
  }

  const sourceShopDomain = await getShopDomainForStore(sourceStoreId);
  const targetShopDomain = await getShopDomainForStore(id);

  const sourceTheme = await getPublishedTheme(sourceShopDomain);
  const targetTheme = await getPublishedTheme(targetShopDomain);

  if (!sourceTheme || !targetTheme) {
    return Response.json(
      { error: "Published theme not found for one or both stores" },
      { status: 404 }
    );
  }

  // Parse branding colors for adaptation
  let sourceColors: Record<string, string> = {};
  let targetColors: Record<string, string> = {};
  if (adaptBranding) {
    try {
      sourceColors = JSON.parse(sourceStore.brandColors || "{}");
      targetColors = JSON.parse(targetStore.brandColors || "{}");
    } catch {}
  }

  const copied: string[] = [];

  // Template keys to copy
  const productKeys = [
    "sections/main-product.liquid",
    "sections/product-template.liquid",
    "templates/product.json",
    "templates/product.liquid",
  ];

  const homeKeys = [
    "sections/custom-home.liquid",
    "sections/main-index.liquid",
    "templates/index.json",
    "templates/index.liquid",
  ];

  const keysToCopy = [
    ...(copyProductPage ? productKeys : []),
    ...(copyHomePage ? homeKeys : []),
  ];

  for (const key of keysToCopy) {
    try {
      const asset = await getAsset(sourceShopDomain, sourceTheme.id, key);
      if (!asset.value) continue;

      let value = asset.value;
      if (adaptBranding) {
        value = adaptBrandingInLiquid(value, sourceColors, targetColors);
      }

      await putAsset(targetShopDomain, targetTheme.id, key, value);
      copied.push(key);
    } catch {
      // Skip assets that don't exist in source
    }
  }

  // Copy branding settings if adapting
  if (adaptBranding && sourceStore.brandColors && !targetStore.brandColors) {
    await prisma.store.update({
      where: { id },
      data: {
        fontHeading: sourceStore.fontHeading,
        fontBody: sourceStore.fontBody,
      },
    });
  }

  return Response.json({ ok: true, copied });
}
