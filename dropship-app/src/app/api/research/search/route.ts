import { NextRequest } from "next/server";

interface AdLibraryResult {
  id: string;
  pageName: string;
  pageId: string;
  snapshotUrl: string;
  startDate: string;
  isActive: boolean;
  platforms: string[];
  adText?: string;
}

export async function POST(request: NextRequest) {
  const { query, country = "DE" } = await request.json();

  if (!query || query.trim().length === 0) {
    return Response.json({ error: "Query is required" }, { status: 400 });
  }

  try {
    // Query the public Meta Ad Library search page
    // This is the same endpoint the website uses — no auth needed
    const searchUrl = new URL("https://www.facebook.com/ads/library/");
    searchUrl.searchParams.set("active_status", "active");
    searchUrl.searchParams.set("ad_type", "all");
    searchUrl.searchParams.set("country", country);
    searchUrl.searchParams.set("q", query.trim());
    searchUrl.searchParams.set("media_type", "all");

    // Since direct scraping of Meta's JS-rendered page is unreliable from server,
    // we return the search URL for the user to check manually, plus we try
    // a lightweight fetch to see if we can get any data
    const results: AdLibraryResult[] = [];

    // Try the Graph API endpoint (works for some queries without auth)
    const graphUrl = `https://graph.facebook.com/v25.0/ads_archive?search_terms=${encodeURIComponent(
      query
    )}&ad_reached_countries=["${country}"]&ad_active_status=ACTIVE&fields=page_name,ad_snapshot_url,ad_delivery_start_time,publisher_platforms,ad_creative_bodies&limit=25`;

    let graphWorked = false;
    const accessToken = process.env.META_GRAPH_API_TOKEN || process.env.META_AD_LIBRARY_TOKEN;

    if (accessToken) {
      try {
        const graphRes = await fetch(`${graphUrl}&access_token=${accessToken}`);
        if (graphRes.ok) {
          const graphData = await graphRes.json();
          if (graphData.data) {
            graphWorked = true;
            for (const ad of graphData.data) {
              results.push({
                id: ad.id || ad.ad_archive_id || "",
                pageName: ad.page_name || "Unknown",
                pageId: ad.page_id || "",
                snapshotUrl: ad.ad_snapshot_url || "",
                startDate: ad.ad_delivery_start_time || "",
                isActive: true,
                platforms: ad.publisher_platforms || [],
                adText: ad.ad_creative_bodies?.[0] || "",
              });
            }
          }
        }
      } catch {
        // Graph API failed, fall through
      }
    }

    return Response.json({
      query,
      country,
      resultCount: results.length,
      results,
      searchUrl: searchUrl.toString(),
      source: graphWorked ? "meta_graph_api" : "manual",
      hint: graphWorked
        ? undefined
        : "No META_AD_LIBRARY_TOKEN configured. Add one in Settings to enable automated search. For now, use the Ad Library link to research manually.",
    });
  } catch (error) {
    return Response.json(
      { error: "Search failed", details: String(error) },
      { status: 500 }
    );
  }
}
