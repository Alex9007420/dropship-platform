import * as cheerio from "cheerio";

export interface AliExpressProduct {
  title: string;
  description: string;
  images: string[];
  price: number | null;
  originalPrice: number | null;
  specs: Record<string, string>;
}

export function parseAliExpressUrl(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace("www.", "");
    if (!host.includes("aliexpress.com") && !host.includes("aliexpress.us")) {
      return null;
    }
    // Extract item ID from various URL patterns
    const match = u.pathname.match(/item\/(\d+)/);
    if (match) return match[1];
    // Try query param
    const productId = u.searchParams.get("productId");
    if (productId) return productId;
    return null;
  } catch {
    return null;
  }
}

export async function scrapeAliExpressProduct(
  url: string
): Promise<AliExpressProduct> {
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.5",
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch AliExpress page: ${res.status}`);
  }

  const html = await res.text();
  const $ = cheerio.load(html);

  // Try to extract data from script tags (AliExpress embeds JSON data)
  let title = "";
  let description = "";
  let images: string[] = [];
  let price: number | null = null;
  let originalPrice: number | null = null;
  const specs: Record<string, string> = {};

  // Try JSON-LD structured data
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const data = JSON.parse($(el).html() || "");
      if (data["@type"] === "Product" || data.name) {
        title = data.name || title;
        description = data.description || description;
        if (data.image) {
          images = Array.isArray(data.image) ? data.image : [data.image];
        }
        if (data.offers) {
          const offers = Array.isArray(data.offers)
            ? data.offers[0]
            : data.offers;
          price = offers?.price ? parseFloat(offers.price) : null;
        }
      }
    } catch {}
  });

  // Try window.runParams or similar data objects embedded in scripts
  $("script").each((_, el) => {
    const text = $(el).html() || "";

    // Look for data patterns
    const dataMatch = text.match(
      /window\.runParams\s*=\s*\{[\s\S]*?data\s*:\s*(\{[\s\S]*?\})\s*[,}]/
    );
    if (dataMatch) {
      try {
        const data = JSON.parse(dataMatch[1]);
        if (data.productInfoComponent?.subject) {
          title = data.productInfoComponent.subject;
        }
        if (data.imageModule?.imagePathList) {
          images = data.imageModule.imagePathList;
        }
        if (data.priceModule?.minAmount?.value) {
          price = parseFloat(data.priceModule.minAmount.value);
        }
      } catch {}
    }
  });

  // Fallback: extract from meta tags
  if (!title) {
    title =
      $('meta[property="og:title"]').attr("content") ||
      $("title").text() ||
      "";
    // Clean up title
    title = title.replace(/\s*[-|].*$/, "").trim();
  }

  if (!description) {
    description =
      $('meta[property="og:description"]').attr("content") ||
      $('meta[name="description"]').attr("content") ||
      "";
  }

  if (images.length === 0) {
    const ogImage = $('meta[property="og:image"]').attr("content");
    if (ogImage) images.push(ogImage);
  }

  // Clean up images - ensure HTTPS
  images = images.map((img) => {
    if (img.startsWith("//")) return `https:${img}`;
    return img;
  });

  return {
    title,
    description,
    images: images.slice(0, 10), // Max 10 images
    price,
    originalPrice,
    specs,
  };
}
