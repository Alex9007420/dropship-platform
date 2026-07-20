import { NextRequest } from "next/server";

interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  domain: string;
  isShopify: boolean;
  platform?: string;
}

// Detect e-commerce platform from HTML hints
function detectPlatform(snippet: string, url: string): string | undefined {
  const lower = (snippet + url).toLowerCase();
  if (lower.includes("shopify") || lower.includes("myshopify")) return "Shopify";
  if (lower.includes("woocommerce") || lower.includes("wordpress")) return "WooCommerce";
  if (lower.includes("bigcommerce")) return "BigCommerce";
  if (lower.includes("squarespace")) return "Squarespace";
  if (lower.includes("wix")) return "Wix";
  return undefined;
}

// Use Google Custom Search API if configured, else use SerpAPI, else return manual search links
async function searchGoogle(query: string): Promise<SearchResult[]> {
  const googleKey = process.env.GOOGLE_SEARCH_API_KEY;
  const googleCx = process.env.GOOGLE_SEARCH_CX;

  if (googleKey && googleCx) {
    const params = new URLSearchParams({
      key: googleKey,
      cx: googleCx,
      q: query,
      num: "10",
    });
    const res = await fetch(`https://www.googleapis.com/customsearch/v1?${params}`);
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error?.message || `Google Search error: ${res.status}`);
    }
    const data = await res.json();
    return (data.items || []).map((item: { title: string; link: string; snippet: string }) => {
      const domain = new URL(item.link).hostname.replace("www.", "");
      return {
        title: item.title,
        url: item.link,
        snippet: item.snippet || "",
        domain,
        isShopify: domain.includes("myshopify") || item.snippet?.toLowerCase().includes("shopify"),
        platform: detectPlatform(item.snippet || "", item.link),
      };
    });
  }

  // Fallback: use SerpAPI if configured
  const serpKey = process.env.SERPAPI_KEY;
  if (serpKey) {
    const params = new URLSearchParams({
      api_key: serpKey,
      q: query,
      num: "10",
      engine: "google",
    });
    const res = await fetch(`https://serpapi.com/search.json?${params}`);
    if (!res.ok) throw new Error(`SerpAPI error: ${res.status}`);
    const data = await res.json();
    return (data.organic_results || []).map((item: { title: string; link: string; snippet: string }) => {
      const domain = new URL(item.link).hostname.replace("www.", "");
      return {
        title: item.title,
        url: item.link,
        snippet: item.snippet || "",
        domain,
        isShopify: domain.includes("myshopify") || item.snippet?.toLowerCase().includes("shopify"),
        platform: detectPlatform(item.snippet || "", item.link),
      };
    });
  }

  throw new Error("No search API configured. Add GOOGLE_SEARCH_API_KEY + GOOGLE_SEARCH_CX, or SERPAPI_KEY to .env");
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { query, searchType } = body as { query: string; searchType: string };

  if (!query?.trim()) {
    return Response.json({ error: "Query is required" }, { status: 400 });
  }

  try {
    // Build targeted search queries based on type
    let searchQuery: string;
    switch (searchType) {
      case "shopify":
        searchQuery = `${query} site:myshopify.com OR "powered by shopify"`;
        break;
      case "stores":
        searchQuery = `${query} buy online shop store -amazon -ebay -aliexpress -walmart`;
        break;
      case "landing":
        searchQuery = `${query} "add to cart" OR "buy now" landing page shop`;
        break;
      default:
        searchQuery = `${query} online store shop buy -amazon -ebay -aliexpress`;
    }

    const results = await searchGoogle(searchQuery);

    // Filter to likely e-commerce sites
    const filtered = results.filter((r) => {
      const domainLower = r.domain.toLowerCase();
      // Exclude marketplaces and non-store results
      const excluded = ["amazon.", "ebay.", "aliexpress.", "walmart.", "etsy.", "alibaba.", "youtube.", "facebook.", "instagram.", "tiktok.", "reddit.", "wikipedia."];
      return !excluded.some((e) => domainLower.includes(e));
    });

    return Response.json({
      results: filtered,
      query: searchQuery,
      total: filtered.length,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Search failed";
    return Response.json({ error: message }, { status: 500 });
  }
}
