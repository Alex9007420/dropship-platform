"use client";

import { useState, useEffect, useRef, useCallback } from "react";

interface ProductRef {
  id: string;
  name: string;
  niche: string;
}

interface ScrapedProduct {
  name: string;
  url: string;
  imageUrl: string | null;
  price: string | null;
  handle: string;
}

interface Competitor {
  id: string;
  type: string;
  name: string;
  url: string | null;
  imageUrls: string | null;
  notes: string | null;
  adCopy: string | null;
  platform: string | null;
  adFormat: string | null;
  price: number | null;
  logoUrl: string | null;
  scrapedProducts: string | null;
  products: ProductRef[];
  createdAt: string;
  updatedAt: string;
}

const TYPES = [
  { key: "ad", label: "Ad", color: "bg-purple-900/40 text-purple-400" },
  { key: "store", label: "Store", color: "bg-green-900/40 text-green-400" },
  { key: "product", label: "Product", color: "bg-blue-900/40 text-blue-400" },
];

function parseImages(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseScrapedProducts(raw: string | null): ScrapedProduct[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function CompetitorsPage() {
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [products, setProducts] = useState<ProductRef[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Competitor | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [pickingType, setPickingType] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [scraping, setScraping] = useState(false);
  const [scrapeError, setScrapeError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<string>("all");
  const [search, setSearch] = useState("");

  // Edit form
  const [editType, setEditType] = useState("ad");
  const [editName, setEditName] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [editImages, setEditImages] = useState<string[]>([]);
  const [editNotes, setEditNotes] = useState("");
  const [editAdCopy, setEditAdCopy] = useState("");
  const [editPlatform, setEditPlatform] = useState("");
  const [editAdFormat, setEditAdFormat] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editProductIds, setEditProductIds] = useState<string[]>([]);
  const [editLogoUrl, setEditLogoUrl] = useState<string | null>(null);
  const [editScrapedProducts, setEditScrapedProducts] = useState<
    ScrapedProduct[]
  >([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [compRes, prodRes] = await Promise.all([
        fetch("/dropshipping/api/competitors"),
        fetch("/dropshipping/api/products"),
      ]);
      const comps = await compRes.json();
      setCompetitors(Array.isArray(comps) ? comps : []);
      const prods = await prodRes.json();
      setProducts(Array.isArray(prods) ? prods : []);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }

  function resetForm() {
    setEditType("ad");
    setEditName("");
    setEditUrl("");
    setEditImages([]);
    setEditNotes("");
    setEditAdCopy("");
    setEditPlatform("");
    setEditAdFormat("");
    setEditPrice("");
    setEditProductIds([]);
    setEditLogoUrl(null);
    setEditScrapedProducts([]);
    setScrapeError(null);
  }

  function selectCompetitor(c: Competitor) {
    setIsCreating(false);
    setPickingType(false);
    setSelected(c);
    setEditType(c.type);
    setEditName(c.name);
    setEditUrl(c.url ?? "");
    setEditImages(parseImages(c.imageUrls));
    setEditNotes(c.notes ?? "");
    setEditAdCopy(c.adCopy ?? "");
    setEditPlatform(c.platform ?? "");
    setEditAdFormat(c.adFormat ?? "");
    setEditPrice(c.price?.toString() ?? "");
    setEditProductIds(c.products.map((p) => p.id));
    setEditLogoUrl(c.logoUrl);
    setEditScrapedProducts(parseScrapedProducts(c.scrapedProducts));
    setScrapeError(null);
  }

  function startCreating(type: string) {
    setSelected(null);
    setPickingType(false);
    setIsCreating(true);
    resetForm();
    setEditType(type);
  }

  // ── Store scraping ──
  async function handleScrape() {
    if (!editUrl.trim()) return;
    setScraping(true);
    setScrapeError(null);
    try {
      const res = await fetch("/dropshipping/api/competitors/scrape-store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: editUrl.trim() }),
      });
      if (!res.ok) {
        const err = await res.json();
        setScrapeError(err.error || "Scrape failed");
        return;
      }
      const data = await res.json();
      setEditLogoUrl(data.logoUrl || null);
      setEditScrapedProducts(data.products || []);
      // Auto-fill name from domain if empty
      if (!editName && data.origin) {
        const domain = new URL(data.origin).hostname.replace("www.", "");
        setEditName(domain);
      }
    } catch {
      setScrapeError("Failed to scrape store");
    } finally {
      setScraping(false);
    }
  }

  // ── Image upload ──
  const uploadFile = useCallback(
    async (file: File): Promise<string | null> => {
      const formData = new FormData();
      formData.append("file", file);
      try {
        const res = await fetch("/dropshipping/api/uploads", {
          method: "POST",
          body: formData,
        });
        if (!res.ok) return null;
        const data = await res.json();
        return data.url as string;
      } catch {
        return null;
      }
    },
    []
  );

  async function handleFiles(files: FileList | File[]) {
    const imageFiles = Array.from(files).filter((f) =>
      f.type.startsWith("image/")
    );
    if (imageFiles.length === 0) return;
    setUploading(true);
    const urls: string[] = [];
    for (const file of imageFiles) {
      const url = await uploadFile(file);
      if (url) urls.push(url);
    }
    if (urls.length > 0) setEditImages((prev) => [...prev, ...urls]);
    setUploading(false);
  }

  // Paste handler
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      if (!selected && !isCreating) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const items = e.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          const file = items[i].getAsFile();
          if (file) imageFiles.push(file);
        }
      }
      if (imageFiles.length > 0) {
        e.preventDefault();
        handleFiles(imageFiles);
      }
    }
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [selected, isCreating, uploadFile]);

  function removeImage(index: number) {
    setEditImages((prev) => prev.filter((_, i) => i !== index));
  }

  // ── Save ──
  async function handleSave() {
    if (!editName) return;
    setSaving(true);

    const payload = {
      type: editType,
      name: editName,
      url: editUrl || null,
      imageUrls: editImages.length ? JSON.stringify(editImages) : null,
      notes: editNotes || null,
      adCopy: editAdCopy || null,
      platform: editPlatform || null,
      adFormat: editAdFormat || null,
      price: editPrice || null,
      productIds: editProductIds,
      logoUrl: editLogoUrl || null,
      scrapedProducts: editScrapedProducts.length
        ? JSON.stringify(editScrapedProducts)
        : null,
    };

    try {
      if (isCreating) {
        const res = await fetch("/dropshipping/api/competitors", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const created = await res.json();
          setCompetitors((prev) => [created, ...prev]);
          setIsCreating(false);
          selectCompetitor(created);
        }
      } else if (selected) {
        const res = await fetch(
          `/dropshipping/api/competitors/${selected.id}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );
        if (res.ok) {
          const updated = await res.json();
          setCompetitors((prev) =>
            prev.map((c) => (c.id === updated.id ? updated : c))
          );
          setSelected(updated);
        }
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!selected || !confirm("Delete this competitor entry?")) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/dropshipping/api/competitors/${selected.id}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setCompetitors((prev) => prev.filter((c) => c.id !== selected.id));
        setSelected(null);
      }
    } finally {
      setDeleting(false);
    }
  }

  const filtered = competitors.filter((c) => {
    if (filterType !== "all" && c.type !== filterType) return false;
    if (
      search &&
      !c.name.toLowerCase().includes(search.toLowerCase()) &&
      !(c.url ?? "").toLowerCase().includes(search.toLowerCase())
    )
      return false;
    return true;
  });

  const panelOpen = selected !== null || isCreating || pickingType;

  if (loading) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-bold mb-2">Competitors</h1>
        <div className="flex items-center gap-2 text-neutral-500 text-sm">
          <svg
            className="w-4 h-4 animate-spin"
            viewBox="0 0 24 24"
            fill="none"
          >
            <circle
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="3"
              className="opacity-20"
            />
            <path
              d="M12 2a10 10 0 0 1 10 10"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
          Loading...
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full">
      {/* Left: List */}
      <div className="flex-1 min-w-0 p-6 overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold">Competitors</h1>
            <p className="text-neutral-500 text-sm">
              Track competitor ads, stores, and products.
            </p>
          </div>
          <button
            onClick={() => {
              setSelected(null);
              setIsCreating(false);
              setPickingType(true);
              resetForm();
            }}
            className="text-sm bg-white text-black px-4 py-2 rounded-md font-medium hover:bg-neutral-200 transition-colors"
          >
            + New
          </button>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 mb-4">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search..."
            className="flex-1 max-w-xs bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-600"
          />
          <div className="flex rounded-md overflow-hidden border border-neutral-800">
            {[{ key: "all", label: "All" }, ...TYPES].map((t) => (
              <button
                key={t.key}
                onClick={() => setFilterType(t.key)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                  filterType === t.key
                    ? "bg-neutral-700 text-white"
                    : "bg-neutral-900 text-neutral-400 hover:text-white"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-neutral-500">
            {filtered.length} item{filtered.length !== 1 && "s"}
          </span>
        </div>

        {/* List */}
        {filtered.length === 0 ? (
          <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-8 text-center">
            <p className="text-sm text-neutral-400">
              No competitors tracked yet.
            </p>
            <p className="text-xs text-neutral-600 mt-1">
              Click &quot;+ New&quot; to add a competitor ad, store, or product.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((comp) => {
              const typeInfo = TYPES.find((t) => t.key === comp.type);
              const isSelected = selected?.id === comp.id;
              const images = parseImages(comp.imageUrls);
              const scraped = parseScrapedProducts(comp.scrapedProducts);

              return (
                <button
                  key={comp.id}
                  onClick={() => selectCompetitor(comp)}
                  className={`w-full text-left bg-neutral-900 border rounded-lg p-4 flex items-center gap-4 transition-colors ${
                    isSelected
                      ? "border-white/30 bg-neutral-800/50"
                      : "border-neutral-800 hover:border-neutral-700"
                  }`}
                >
                  {/* Logo for stores, image for others */}
                  {comp.type === "store" && comp.logoUrl ? (
                    <img
                      src={comp.logoUrl}
                      alt={comp.name}
                      className="w-12 h-12 rounded-md object-contain bg-white shrink-0"
                    />
                  ) : images.length > 0 ? (
                    <img
                      src={images[0]}
                      alt={comp.name}
                      className="w-12 h-12 rounded-md object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-md bg-neutral-800 flex items-center justify-center text-neutral-600 text-lg shrink-0">
                      {comp.type === "ad"
                        ? "📢"
                        : comp.type === "store"
                        ? "🏪"
                        : "📦"}
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{comp.name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      {comp.url && (
                        <span className="text-xs text-neutral-500 truncate max-w-[200px]">
                          {comp.url
                            .replace(/^https?:\/\//, "")
                            .split("/")[0]}
                        </span>
                      )}
                      {comp.type === "store" && scraped.length > 0 && (
                        <span className="text-xs text-neutral-600">
                          {scraped.length} products
                        </span>
                      )}
                      {comp.products.length > 0 && (
                        <span className="text-xs text-neutral-600 truncate max-w-[150px]">
                          vs {comp.products.map((p) => p.name).join(", ")}
                        </span>
                      )}
                    </div>
                    {comp.type === "store" && scraped.length > 0 && (
                      <div className="flex items-center gap-1.5 mt-2">
                        {scraped.slice(0, 6).map((sp, i) =>
                          sp.imageUrl ? (
                            <img
                              key={i}
                              src={sp.imageUrl}
                              alt={sp.name}
                              className="w-9 h-9 rounded object-cover border border-neutral-800"
                            />
                          ) : (
                            <div
                              key={i}
                              className="w-9 h-9 rounded bg-neutral-800 border border-neutral-700 flex items-center justify-center text-neutral-600 text-[10px]"
                            >
                              ?
                            </div>
                          )
                        )}
                        {scraped.length > 6 && (
                          <span className="text-[10px] text-neutral-600 ml-0.5">
                            +{scraped.length - 6}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {comp.type === "product" && comp.price != null && (
                    <span className="text-xs font-mono text-neutral-400">
                      ${comp.price.toFixed(2)}
                    </span>
                  )}

                  {comp.type === "ad" && comp.platform && (
                    <span className="text-xs text-neutral-500 capitalize">
                      {comp.platform}
                    </span>
                  )}

                  {typeInfo && (
                    <span
                      className={`text-xs px-2 py-1 rounded shrink-0 ${typeInfo.color}`}
                    >
                      {typeInfo.label}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Detail panel */}
      {panelOpen && (
        <div className="w-[420px] shrink-0 border-l border-neutral-800 bg-neutral-950 p-6 overflow-y-auto">
          {/* Type picker for new entries */}
          {pickingType && (
            <>
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-lg font-bold">New Competitor</h2>
                <button
                  onClick={() => setPickingType(false)}
                  className="text-xs text-neutral-500 hover:text-neutral-300"
                >
                  Close
                </button>
              </div>
              <p className="text-sm text-neutral-400 mb-4">
                What are you tracking?
              </p>
              <div className="space-y-2">
                <button
                  onClick={() => startCreating("ad")}
                  className="w-full text-left bg-neutral-900 border border-neutral-800 hover:border-purple-800 rounded-lg p-4 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">📢</span>
                    <div>
                      <p className="text-sm font-medium">Competitor Ad</p>
                      <p className="text-xs text-neutral-500">
                        Save ad screenshots, copy, platform info
                      </p>
                    </div>
                  </div>
                </button>
                <button
                  onClick={() => startCreating("store")}
                  className="w-full text-left bg-neutral-900 border border-neutral-800 hover:border-green-800 rounded-lg p-4 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">🏪</span>
                    <div>
                      <p className="text-sm font-medium">Competitor Store</p>
                      <p className="text-xs text-neutral-500">
                        Auto-scrape products, logo, and pricing
                      </p>
                    </div>
                  </div>
                </button>
                <button
                  onClick={() => startCreating("product")}
                  className="w-full text-left bg-neutral-900 border border-neutral-800 hover:border-blue-800 rounded-lg p-4 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">📦</span>
                    <div>
                      <p className="text-sm font-medium">Competitor Product</p>
                      <p className="text-xs text-neutral-500">
                        Track a competing product listing and pricing
                      </p>
                    </div>
                  </div>
                </button>
              </div>
            </>
          )}

          {/* Edit / Create form */}
          {(selected || isCreating) && !pickingType && (
            <>
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2">
                  {editLogoUrl && editType === "store" && (
                    <img
                      src={editLogoUrl}
                      alt="Logo"
                      className="w-8 h-8 rounded object-contain bg-white"
                    />
                  )}
                  <h2 className="text-lg font-bold">
                    {isCreating ? "New" : "Edit"}{" "}
                    {TYPES.find((t) => t.key === editType)?.label}
                  </h2>
                  {(() => {
                    const t = TYPES.find((t) => t.key === editType);
                    return t ? (
                      <span
                        className={`text-xs px-2 py-0.5 rounded ${t.color}`}
                      >
                        {t.label}
                      </span>
                    ) : null;
                  })()}
                </div>
                <button
                  onClick={() => {
                    setSelected(null);
                    setIsCreating(false);
                  }}
                  className="text-xs text-neutral-500 hover:text-neutral-300"
                >
                  Close
                </button>
              </div>

              <div className="space-y-4">
                {/* Name */}
                <div>
                  <label className="block text-xs text-neutral-400 mb-1">
                    Name *
                  </label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder={
                      editType === "ad"
                        ? "e.g. FaceLift Pro - Facebook Ad"
                        : editType === "store"
                        ? "e.g. GlowSkinShop.com"
                        : "e.g. Competitor Facelift Device"
                    }
                    className="w-full bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-600"
                  />
                </div>

                {/* URL — with scrape button for stores */}
                <div>
                  <label className="block text-xs text-neutral-400 mb-1">
                    {editType === "ad"
                      ? "Ad URL"
                      : editType === "store"
                      ? "Store URL"
                      : "Product URL"}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={editUrl}
                      onChange={(e) => setEditUrl(e.target.value)}
                      placeholder={
                        editType === "ad"
                          ? "https://facebook.com/ads/library/..."
                          : editType === "store"
                          ? "https://competitorstore.com"
                          : "https://competitorstore.com/products/..."
                      }
                      className="flex-1 bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-600"
                    />
                    {editType === "store" && (
                      <button
                        onClick={handleScrape}
                        disabled={scraping || !editUrl.trim()}
                        className="px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-md text-xs font-medium text-neutral-300 hover:text-white hover:border-neutral-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
                      >
                        {scraping ? "Scraping..." : "Scrape"}
                      </button>
                    )}
                  </div>
                  {scrapeError && (
                    <p className="text-xs text-red-400 mt-1">{scrapeError}</p>
                  )}
                  {editType === "store" &&
                    !scraping &&
                    editScrapedProducts.length === 0 &&
                    editUrl.trim() && (
                      <p className="text-xs text-neutral-600 mt-1">
                        Click Scrape to pull products and logo from this store
                      </p>
                    )}
                </div>

                {/* Ad-specific fields */}
                {editType === "ad" && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-neutral-400 mb-1">
                          Platform
                        </label>
                        <select
                          value={editPlatform}
                          onChange={(e) => setEditPlatform(e.target.value)}
                          className="w-full bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-600"
                        >
                          <option value="">Select...</option>
                          <option value="meta">Meta (FB/IG)</option>
                          <option value="tiktok">TikTok</option>
                          <option value="google">Google</option>
                          <option value="other">Other</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-neutral-400 mb-1">
                          Ad Format
                        </label>
                        <select
                          value={editAdFormat}
                          onChange={(e) => setEditAdFormat(e.target.value)}
                          className="w-full bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-600"
                        >
                          <option value="">Select...</option>
                          <option value="video">Video</option>
                          <option value="static">Static Image</option>
                          <option value="carousel">Carousel</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-neutral-400 mb-1">
                        Ad Copy
                      </label>
                      <textarea
                        value={editAdCopy}
                        onChange={(e) => setEditAdCopy(e.target.value)}
                        placeholder="Paste the ad text/copy here..."
                        rows={4}
                        className="w-full bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-600 resize-none"
                      />
                    </div>
                  </>
                )}

                {/* Product-specific fields */}
                {editType === "product" && (
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">
                      Price
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      placeholder="29.99"
                      className="w-full bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-600"
                    />
                  </div>
                )}

                {/* ── Scraped store products ── */}
                {editType === "store" && editScrapedProducts.length > 0 && (
                  <div>
                    <label className="block text-xs text-neutral-400 mb-2">
                      Store Products ({editScrapedProducts.length})
                    </label>
                    <div className="grid grid-cols-3 gap-2 max-h-[320px] overflow-y-auto">
                      {editScrapedProducts.map((sp, i) => (
                        <a
                          key={i}
                          href={sp.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group bg-neutral-900 border border-neutral-800 rounded-md overflow-hidden hover:border-neutral-600 transition-colors"
                        >
                          {sp.imageUrl ? (
                            <img
                              src={sp.imageUrl}
                              alt={sp.name}
                              className="w-full aspect-square object-cover"
                            />
                          ) : (
                            <div className="w-full aspect-square bg-neutral-800 flex items-center justify-center text-neutral-600 text-xs">
                              No img
                            </div>
                          )}
                          <div className="p-1.5">
                            <p className="text-xs text-neutral-300 truncate group-hover:text-white">
                              {sp.name}
                            </p>
                            {sp.price && (
                              <p className="text-xs text-neutral-500 font-mono">
                                ${sp.price}
                              </p>
                            )}
                          </div>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* Images */}
                <div>
                  <label className="block text-xs text-neutral-400 mb-1">
                    Screenshots / Images
                  </label>

                  {editImages.length > 0 && (
                    <div className="grid grid-cols-3 gap-2 mb-2">
                      {editImages.map((url, i) => (
                        <div key={i} className="relative group">
                          <img
                            src={url}
                            alt={`Screenshot ${i + 1}`}
                            className="w-full aspect-square rounded-md object-cover border border-neutral-800"
                          />
                          <button
                            onClick={() => removeImage(i)}
                            className="absolute top-1 right-1 w-5 h-5 bg-black/70 rounded-full text-xs text-neutral-300 hover:text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            x
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOver(false);
                      if (e.dataTransfer.files.length > 0)
                        handleFiles(e.dataTransfer.files);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors ${
                      dragOver
                        ? "border-white/40 bg-neutral-800/50"
                        : "border-neutral-800 hover:border-neutral-700"
                    }`}
                  >
                    {uploading ? (
                      <div className="flex items-center justify-center gap-2 text-neutral-400 text-sm">
                        <svg
                          className="w-4 h-4 animate-spin"
                          viewBox="0 0 24 24"
                          fill="none"
                        >
                          <circle
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="3"
                            className="opacity-20"
                          />
                          <path
                            d="M12 2a10 10 0 0 1 10 10"
                            stroke="currentColor"
                            strokeWidth="3"
                            strokeLinecap="round"
                          />
                        </svg>
                        Uploading...
                      </div>
                    ) : (
                      <>
                        <p className="text-sm text-neutral-400">
                          Drop images here, click to upload, or paste
                        </p>
                        <p className="text-xs text-neutral-600 mt-1">
                          Screenshots, ad creatives, product photos
                        </p>
                      </>
                    )}
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) handleFiles(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </div>

                {/* Linked products (multi-select) */}
                <div>
                  <label className="block text-xs text-neutral-400 mb-1">
                    Linked to your Products
                  </label>
                  {products.length === 0 ? (
                    <p className="text-xs text-neutral-600">
                      No products yet.
                    </p>
                  ) : (
                    <div className="bg-neutral-900 border border-neutral-800 rounded-md max-h-40 overflow-y-auto">
                      {products.map((p) => {
                        const checked = editProductIds.includes(p.id);
                        return (
                          <label
                            key={p.id}
                            className={`flex items-center gap-2 px-3 py-2 text-sm cursor-pointer hover:bg-neutral-800 transition-colors ${
                              checked ? "text-white" : "text-neutral-400"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                setEditProductIds((prev) =>
                                  checked
                                    ? prev.filter((id) => id !== p.id)
                                    : [...prev, p.id]
                                );
                              }}
                              className="accent-white rounded"
                            />
                            <span className="truncate">{p.name}</span>
                            <span className="text-xs text-neutral-600 ml-auto shrink-0">
                              {p.niche}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                  {editProductIds.length > 0 && (
                    <p className="text-xs text-neutral-500 mt-1">
                      {editProductIds.length} product
                      {editProductIds.length !== 1 && "s"} selected
                    </p>
                  )}
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-xs text-neutral-400 mb-1">
                    Notes
                  </label>
                  <textarea
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="What stands out? What can you learn from this?"
                    rows={3}
                    className="w-full bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-600 resize-none"
                  />
                </div>

                {/* Save */}
                <button
                  onClick={handleSave}
                  disabled={saving || !editName}
                  className="w-full bg-white text-black py-2.5 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {saving
                    ? "Saving..."
                    : isCreating
                    ? "Create"
                    : "Save Changes"}
                </button>

                {/* Delete */}
                {!isCreating && selected && (
                  <button
                    onClick={handleDelete}
                    disabled={deleting}
                    className="w-full border border-red-900/50 text-red-400 py-2 rounded-md text-xs hover:bg-red-900/20 transition-colors"
                  >
                    {deleting ? "Deleting..." : "Delete"}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
