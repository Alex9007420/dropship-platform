"use client";

import { useState } from "react";

interface SearchResult {
  id: string;
  pageName: string;
  snapshotUrl: string;
  startDate: string;
  platforms: string[];
  adText?: string;
}

interface SearchResponse {
  query: string;
  country: string;
  resultCount: number;
  results: SearchResult[];
  searchUrl: string;
  source: string;
  hint?: string;
}

const COUNTRIES = [
  { code: "DE", label: "Germany" },
  { code: "US", label: "United States" },
  { code: "GB", label: "United Kingdom" },
  { code: "FR", label: "France" },
  { code: "CH", label: "Switzerland" },
  { code: "AT", label: "Austria" },
  { code: "ALL", label: "All Countries" },
];

const SCORE_LABELS = [
  { key: "scoreTrend", label: "Trend Signal", hint: "TikTok views growing? Ads actively running?" },
  { key: "scoreMargin", label: "Margin", hint: "AliExpress × 3-5x = sell price. Net >30% after ads?" },
  { key: "scoreWow", label: "Wow Factor", hint: "Would someone stop scrolling for this?" },
  { key: "scoreCompetition", label: "Competition", hint: "<5 stores selling it? Not on Amazon top sellers?" },
  { key: "scoreShipping", label: "Shipping", hint: "ePacket or AliExpress Standard <3 weeks?" },
];

export default function ResearchPage() {
  const [query, setQuery] = useState("");
  const [country, setCountry] = useState("DE");
  const [searching, setSearching] = useState(false);
  const [searchResponse, setSearchResponse] = useState<SearchResponse | null>(null);

  // Product form
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState({
    name: "",
    niche: "",
    aliexpressUrl: "",
    cogs: "",
    sellPrice: "",
    scoreTrend: 3,
    scoreMargin: 3,
    scoreWow: 3,
    scoreCompetition: 3,
    scoreShipping: 3,
    notes: "",
  });

  const scoreTotal =
    form.scoreTrend + form.scoreMargin + form.scoreWow + form.scoreCompetition + form.scoreShipping;

  const margin =
    form.cogs && form.sellPrice
      ? Math.round(((parseFloat(form.sellPrice) - parseFloat(form.cogs)) / parseFloat(form.sellPrice)) * 100)
      : null;

  async function handleSearch() {
    if (!query.trim()) return;
    setSearching(true);
    setSearchResponse(null);
    try {
      const res = await fetch("/dropshipping/api/research/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim(), country }),
      });
      const data = await res.json();
      setSearchResponse(data);
    } catch {
      setSearchResponse(null);
    } finally {
      setSearching(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/dropshipping/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          margin,
        }),
      });
      if (res.ok) {
        setSaved(true);
        setTimeout(() => {
          setSaved(false);
          setShowForm(false);
          setForm({
            name: "",
            niche: "",
            aliexpressUrl: "",
            cogs: "",
            sellPrice: "",
            scoreTrend: 3,
            scoreMargin: 3,
            scoreWow: 3,
            scoreCompetition: 3,
            scoreShipping: 3,
            notes: "",
          });
        }, 2000);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-6 max-w-4xl">
      <h1 className="text-2xl font-bold mb-2">Product Research</h1>
      <p className="text-neutral-500 mb-6">
        Search the Meta Ad Library for active ads, then score and save winning products.
      </p>

      {/* Search Section */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-5 mb-6">
        <label className="block text-sm font-medium mb-2">Search Meta Ad Library</label>
        <div className="flex gap-2 mb-3">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder='e.g. "facelift device", "posture corrector", "pet grooming"'
            className="flex-1 bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
          />
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500"
          >
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
          <button
            onClick={handleSearch}
            disabled={searching || !query.trim()}
            className="bg-white text-black px-4 py-2 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {searching ? "Searching..." : "Search"}
          </button>
        </div>
      </div>

      {/* Search Results */}
      {searchResponse && (
        <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-5 mb-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-medium">
              Results for &quot;{searchResponse.query}&quot;
            </h2>
            <a
              href={searchResponse.searchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-blue-400 hover:text-blue-300"
            >
              Open in Ad Library &rarr;
            </a>
          </div>

          {searchResponse.hint && (
            <div className="bg-neutral-800 border border-neutral-700 rounded-md p-3 mb-4">
              <p className="text-xs text-neutral-400">{searchResponse.hint}</p>
            </div>
          )}

          {searchResponse.results.length > 0 ? (
            <div className="space-y-3">
              {searchResponse.results.map((ad) => (
                <div
                  key={ad.id}
                  className="bg-neutral-800 border border-neutral-700 rounded-md p-3"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium">{ad.pageName}</span>
                    <span className="text-xs text-neutral-500">
                      {ad.startDate ? `Since ${ad.startDate}` : "Active"}
                    </span>
                  </div>
                  {ad.adText && (
                    <p className="text-xs text-neutral-400 line-clamp-2 mb-2">
                      {ad.adText}
                    </p>
                  )}
                  <div className="flex items-center gap-3">
                    {ad.platforms.length > 0 && (
                      <span className="text-xs text-neutral-500">
                        {ad.platforms.join(", ")}
                      </span>
                    )}
                    {ad.snapshotUrl && (
                      <a
                        href={ad.snapshotUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-400 hover:text-blue-300"
                      >
                        View Ad
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-6">
              <p className="text-sm text-neutral-400 mb-3">
                Use the Ad Library link above to browse active ads for this search.
              </p>
              <p className="text-xs text-neutral-600">
                Look for ads running 2+ weeks (proof of spend = proof of profit)
              </p>
            </div>
          )}
        </div>
      )}

      {/* Add Product Button */}
      {!showForm && (
        <button
          onClick={() => setShowForm(true)}
          className="bg-neutral-800 border border-neutral-700 hover:border-neutral-600 rounded-lg px-4 py-3 text-sm transition-colors w-full text-left"
        >
          + Score &amp; save a product to the pipeline
        </button>
      )}

      {/* Product Scoring Form */}
      {showForm && (
        <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-medium">Score Product</h2>
            <button
              onClick={() => setShowForm(false)}
              className="text-xs text-neutral-500 hover:text-neutral-300"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-5">
            <div>
              <label className="block text-xs text-neutral-400 mb-1">Product Name *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Facelift Wand"
                className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1">Niche *</label>
              <input
                type="text"
                value={form.niche}
                onChange={(e) => setForm({ ...form, niche: e.target.value })}
                placeholder="e.g. Beauty / Skincare"
                className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs text-neutral-400 mb-1">AliExpress URL</label>
              <input
                type="text"
                value={form.aliexpressUrl}
                onChange={(e) => setForm({ ...form, aliexpressUrl: e.target.value })}
                placeholder="https://aliexpress.com/item/..."
                className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1">COGS (cost)</label>
              <input
                type="number"
                step="0.01"
                value={form.cogs}
                onChange={(e) => setForm({ ...form, cogs: e.target.value })}
                placeholder="e.g. 8.50"
                className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1">
                Sell Price
                {margin !== null && (
                  <span
                    className={`ml-2 ${
                      margin >= 30 ? "text-green-400" : margin >= 15 ? "text-yellow-400" : "text-red-400"
                    }`}
                  >
                    ({margin}% margin)
                  </span>
                )}
              </label>
              <input
                type="number"
                step="0.01"
                value={form.sellPrice}
                onChange={(e) => setForm({ ...form, sellPrice: e.target.value })}
                placeholder="e.g. 29.99"
                className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
              />
            </div>
          </div>

          {/* Scoring Sliders */}
          <div className="mb-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-medium text-neutral-400 uppercase tracking-wide">
                Scoring (each /5)
              </h3>
              <span
                className={`text-sm font-mono font-bold ${
                  scoreTotal >= 20
                    ? "text-green-400"
                    : scoreTotal >= 15
                    ? "text-yellow-400"
                    : "text-red-400"
                }`}
              >
                {scoreTotal}/25
                {scoreTotal >= 20 && " — Winner"}
                {scoreTotal >= 15 && scoreTotal < 20 && " — Maybe"}
                {scoreTotal < 15 && " — Skip"}
              </span>
            </div>

            <div className="space-y-3">
              {SCORE_LABELS.map(({ key, label, hint }) => (
                <div key={key} className="flex items-center gap-3">
                  <div className="w-32 shrink-0">
                    <p className="text-sm">{label}</p>
                    <p className="text-xs text-neutral-600">{hint}</p>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={form[key as keyof typeof form] as number}
                    onChange={(e) =>
                      setForm({ ...form, [key]: parseInt(e.target.value) })
                    }
                    className="flex-1 accent-white"
                  />
                  <span className="w-6 text-center text-sm font-mono">
                    {form[key as keyof typeof form]}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div className="mb-5">
            <label className="block text-xs text-neutral-400 mb-1">Notes</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Competitor links, validation observations, etc."
              rows={3}
              className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500 resize-none"
            />
          </div>

          {/* Save Button */}
          <button
            onClick={handleSave}
            disabled={saving || saved || !form.name || !form.niche}
            className={`w-full py-2.5 rounded-md text-sm font-medium transition-colors ${
              saved
                ? "bg-green-600 text-white"
                : "bg-white text-black hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed"
            }`}
          >
            {saved
              ? `Saved to Pipeline (${scoreTotal >= 20 ? "Validated" : "Research"})`
              : saving
              ? "Saving..."
              : `Save to Pipeline → ${scoreTotal >= 20 ? "Validated" : "Research"}`}
          </button>
        </div>
      )}
    </div>
  );
}
