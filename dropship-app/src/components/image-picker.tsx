"use client";

import { useState, useEffect } from "react";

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

export function ImagePicker({
  storeId,
  onPick,
  onClose,
  categoryFilter,
}: {
  storeId: string;
  onPick: (url: string) => void;
  onClose: () => void;
  categoryFilter?: string;
}) {
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string | null>(categoryFilter || null);

  useEffect(() => {
    const params = new URLSearchParams({ storeId });
    if (filter) params.set("category", filter);
    fetch(`/dropshipping/api/images?${params}`)
      .then((r) => r.json())
      .then((data) => {
        setImages(data);
        setLoading(false);
      });
  }, [storeId, filter]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
      <div className="bg-neutral-900 border border-neutral-700 rounded-xl w-full max-w-3xl max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-800">
          <div>
            <h3 className="text-sm font-semibold">Pick from Image Studio</h3>
            <p className="text-xs text-neutral-500">
              Select a previously generated image
            </p>
          </div>
          <div className="flex items-center gap-3">
            <a
              href={`/store-builder/images?store=${storeId}`}
              className="text-xs text-blue-400 hover:text-blue-300"
            >
              Generate new &rarr;
            </a>
            <button
              onClick={onClose}
              className="text-neutral-500 hover:text-white text-lg"
            >
              &times;
            </button>
          </div>
        </div>

        {/* Category filter */}
        <div className="flex gap-1 px-5 py-3 border-b border-neutral-800">
          <button
            onClick={() => setFilter(null)}
            className={`px-2.5 py-1 rounded text-xs transition-colors ${
              !filter
                ? "bg-neutral-700 text-white"
                : "text-neutral-500 hover:text-neutral-300"
            }`}
          >
            All
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.value}
              onClick={() => setFilter(c.value)}
              className={`px-2.5 py-1 rounded text-xs transition-colors ${
                filter === c.value
                  ? "bg-neutral-700 text-white"
                  : "text-neutral-500 hover:text-neutral-300"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Image grid */}
        <div className="flex-1 overflow-auto p-5">
          {loading ? (
            <p className="text-neutral-500 text-sm text-center py-8">
              Loading images...
            </p>
          ) : images.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-sm text-neutral-400">No images available.</p>
              <a
                href={`/store-builder/images?store=${storeId}`}
                className="text-xs text-blue-400 hover:text-blue-300 mt-2 inline-block"
              >
                Go to Image Studio to generate some
              </a>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {images.map((image) => (
                <button
                  key={image.id}
                  onClick={() => onPick(image.imageUrl)}
                  className="group relative rounded-lg overflow-hidden border border-neutral-700 hover:border-blue-500 transition-colors"
                >
                  <div className="aspect-square bg-neutral-950">
                    <img
                      src={image.imageUrl}
                      alt={image.prompt}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </div>
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-end">
                    <div className="p-2 w-full">
                      <p className="text-[10px] text-white line-clamp-2">
                        {image.prompt}
                      </p>
                      <span className="text-[10px] text-blue-300 mt-1 block">
                        Click to use
                      </span>
                    </div>
                  </div>
                  {image.selected && (
                    <div className="absolute top-2 right-2 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center text-white text-[10px]">
                      &#10003;
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
