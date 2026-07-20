"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";

interface GeneratedImage {
  id: string;
  prompt: string;
  model: string;
  imageUrl: string;
  category: string;
  selected: boolean;
  createdAt: string;
}

const CATEGORIES = [
  { value: "product-hero", label: "Product Hero" },
  { value: "banner", label: "Banner" },
  { value: "lifestyle", label: "Lifestyle" },
  { value: "brand-asset", label: "Brand Asset" },
];

const SIZE_OPTIONS = [
  { value: "1024x1024", label: "1:1 Square" },
  { value: "1792x1024", label: "16:9 Wide" },
  { value: "1024x1792", label: "9:16 Tall" },
];

function ImagesContent() {
  const searchParams = useSearchParams();
  const storeId = searchParams.get("store");

  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Generation form
  const [prompt, setPrompt] = useState("");
  const [category, setCategory] = useState("product-hero");
  const [size, setSize] = useState("1024x1024");
  const [quality, setQuality] = useState("standard");
  const [useDalle, setUseDalle] = useState(true);
  const [useGemini, setUseGemini] = useState(true);

  // Side-by-side results
  const [dalleResult, setDalleResult] = useState<GeneratedImage | null>(null);
  const [geminiResult, setGeminiResult] = useState<GeneratedImage | null>(null);
  const [dalleLoading, setDalleLoading] = useState(false);
  const [geminiLoading, setGeminiLoading] = useState(false);
  const [dalleError, setDalleError] = useState<string | null>(null);
  const [geminiError, setGeminiError] = useState<string | null>(null);

  // Filter
  const [filterCategory, setFilterCategory] = useState<string | null>(null);

  const loadImages = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ storeId });
      if (filterCategory) params.set("category", filterCategory);
      const res = await fetch(`/dropshipping/api/images?${params}`);
      if (res.ok) setImages(await res.json());
    } finally {
      setLoading(false);
    }
  }, [storeId, filterCategory]);

  useEffect(() => {
    loadImages();
  }, [loadImages]);

  async function generateWithModel(model: string) {
    const res = await fetch("/dropshipping/api/images/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: prompt.trim(),
        model,
        category,
        storeId,
        size,
        quality,
      }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || `${model} generation failed`);
    }

    return (await res.json()) as GeneratedImage;
  }

  async function handleGenerate() {
    if (!prompt.trim()) return;
    if (!useDalle && !useGemini) {
      setError("Select at least one model");
      return;
    }
    setGenerating(true);
    setError(null);
    setDalleResult(null);
    setGeminiResult(null);
    setDalleError(null);
    setGeminiError(null);

    const promises: Promise<void>[] = [];

    if (useDalle) {
      setDalleLoading(true);
      promises.push(
        generateWithModel("dall-e-3")
          .then((img) => {
            setDalleResult(img);
            setImages((prev) => [img, ...prev]);
          })
          .catch((e) => setDalleError(e.message))
          .finally(() => setDalleLoading(false))
      );
    }

    if (useGemini) {
      setGeminiLoading(true);
      promises.push(
        generateWithModel("gemini-imagen")
          .then((img) => {
            setGeminiResult(img);
            setImages((prev) => [img, ...prev]);
          })
          .catch((e) => setGeminiError(e.message))
          .finally(() => setGeminiLoading(false))
      );
    }

    await Promise.allSettled(promises);
    setGenerating(false);
  }

  async function toggleSelect(image: GeneratedImage) {
    const res = await fetch("/dropshipping/api/images", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: image.id, selected: !image.selected }),
    });
    if (res.ok) {
      const updated = { ...image, selected: !image.selected };
      setImages((prev) =>
        prev.map((img) => (img.id === image.id ? updated : img))
      );
      if (dalleResult?.id === image.id) setDalleResult(updated);
      if (geminiResult?.id === image.id) setGeminiResult(updated);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/dropshipping/api/images?id=${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setImages((prev) => prev.filter((img) => img.id !== id));
      if (dalleResult?.id === id) setDalleResult(null);
      if (geminiResult?.id === id) setGeminiResult(null);
    }
  }

  function ResultCard({
    label,
    result,
    loading: isLoading,
    error: modelError,
  }: {
    label: string;
    result: GeneratedImage | null;
    loading: boolean;
    error: string | null;
  }) {
    return (
      <div className="flex-1 bg-neutral-900 border border-neutral-800 rounded-lg overflow-hidden">
        <div className="px-3 py-2 border-b border-neutral-800 flex items-center justify-between">
          <span className="text-xs font-medium">{label}</span>
          {result && (
            <button
              onClick={() => toggleSelect(result)}
              className={`text-xs px-2 py-0.5 rounded ${
                result.selected
                  ? "bg-blue-600 text-white"
                  : "bg-neutral-700 text-neutral-300 hover:bg-neutral-600"
              }`}
            >
              {result.selected ? "Selected" : "Select"}
            </button>
          )}
        </div>
        <div className="aspect-square bg-neutral-950 flex items-center justify-center">
          {isLoading ? (
            <div className="text-center">
              <div className="w-8 h-8 border-2 border-neutral-700 border-t-white rounded-full animate-spin mx-auto mb-2" />
              <p className="text-xs text-neutral-500">Generating...</p>
            </div>
          ) : modelError ? (
            <div className="px-4 text-center">
              <p className="text-xs text-red-400">{modelError}</p>
            </div>
          ) : result ? (
            <img
              src={result.imageUrl}
              alt={result.prompt}
              className="w-full h-full object-cover"
            />
          ) : (
            <p className="text-xs text-neutral-600">
              Results will appear here
            </p>
          )}
        </div>
      </div>
    );
  }

  if (!storeId) {
    return (
      <div className="p-6 text-neutral-500 text-sm">
        Select a store to generate images.
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h2 className="text-lg font-semibold">Image Studio</h2>
        <p className="text-xs text-neutral-500">
          Generate images with DALL-E 3 and Gemini Imagen side by side
        </p>
      </div>

      {/* Generation Form */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-5 mb-6">
        <div className="space-y-4">
          <div>
            <label className="block text-xs text-neutral-400 mb-1.5">
              Prompt
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. A sleek anti-aging device on a marble countertop with soft golden lighting, product photography, minimalist style"
              rows={3}
              className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500 resize-none"
            />
          </div>

          {/* Models toggle */}
          <div>
            <label className="block text-xs text-neutral-400 mb-2">
              Models
            </label>
            <div className="flex items-center gap-3">
              <label className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors ${useDalle ? "border-blue-600 bg-blue-950/30" : "border-neutral-700 hover:border-neutral-600"}`}>
                <input
                  type="checkbox"
                  checked={useDalle}
                  onChange={(e) => setUseDalle(e.target.checked)}
                  className="rounded border-neutral-600 bg-neutral-800"
                />
                <span className="text-sm">DALL-E 3</span>
                <span className="text-[10px] text-neutral-500">OpenAI</span>
              </label>
              <label className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors ${useGemini ? "border-purple-600 bg-purple-950/30" : "border-neutral-700 hover:border-neutral-600"}`}>
                <input
                  type="checkbox"
                  checked={useGemini}
                  onChange={(e) => setUseGemini(e.target.checked)}
                  className="rounded border-neutral-600 bg-neutral-800"
                />
                <span className="text-sm">Imagen 3</span>
                <span className="text-[10px] text-neutral-500">Google</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">
                Size
              </label>
              <select
                value={size}
                onChange={(e) => setSize(e.target.value)}
                className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500"
              >
                {SIZE_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">
                Quality (DALL-E)
              </label>
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value)}
                disabled={!useDalle}
                className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500 disabled:opacity-40"
              >
                <option value="standard">Standard</option>
                <option value="hd">HD</option>
              </select>
            </div>
          </div>

          {error && (
            <div className="bg-red-900/20 border border-red-800 rounded-md px-3 py-2">
              <p className="text-xs text-red-400">{error}</p>
            </div>
          )}

          <button
            onClick={handleGenerate}
            disabled={generating || !prompt.trim() || (!useDalle && !useGemini)}
            className="w-full bg-white text-black py-2.5 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {generating
              ? "Generating..."
              : `Generate with ${[useDalle && "DALL-E 3", useGemini && "Imagen 3"].filter(Boolean).join(" + ") || "no model selected"}`}
          </button>
        </div>
      </div>

      {/* Results comparison */}
      {(dalleResult || geminiResult || dalleLoading || geminiLoading || dalleError || geminiError) && (
        <div className="mb-6">
          <h3 className="text-sm font-medium text-neutral-400 uppercase tracking-wide mb-3">
            {useDalle && useGemini ? "Comparison" : "Result"}
          </h3>
          <div className={`grid gap-4 ${useDalle && useGemini ? "grid-cols-2" : "grid-cols-1 max-w-md"}`}>
            {(useDalle || dalleResult || dalleLoading || dalleError) && (
              <ResultCard
                label="DALL-E 3 (OpenAI)"
                result={dalleResult}
                loading={dalleLoading}
                error={dalleError}
              />
            )}
            {(useGemini || geminiResult || geminiLoading || geminiError) && (
              <ResultCard
                label="Imagen 3 (Google)"
                result={geminiResult}
                loading={geminiLoading}
                error={geminiError}
              />
            )}
          </div>
        </div>
      )}

      {/* Category Filter */}
      <div className="flex items-center gap-2 mb-4">
        <span className="text-xs text-neutral-500">Gallery:</span>
        <button
          onClick={() => setFilterCategory(null)}
          className={`px-2.5 py-1 rounded text-xs transition-colors ${
            !filterCategory
              ? "bg-neutral-700 text-white"
              : "text-neutral-500 hover:text-neutral-300"
          }`}
        >
          All
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c.value}
            onClick={() => setFilterCategory(c.value)}
            className={`px-2.5 py-1 rounded text-xs transition-colors ${
              filterCategory === c.value
                ? "bg-neutral-700 text-white"
                : "text-neutral-500 hover:text-neutral-300"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Image Gallery */}
      {loading ? (
        <p className="text-neutral-500 text-sm">Loading images...</p>
      ) : images.length === 0 ? (
        <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-8 text-center">
          <p className="text-sm text-neutral-400">No images generated yet.</p>
          <p className="text-xs text-neutral-600 mt-1">
            Use the form above to generate your first image.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {images.map((image) => (
            <div
              key={image.id}
              className={`bg-neutral-900 border rounded-lg overflow-hidden group relative ${
                image.selected
                  ? "border-blue-500 ring-1 ring-blue-500/30"
                  : "border-neutral-800"
              }`}
            >
              <div className="aspect-square bg-neutral-950 relative">
                <img
                  src={image.imageUrl}
                  alt={image.prompt}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
                {/* Overlay actions */}
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 p-2">
                  <button
                    onClick={() => toggleSelect(image)}
                    className={`w-full px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                      image.selected
                        ? "bg-blue-600 text-white"
                        : "bg-white text-black"
                    }`}
                  >
                    {image.selected ? "Selected" : "Select"}
                  </button>
                  <button
                    onClick={() => handleDelete(image.id)}
                    className="w-full px-3 py-1.5 rounded text-xs font-medium bg-red-600/80 text-white hover:bg-red-500"
                  >
                    Delete
                  </button>
                </div>
                {image.selected && (
                  <div className="absolute top-2 right-2 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center text-white text-[10px]">
                    &#10003;
                  </div>
                )}
              </div>
              <div className="p-2.5">
                <p className="text-[11px] text-neutral-300 line-clamp-1 mb-1">
                  {image.prompt}
                </p>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-400">
                    {image.model === "dall-e-3" ? "DALL-E" : "Imagen"}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-400">
                    {CATEGORIES.find((c) => c.value === image.category)
                      ?.label || image.category}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ImagesPage() {
  return (
    <Suspense>
      <ImagesContent />
    </Suspense>
  );
}
