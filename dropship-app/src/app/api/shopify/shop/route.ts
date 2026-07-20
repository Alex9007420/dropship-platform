import { shopifyFetch, isConfigured, getShopDomainForStore } from "@/lib/shopify";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  if (!isConfigured()) {
    return Response.json(
      { error: "Shopify not configured. Add SHOPIFY_SHOP, SHOPIFY_CLIENT_ID, SHOPIFY_CLIENT_SECRET to .env" },
      { status: 503 }
    );
  }

  const storeId = request.nextUrl.searchParams.get("storeId");
  const shopDomain = await getShopDomainForStore(storeId);
  const data = await shopifyFetch<{ shop: unknown }>("/shop.json", {}, shopDomain);
  return Response.json(data.shop);
}
