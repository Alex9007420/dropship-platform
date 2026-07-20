"use client";

import { useState, useEffect, useRef, useCallback } from "react";

interface Store {
  id: string;
  name: string;
  url: string;
  niche: string;
}

interface Product {
  id: string;
  name: string;
  niche: string;
  stage: string;
  briefing: string | null;
  imageUrls: string | null;
  notes: string | null;
  aliexpressUrl: string | null;
  cogs: number | null;
  sellPrice: number | null;
  margin: number | null;
  scoreTotal: number | null;
  storeId: string | null;
  store: Store | null;
  createdAt: string;
  updatedAt: string;
}

const STAGES = [
  { key: "research", label: "Research", color: "bg-neutral-700 text-neutral-300" },
  { key: "validated", label: "Validated", color: "bg-blue-900/40 text-blue-400" },
  { key: "store-live", label: "Store Live", color: "bg-purple-900/40 text-purple-400" },
  { key: "creatives-ready", label: "Creatives Ready", color: "bg-cyan-900/40 text-cyan-400" },
  { key: "testing", label: "Testing", color: "bg-yellow-900/40 text-yellow-400" },
  { key: "scaling", label: "Scaling", color: "bg-green-900/40 text-green-400" },
  { key: "dead", label: "Dead", color: "bg-red-900/40 text-red-400" },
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

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Product | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [filterStage, setFilterStage] = useState<string>("all");
  const [search, setSearch] = useState("");

  // Edit form state
  const [editName, setEditName] = useState("");
  const [editNiche, setEditNiche] = useState("");
  const [editBriefing, setEditBriefing] = useState("");
  const [editImages, setEditImages] = useState<string[]>([]);
  const [editNotes, setEditNotes] = useState("");
  const [editStage, setEditStage] = useState("research");
  const [editStoreId, setEditStoreId] = useState("");
  const [editAliexpressUrl, setEditAliexpressUrl] = useState("");
  const [editCogs, setEditCogs] = useState("");
  const [editSellPrice, setEditSellPrice] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [prodRes, storeRes] = await Promise.all([
        fetch("/dropshipping/api/products"),
        fetch("/dropshipping/api/stores"),
      ]);
      const prods = await prodRes.json();
      setProducts(Array.isArray(prods) ? prods : []);
      if (storeRes.ok) {
        const s = await storeRes.json();
        setStores(Array.isArray(s) ? s : []);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }

  function resetForm() {
    setEditName("");
    setEditNiche("");
    setEditBriefing("");
    setEditImages([]);
    setEditNotes("");
    setEditStage("research");
    setEditStoreId("");
    setEditAliexpressUrl("");
    setEditCogs("");
    setEditSellPrice("");
  }

  function selectProduct(p: Product) {
    setIsCreating(false);
    setSelected(p);
    setEditName(p.name);
    setEditNiche(p.niche);
    setEditBriefing(p.briefing ?? "");
    setEditNotes(p.notes ?? "");
    setEditStage(p.stage);
    setEditStoreId(p.storeId ?? "");
    setEditAliexpressUrl(p.aliexpressUrl ?? "");
    setEditCogs(p.cogs?.toString() ?? "");
    setEditSellPrice(p.sellPrice?.toString() ?? "");
    setEditImages(parseImages(p.imageUrls));
  }

  function startCreating() {
    setSelected(null);
    setIsCreating(true);
    resetForm();
  }

  // ── Image upload helper ──
  const uploadFile = useCallback(async (file: File): Promise<string | null> => {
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
  }, []);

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
    if (urls.length > 0) {
      setEditImages((prev) => [...prev, ...urls]);
    }
    setUploading(false);
  }

  // ── Paste handler (images from clipboard) ──
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      // Only handle if the detail panel is open
      if (!selected && !isCreating) return;
      // Don't intercept if user is pasting text into a focused input/textarea
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const items = e.clipboardData?.items;
      if (!items) return;

      const imageFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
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

  // ── Save (create or update) ──
  async function handleSave() {
    if (!editName || !editNiche) return;
    setSaving(true);

    const margin =
      editCogs && editSellPrice
        ? Math.round(
            ((parseFloat(editSellPrice) - parseFloat(editCogs)) /
              parseFloat(editSellPrice)) *
              100
          )
        : null;

    const payload = {
      name: editName,
      niche: editNiche,
      briefing: editBriefing || null,
      imageUrls: editImages.length ? JSON.stringify(editImages) : null,
      notes: editNotes || null,
      stage: editStage,
      storeId: editStoreId || null,
      aliexpressUrl: editAliexpressUrl || null,
      cogs: editCogs || null,
      sellPrice: editSellPrice || null,
      margin,
    };

    try {
      if (isCreating) {
        const res = await fetch("/dropshipping/api/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const created = await res.json();
          setProducts((prev) => [created, ...prev]);
          setIsCreating(false);
          selectProduct(created);
        }
      } else if (selected) {
        const res = await fetch(`/dropshipping/api/products/${selected.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const updated = await res.json();
          setProducts((prev) =>
            prev.map((p) => (p.id === updated.id ? updated : p))
          );
          setSelected(updated);
        }
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!selected || !confirm("Delete this product? This cannot be undone."))
      return;
    setDeleting(true);
    try {
      const res = await fetch(`/dropshipping/api/products/${selected.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setProducts((prev) => prev.filter((p) => p.id !== selected.id));
        setSelected(null);
      }
    } finally {
      setDeleting(false);
    }
  }

  const computedMargin =
    editCogs && editSellPrice
      ? Math.round(
          ((parseFloat(editSellPrice) - parseFloat(editCogs)) /
            parseFloat(editSellPrice)) *
            100
        )
      : null;

  const filtered = products.filter((p) => {
    if (filterStage !== "all" && p.stage !== filterStage) return false;
    if (
      search &&
      !p.name.toLowerCase().includes(search.toLowerCase()) &&
      !p.niche.toLowerCase().includes(search.toLowerCase())
    )
      return false;
    return true;
  });

  const panelOpen = selected !== null || isCreating;

  if (loading) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-bold mb-2">Products</h1>
        <div className="flex items-center gap-2 text-neutral-500 text-sm">
          <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-20" />
            <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          </svg>
          Loading products...
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full">
      {/* Left: Product list */}
      <div className="flex-1 min-w-0 p-6 overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold">Products</h1>
            <p className="text-neutral-500 text-sm">
              Manage products, set briefings, assign stages and stores.
            </p>
          </div>
          <button
            onClick={startCreating}
            className="text-sm bg-white text-black px-4 py-2 rounded-md font-medium hover:bg-neutral-200 transition-colors"
          >
            + New Product
          </button>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 mb-4">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className="flex-1 max-w-xs bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-600"
          />
          <select
            value={filterStage}
            onChange={(e) => setFilterStage(e.target.value)}
            className="bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-600"
          >
            <option value="all">All Stages</option>
            {STAGES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
          <span className="text-xs text-neutral-500">
            {filtered.length} product{filtered.length !== 1 && "s"}
          </span>
        </div>

        {/* Product list */}
        {filtered.length === 0 ? (
          <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-8 text-center">
            <p className="text-sm text-neutral-400">No products found.</p>
            <p className="text-xs text-neutral-600 mt-1">
              Click &quot;+ New Product&quot; to create one.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((product) => {
              const stage = STAGES.find((s) => s.key === product.stage);
              const isSelected = selected?.id === product.id;
              const images = parseImages(product.imageUrls);

              return (
                <button
                  key={product.id}
                  onClick={() => selectProduct(product)}
                  className={`w-full text-left bg-neutral-900 border rounded-lg p-4 flex items-center gap-4 transition-colors ${
                    isSelected
                      ? "border-white/30 bg-neutral-800/50"
                      : "border-neutral-800 hover:border-neutral-700"
                  }`}
                >
                  {images.length > 0 ? (
                    <img
                      src={images[0]}
                      alt={product.name}
                      className="w-12 h-12 rounded-md object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-md bg-neutral-800 flex items-center justify-center text-neutral-600 text-xs shrink-0">
                      No img
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{product.name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-neutral-500">{product.niche}</span>
                      {product.store && (
                        <span className="text-xs text-neutral-600">{product.store.name}</span>
                      )}
                    </div>
                  </div>

                  {product.scoreTotal != null && (
                    <span
                      className={`text-xs font-mono ${
                        product.scoreTotal >= 20
                          ? "text-green-400"
                          : product.scoreTotal >= 15
                          ? "text-yellow-400"
                          : "text-red-400"
                      }`}
                    >
                      {product.scoreTotal}/25
                    </span>
                  )}

                  {stage && (
                    <span className={`text-xs px-2 py-1 rounded shrink-0 ${stage.color}`}>
                      {stage.label}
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
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-bold">
              {isCreating ? "New Product" : "Edit Product"}
            </h2>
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
              <label className="block text-xs text-neutral-400 mb-1">Product Name *</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="e.g. Facelift Wand"
                className="w-full bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-600"
              />
            </div>

            {/* Niche */}
            <div>
              <label className="block text-xs text-neutral-400 mb-1">Niche *</label>
              <input
                type="text"
                value={editNiche}
                onChange={(e) => setEditNiche(e.target.value)}
                placeholder="e.g. Beauty / Skincare"
                className="w-full bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-600"
              />
            </div>

            {/* Briefing */}
            <div>
              <label className="block text-xs text-neutral-400 mb-1">Product Briefing</label>
              <textarea
                value={editBriefing}
                onChange={(e) => setEditBriefing(e.target.value)}
                placeholder="Describe the product, benefits, target audience, unique selling points..."
                rows={5}
                className="w-full bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-600 resize-none"
              />
            </div>

            {/* ── Images section ── */}
            <div>
              <label className="block text-xs text-neutral-400 mb-1">
                Product Images
              </label>

              {/* Image grid */}
              {editImages.length > 0 && (
                <div className="grid grid-cols-3 gap-2 mb-2">
                  {editImages.map((url, i) => (
                    <div key={i} className="relative group">
                      <img
                        src={url}
                        alt={`Product ${i + 1}`}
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

              {/* Drop zone / upload area */}
              <div
                ref={dropZoneRef}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  if (e.dataTransfer.files.length > 0) {
                    handleFiles(e.dataTransfer.files);
                  }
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
                    <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-20" />
                      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                    Uploading...
                  </div>
                ) : (
                  <>
                    <p className="text-sm text-neutral-400">
                      Drop images here, click to upload, or paste
                    </p>
                    <p className="text-xs text-neutral-600 mt-1">
                      JPG, PNG, GIF, WebP, SVG, BMP, AVIF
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

            {/* Stage */}
            <div>
              <label className="block text-xs text-neutral-400 mb-1">Pipeline Stage</label>
              <select
                value={editStage}
                onChange={(e) => setEditStage(e.target.value)}
                className="w-full bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-600"
              >
                {STAGES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Store assignment */}
            <div>
              <label className="block text-xs text-neutral-400 mb-1">Assigned Store</label>
              <select
                value={editStoreId}
                onChange={(e) => setEditStoreId(e.target.value)}
                className="w-full bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-600"
              >
                <option value="">No store assigned</option>
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {/* AliExpress URL */}
            <div>
              <label className="block text-xs text-neutral-400 mb-1">AliExpress URL</label>
              <input
                type="text"
                value={editAliexpressUrl}
                onChange={(e) => setEditAliexpressUrl(e.target.value)}
                placeholder="https://aliexpress.com/item/..."
                className="w-full bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-600"
              />
            </div>

            {/* Pricing */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-neutral-400 mb-1">COGS</label>
                <input
                  type="number"
                  step="0.01"
                  value={editCogs}
                  onChange={(e) => setEditCogs(e.target.value)}
                  placeholder="8.50"
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-600"
                />
              </div>
              <div>
                <label className="block text-xs text-neutral-400 mb-1">
                  Sell Price
                  {computedMargin !== null && (
                    <span
                      className={`ml-2 ${
                        computedMargin >= 30
                          ? "text-green-400"
                          : computedMargin >= 15
                          ? "text-yellow-400"
                          : "text-red-400"
                      }`}
                    >
                      ({computedMargin}%)
                    </span>
                  )}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={editSellPrice}
                  onChange={(e) => setEditSellPrice(e.target.value)}
                  placeholder="29.99"
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-600"
                />
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs text-neutral-400 mb-1">Notes</label>
              <textarea
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Internal notes..."
                rows={3}
                className="w-full bg-neutral-900 border border-neutral-800 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-600 resize-none"
              />
            </div>

            {/* Save */}
            <button
              onClick={handleSave}
              disabled={saving || !editName || !editNiche}
              className="w-full bg-white text-black py-2.5 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {saving
                ? "Saving..."
                : isCreating
                ? "Create Product"
                : "Save Changes"}
            </button>

            {/* Delete (edit mode only) */}
            {!isCreating && selected && (
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="w-full border border-red-900/50 text-red-400 py-2 rounded-md text-xs hover:bg-red-900/20 transition-colors"
              >
                {deleting ? "Deleting..." : "Delete Product"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
