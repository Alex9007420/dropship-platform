import { NextRequest } from "next/server";

interface ScrapedProduct {
  name: string;
  url: string;
  imageUrl: string | null;
  price: string | null;
  handle: string;
}

export async function POST(request: NextRequest) {
  const { url } = await request.json();
  if (!url) {
    return Response.json({ error: "URL is required" }, { status: 400 });
  }

  try {
    // Normalize the base URL
    let baseUrl = url.trim().replace(/\/+$/, "");
    if (!baseUrl.startsWith("http")) baseUrl = `https://${baseUrl}`;
    const origin = new URL(baseUrl).origin;

    // Fetch products from Shopify public API
    const productsRes = await fetch(`${origin}/products.json?limit=250`, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      },
    });

    if (!productsRes.ok) {
      return Response.json(
        {
          error: "Could not fetch products. Make sure this is a Shopify store.",
        },
        { status: 422 }
      );
    }

    const data = await productsRes.json();
    const rawProducts = data.products || [];

    const products: ScrapedProduct[] = rawProducts.map(
      (p: {
        title: string;
        handle: string;
        images: Array<{ src: string }>;
        variants: Array<{ price: string }>;
      }) => ({
        name: p.title,
        handle: p.handle,
        url: `${origin}/products/${p.handle}`,
        imageUrl: p.images?.[0]?.src || null,
        price: p.variants?.[0]?.price || null,
      })
    );

    // Try to get the logo from the homepage meta tags
    let logoUrl: string | null = null;
    try {
      const homeRes = await fetch(origin, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
      });
      if (homeRes.ok) {
        const html = await homeRes.text();

        // Try og:image first (often the logo/brand image)
        const ogMatch = html.match(
          /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i
        ) ??
          html.match(
            /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i
          );
        if (ogMatch) {
          logoUrl = ogMatch[1];
        }

        // Fallback: look for a logo in the header/nav area
        if (!logoUrl) {
          const logoMatch = html.match(
            /<img[^>]+class=["'][^"']*logo[^"']*["'][^>]+src=["']([^"']+)["']/i
          );
          if (logoMatch) {
            logoUrl = logoMatch[1];
            if (logoUrl.startsWith("//")) logoUrl = `https:${logoUrl}`;
          }
        }

        // Fallback: apple-touch-icon or favicon
        if (!logoUrl) {
          const iconMatch = html.match(
            /<link[^>]+rel=["']apple-touch-icon["'][^>]+href=["']([^"']+)["']/i
          );
          if (iconMatch) {
            logoUrl = iconMatch[1];
            if (logoUrl.startsWith("/"))
              logoUrl = `${origin}${logoUrl}`;
            if (logoUrl.startsWith("//")) logoUrl = `https:${logoUrl}`;
          }
        }
      }
    } catch {
      // Logo fetch is best-effort
    }

    return Response.json({
      origin,
      logoUrl,
      products,
      productCount: products.length,
    });
  } catch {
    return Response.json(
      { error: "Failed to scrape store. Check the URL." },
      { status: 500 }
    );
  }
}
