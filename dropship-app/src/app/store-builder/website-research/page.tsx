"use client";

import { Suspense, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useToast } from "@/components/toast";

interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  domain: string;
  isShopify: boolean;
  platform?: string;
}

const SEARCH_TYPES = [
  { value: "stores", label: "All Stores", description: "Find any online store selling this product" },
  { value: "shopify", label: "Shopify Stores", description: "Only Shopify-powered stores" },
  { value: "landing", label: "Landing Pages", description: "Product landing pages with buy buttons" },
];

function WebsiteResearchContent() {
  const searchParams = useSearchParams();
  const storeId = searchParams.get("store");
  const { toast } = useToast();

  const [query, setQuery] = useState("");
  const [searchType, setSearchType] = useState("stores");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searchedQuery, setSearchedQuery] = useState("");
  const [noApiKey, setNoApiKey] = useState(false);

  // Load products for quick-fill
  const [products, setProducts] = useState<Array<{ id: number; title: string; images: Array<{ src: string }> }>>([]);

  useEffect(() => {
    if (!storeId) return;
    fetch(`/dropshipping/api/shopify/products?storeId=${storeId}`)
      .then((r) => (r.ok ? r.json() : []))
      .then(setProducts);
  }, [storeId]);

  async function handleSearch() {
    if (!query.trim()) return;
    setSearching(true);
    setNoApiKey(false);
    setResults([]);

    try {
      const res = await fetch("/dropshipping/api/website-research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim(), searchType }),
      });

      if (!res.ok) {
        const err = await res.json();
        if (err.error?.includes("No search API configured")) {
          setNoApiKey(true);
        } else {
          toast("error", err.error || "Search failed");
        }
        return;
      }

      const data = await res.json();
      setResults(data.results);
      setSearchedQuery(data.query);
    } catch {
      toast("error", "Network error");
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="p-6 max-w-5xl">
      <div className="mb-6">
        <h2 className="text-lg font-semibold">Website Research</h2>
        <p className="text-xs text-neutral-500">
          Find competitor stores selling similar products and analyze their approach
        </p>
      </div>

      {/* Search Form */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-5 mb-6">
        {/* Quick fill from products */}
        {products.length > 0 && (
          <div className="mb-4">
            <label className="block text-xs text-neutral-400 mb-2">Quick fill from your products</label>
            <div className="flex flex-wrap gap-2">
              {products.slice(0, 6).map((p) => (
                <button
                  key={p.id}
                  onClick={() => setQuery(p.title)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs bg-neutral-800 border border-neutral-700 hover:border-neutral-500 text-neutral-300 transition-colors"
                >
                  {p.images[0] && (
                    <img src={p.images[0].src} alt="" className="w-4 h-4 rounded object-cover" />
                  )}
                  <span className="truncate max-w-[150px]">{p.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Search input */}
        <div className="mb-4">
          <label className="block text-xs text-neutral-400 mb-1.5">
            Product name or keywords
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder="e.g. anti-aging face device, posture corrector, LED face mask"
              className="flex-1 bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2.5 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
            />
            <button
              onClick={handleSearch}
              disabled={searching || !query.trim()}
              className="bg-white text-black px-5 py-2.5 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
            >
              {searching ? "Searching..." : "Search"}
            </button>
          </div>
        </div>

        {/* Search type selector */}
        <div className="flex gap-2">
          {SEARCH_TYPES.map((type) => (
            <button
              key={type.value}
              onClick={() => setSearchType(type.value)}
              className={`px-3 py-2 rounded-md text-xs font-medium border transition-colors ${
                searchType === type.value
                  ? "border-blue-600 bg-blue-950/30 text-blue-300"
                  : "border-neutral-700 text-neutral-400 hover:border-neutral-600 hover:text-neutral-300"
              }`}
            >
              {type.label}
            </button>
          ))}
        </div>
      </div>

      {/* No API Key Message */}
      {noApiKey && (
        <div className="bg-yellow-950/30 border border-yellow-800 rounded-lg p-5 mb-6">
          <h3 className="text-sm font-medium text-yellow-300 mb-2">Search API not configured</h3>
          <p className="text-xs text-yellow-400/80 mb-3">
            Add one of these to your .env file to enable automated competitor search:
          </p>
          <div className="space-y-2 text-xs font-mono text-neutral-400">
            <p className="text-yellow-400/60">Option 1: Google Custom Search (free 100 queries/day)</p>
            <code className="block bg-neutral-900 rounded px-3 py-2">
              GOOGLE_SEARCH_API_KEY=your-key<br />
              GOOGLE_SEARCH_CX=your-search-engine-id
            </code>
            <p className="text-yellow-400/60 mt-2">Option 2: SerpAPI (100 free searches/month)</p>
            <code className="block bg-neutral-900 rounded px-3 py-2">
              SERPAPI_KEY=your-key
            </code>
          </div>
          <div className="mt-4 pt-3 border-t border-yellow-900/50">
            <p className="text-xs text-neutral-400 mb-2">Meanwhile, search manually:</p>
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(query + " online store shop buy -amazon -ebay")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-blue-400 hover:text-blue-300 underline"
            >
              Open Google search for &ldquo;{query}&rdquo; &rarr;
            </a>
          </div>
        </div>
      )}

      {/* Results */}
      {results.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-neutral-400 uppercase tracking-wide">
              Results ({results.length})
            </h3>
            {searchedQuery && (
              <span className="text-[11px] text-neutral-600 truncate max-w-[300px]">
                {searchedQuery}
              </span>
            )}
          </div>
          <div className="space-y-2">
            {results.map((result, i) => (
              <div
                key={i}
                className="bg-neutral-900 border border-neutral-800 rounded-lg p-4 hover:border-neutral-700 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <a
                        href={result.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-medium text-blue-400 hover:text-blue-300 truncate"
                      >
                        {result.title}
                      </a>
                    </div>
                    <p className="text-xs text-neutral-600 truncate mb-1.5">
                      {result.domain}
                    </p>
                    <p className="text-xs text-neutral-400 line-clamp-2">
                      {result.snippet}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    {result.platform && (
                      <span className={`text-[10px] px-2 py-0.5 rounded font-medium ${
                        result.platform === "Shopify"
                          ? "bg-green-900/30 text-green-400"
                          : "bg-neutral-800 text-neutral-400"
                      }`}>
                        {result.platform}
                      </span>
                    )}
                    <a
                      href={result.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-neutral-500 hover:text-neutral-300"
                    >
                      Visit &rarr;
                    </a>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(result.url);
                        toast("success", "URL copied");
                      }}
                      className="text-[11px] text-neutral-500 hover:text-neutral-300"
                    >
                      Copy URL
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty state after search */}
      {!searching && results.length === 0 && searchedQuery && !noApiKey && (
        <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-8 text-center">
          <p className="text-sm text-neutral-400">No competitor stores found.</p>
          <p className="text-xs text-neutral-600 mt-1">
            Try different keywords or a broader search type.
          </p>
        </div>
      )}
    </div>
  );
}

export default function WebsiteResearchPage() {
  return (
    <Suspense>
      <WebsiteResearchContent />
    </Suspense>
  );
}
