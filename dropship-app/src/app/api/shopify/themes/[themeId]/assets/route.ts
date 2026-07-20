import { isConfigured, getShopDomainForStore } from "@/lib/shopify";
import { listAssets, getAsset, putAsset } from "@/lib/shopify-themes";
import { NextRequest } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ themeId: string }> }
) {
  if (!isConfigured()) {
    return Response.json({ error: "Shopify not configured" }, { status: 503 });
  }

  const { themeId } = await params;
  const storeId = request.nextUrl.searchParams.get("storeId");
  const key = request.nextUrl.searchParams.get("key");
  const shopDomain = await getShopDomainForStore(storeId);
  const tid = parseInt(themeId, 10);

  if (key) {
    const asset = await getAsset(shopDomain, tid, key);
    return Response.json(asset);
  }

  const assets = await listAssets(shopDomain, tid);
  return Response.json(assets);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ themeId: string }> }
) {
  if (!isConfigured()) {
    return Response.json({ error: "Shopify not configured" }, { status: 503 });
  }

  const { themeId } = await params;
  const storeId = request.nextUrl.searchParams.get("storeId");
  const shopDomain = await getShopDomainForStore(storeId);
  const tid = parseInt(themeId, 10);
  const body = await request.json();

  const asset = await putAsset(shopDomain, tid, body.key, body.value);
  return Response.json(asset);
}
