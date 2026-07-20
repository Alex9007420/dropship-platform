import { prisma } from "@/lib/db";
import {
  parseAliExpressUrl,
  scrapeAliExpressProduct,
} from "@/lib/aliexpress";
import {
  shopifyFetch,
  isConfigured,
  getShopDomainForStore,
} from "@/lib/shopify";
import { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { url, storeId } = body;

  if (!url) {
    return Response.json({ error: "url is required" }, { status: 400 });
  }

  const itemId = parseAliExpressUrl(url);
  if (!itemId) {
    return Response.json(
      { error: "Invalid AliExpress URL" },
      { status: 400 }
    );
  }

  try {
    // Scrape product data
    const aliProduct = await scrapeAliExpressProduct(url);

    if (!aliProduct.title) {
      return Response.json(
        {
          error:
            "Could not extract product data. AliExpress may be blocking the request. Try pasting the product details manually.",
        },
        { status: 422 }
      );
    }

    // Determine store info
    const store = storeId
      ? await prisma.store.findUnique({ where: { id: storeId } })
      : null;

    // Create local Product record
    const product = await prisma.product.create({
      data: {
        name: aliProduct.title,
        niche: store?.niche || "",
        stage: "store-live",
        aliexpressUrl: url,
        cogs: aliProduct.price,
        sellPrice: aliProduct.price ? aliProduct.price * 3 : null, // 3x markup default
        margin: aliProduct.price ? aliProduct.price * 2 : null,
        storeId: storeId || null,
      },
    });

    // Create Shopify product if configured
    let shopifyProductId: string | null = null;
    if (isConfigured() && storeId) {
      try {
        const shopDomain = await getShopDomainForStore(storeId);
        const shopifyProduct = await shopifyFetch<{
          product: { id: number };
        }>(
          "/products.json",
          {
            method: "POST",
            body: JSON.stringify({
              product: {
                title: aliProduct.title,
                body_html: aliProduct.description || "",
                status: "draft",
                variants: [
                  {
                    price: aliProduct.price
                      ? (aliProduct.price * 3).toFixed(2)
                      : "0.00",
                    compare_at_price: aliProduct.price
                      ? (aliProduct.price * 4).toFixed(2)
                      : null,
                    inventory_management: "shopify",
                    inventory_quantity: 100,
                  },
                ],
                images: aliProduct.images
                  .slice(0, 5)
                  .map((src) => ({ src })),
              },
            }),
          },
          shopDomain
        );
        shopifyProductId = String(shopifyProduct.product.id);
      } catch {
        // Continue without Shopify product creation
      }
    }

    // Update product with Shopify ID
    if (shopifyProductId) {
      await prisma.product.update({
        where: { id: product.id },
        data: { shopifyProductId },
      });
    }

    // Create ProductPageConfig with images
    const pageConfig = await prisma.productPageConfig.create({
      data: {
        productId: product.id,
        shopifyProductId,
        images: {
          create: aliProduct.images.slice(0, 5).map((imageUrl, i) => ({
            imageUrl,
            sortOrder: i,
          })),
        },
        funnelSections: {
          create: [
            { title: "", copyText: "", sortOrder: 0 },
            { title: "", copyText: "", sortOrder: 1 },
            { title: "", copyText: "", sortOrder: 2 },
          ],
        },
      },
      include: {
        images: true,
        funnelSections: true,
      },
    });

    return Response.json(
      {
        product: { ...product, shopifyProductId },
        pageConfig,
        aliProduct,
      },
      { status: 201 }
    );
  } catch (e) {
    return Response.json(
      {
        error: e instanceof Error ? e.message : "Import failed",
      },
      { status: 500 }
    );
  }
}
