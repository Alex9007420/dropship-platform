import { isConfigured, getShopDomainForStore } from "@/lib/shopify";
import { listThemes } from "@/lib/shopify-themes";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  if (!isConfigured()) {
    return Response.json({ error: "Shopify not configured" }, { status: 503 });
  }

  const storeId = request.nextUrl.searchParams.get("storeId");
  const shopDomain = await getShopDomainForStore(storeId);
  const themes = await listThemes(shopDomain);
  return Response.json(themes);
}
