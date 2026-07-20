"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

interface CopyResult {
  ok: boolean;
  copied?: string[];
  sourceBranding?: {
    colors: string[];
    fonts: string[];
    title: string;
  };
  error?: string;
}

function CopyFromStoreContent() {
  const searchParams = useSearchParams();
  const storeId = searchParams.get("store");

  const [sourceUrl, setSourceUrl] = useState("");
  const [copyProductPage, setCopyProductPage] = useState(true);
  const [copyHomePage, setCopyHomePage] = useState(true);
  const [adaptBranding, setAdaptBranding] = useState(true);

  const [copying, setCopying] = useState(false);
  const [result, setResult] = useState<CopyResult | null>(null);

  async function handleCopy() {
    if (!storeId || !sourceUrl.trim()) return;
    setCopying(true);
    setResult(null);

    try {
      const res = await fetch(
        `/dropshipping/api/stores/${storeId}/copy-from-link`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sourceUrl: sourceUrl.trim(),
            copyProductPage,
            copyHomePage,
            adaptBranding,
          }),
        }
      );

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Copy failed");
      setResult({ ok: true, copied: data.copied, sourceBranding: data.sourceBranding });
    } catch (e) {
      setResult({
        ok: false,
        error: e instanceof Error ? e.message : "Copy failed",
      });
    } finally {
      setCopying(false);
    }
  }

  if (!storeId) {
    return (
      <div className="p-6 text-neutral-500 text-sm">
        Select a target store first.
      </div>
    );
  }

  return (
    <div className="p-6 max-w-2xl">
      <div className="mb-6">
        <h2 className="text-lg font-semibold">Copy from Store</h2>
        <p className="text-xs text-neutral-500">
          Paste any Shopify store URL to copy its page design with automatic branding adaptation
        </p>
      </div>

      {/* Source URL */}
      <section className="bg-neutral-900 border border-neutral-800 rounded-lg p-5 mb-4">
        <h3 className="text-sm font-medium mb-3">Source Store</h3>
        <input
          type="text"
          value={sourceUrl}
          onChange={(e) => setSourceUrl(e.target.value)}
          placeholder="https://example-store.myshopify.com or https://example-store.com"
          className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
        />
        <p className="text-[10px] text-neutral-600 mt-1.5">
          Works with any public Shopify store. The storefront HTML will be scraped and adapted.
        </p>
      </section>

      {/* What to Copy */}
      <section className="bg-neutral-900 border border-neutral-800 rounded-lg p-5 mb-4">
        <h3 className="text-sm font-medium mb-3">What to Copy</h3>
        <div className="space-y-2">
          <label className="flex items-center gap-3 p-3 rounded-lg border border-neutral-700 cursor-pointer hover:border-neutral-600 transition-colors">
            <input
              type="checkbox"
              checked={copyProductPage}
              onChange={(e) => setCopyProductPage(e.target.checked)}
              className="rounded border-neutral-600 bg-neutral-800"
            />
            <div>
              <p className="text-sm font-medium">Product Page</p>
              <p className="text-xs text-neutral-500">
                Copies the product page layout and sections
              </p>
            </div>
          </label>
          <label className="flex items-center gap-3 p-3 rounded-lg border border-neutral-700 cursor-pointer hover:border-neutral-600 transition-colors">
            <input
              type="checkbox"
              checked={copyHomePage}
              onChange={(e) => setCopyHomePage(e.target.checked)}
              className="rounded border-neutral-600 bg-neutral-800"
            />
            <div>
              <p className="text-sm font-medium">Home Page</p>
              <p className="text-xs text-neutral-500">
                Copies the homepage structure and content
              </p>
            </div>
          </label>
        </div>
      </section>

      {/* Auto-adapt Branding */}
      <section className="bg-neutral-900 border border-neutral-800 rounded-lg p-5 mb-4">
        <label className="flex items-center justify-between cursor-pointer">
          <div>
            <h3 className="text-sm font-medium">Auto-adapt Branding</h3>
            <p className="text-xs text-neutral-500">
              Replace source store colors with your brand colors
            </p>
          </div>
          <input
            type="checkbox"
            checked={adaptBranding}
            onChange={(e) => setAdaptBranding(e.target.checked)}
            className="rounded border-neutral-600 bg-neutral-800"
          />
        </label>
      </section>

      {/* Result */}
      {result && (
        <div
          className={`rounded-md px-3 py-2 mb-4 ${
            result.ok
              ? "bg-green-900/20 border border-green-800"
              : "bg-red-900/20 border border-red-800"
          }`}
        >
          {result.ok ? (
            <div>
              <p className="text-xs text-green-400">Copied successfully!</p>
              {result.copied && result.copied.length > 0 && (
                <p className="text-[10px] text-green-600 mt-1">
                  Files: {result.copied.join(", ")}
                </p>
              )}
              {result.sourceBranding && (
                <div className="mt-2">
                  {result.sourceBranding.title && (
                    <p className="text-[10px] text-neutral-400">
                      Source: {result.sourceBranding.title}
                    </p>
                  )}
                  {result.sourceBranding.colors.length > 0 && (
                    <div className="flex gap-1 mt-1">
                      {result.sourceBranding.colors.slice(0, 8).map((c, i) => (
                        <div
                          key={i}
                          className="w-4 h-4 rounded border border-neutral-700"
                          style={{ backgroundColor: c }}
                          title={c}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-red-400">{result.error}</p>
          )}
        </div>
      )}

      {/* Copy Button */}
      <button
        onClick={handleCopy}
        disabled={copying || !sourceUrl.trim() || (!copyProductPage && !copyHomePage)}
        className="w-full bg-white text-black py-2.5 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {copying ? "Copying..." : "Copy from Store"}
      </button>
    </div>
  );
}

export default function CopyFromStorePage() {
  return (
    <Suspense>
      <CopyFromStoreContent />
    </Suspense>
  );
}
