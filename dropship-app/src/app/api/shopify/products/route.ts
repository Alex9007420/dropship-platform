import { shopifyFetch, isConfigured, getShopDomainForStore } from "@/lib/shopify";
import { NextRequest } from "next/server";

interface ShopifyProduct {
  id: number;
  title: string;
  body_html: string;
  vendor: string;
  product_type: string;
  status: string;
  variants: Array<{
    id: number;
    price: string;
    compare_at_price: string | null;
    inventory_quantity: number;
  }>;
  images: Array<{ id: number; src: string }>;
  handle: string;
}

export async function GET(request: NextRequest) {
  if (!isConfigured()) {
    return Response.json({ error: "Shopify not configured" }, { status: 503 });
  }

  const storeId = request.nextUrl.searchParams.get("storeId");
  const shopDomain = await getShopDomainForStore(storeId);
  const data = await shopifyFetch<{ products: ShopifyProduct[] }>(
    "/products.json?limit=50",
    {},
    shopDomain
  );
  return Response.json(data.products);
}

export async function POST(request: NextRequest) {
  if (!isConfigured()) {
    return Response.json({ error: "Shopify not configured" }, { status: 503 });
  }

  const storeId = request.nextUrl.searchParams.get("storeId");
  const shopDomain = await getShopDomainForStore(storeId);
  const body = await request.json();

  const productPayload = {
    product: {
      title: body.title,
      body_html: body.description || "",
      vendor: body.vendor || "Gentlemuse",
      product_type: body.productType || "",
      status: body.status || "draft",
      variants: [
        {
          price: body.price || "0.00",
          compare_at_price: body.compareAtPrice || null,
          inventory_management: "shopify",
          inventory_quantity: body.inventoryQuantity ?? 100,
        },
      ],
      images: body.imageUrls
        ? body.imageUrls.map((src: string) => ({ src }))
        : [],
    },
  };

  const data = await shopifyFetch<{ product: ShopifyProduct }>(
    "/products.json",
    {
      method: "POST",
      body: JSON.stringify(productPayload),
    },
    shopDomain
  );

  return Response.json(data.product, { status: 201 });
}
