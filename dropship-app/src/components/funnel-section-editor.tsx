"use client";

import { useState } from "react";
import { ImagePicker } from "@/components/image-picker";
import { ImagePasteZone } from "@/components/image-paste-zone";

interface FunnelSectionData {
  id?: string;
  title: string;
  copyText: string;
  imageUrl: string;
  sortOrder: number;
  sourceImageUrl?: string | null;
}

export function FunnelSectionEditor({
  section,
  index,
  totalSections,
  storeId,
  productId,
  onUpdate,
  onDelete,
  onMoveUp,
  onMoveDown,
}: {
  section: FunnelSectionData;
  index: number;
  totalSections: number;
  storeId: string;
  productId: string;
  onUpdate: (updates: Partial<FunnelSectionData>) => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  const [showImagePicker, setShowImagePicker] = useState(false);
  const [pasteActive, setPasteActive] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  async function handleImagePasted(dataUrl: string) {
    setAnalyzing(true);
    setAnalyzeError(null);

    try {
      const res = await fetch(
        `/dropshipping/api/products/${productId}/page-config/analyze-image`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageDataUrl: dataUrl, storeId }),
        }
      );

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Analysis failed");
      }

      const result = await res.json();
      onUpdate({
        title: result.title || section.title,
        copyText: result.copyText || section.copyText,
        sourceImageUrl: dataUrl,
      });

      if (result.suggestedImageUrl) {
        onUpdate({ imageUrl: result.suggestedImageUrl });
      }
    } catch (e) {
      setAnalyzeError(e instanceof Error ? e.message : "Analysis failed");
    } finally {
      setAnalyzing(false);
      setPasteActive(false);
    }
  }

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-lg overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-neutral-800">
        <div className="flex flex-col gap-0.5">
          <button
            onClick={onMoveUp}
            disabled={index === 0}
            className="text-neutral-600 hover:text-white disabled:opacity-30 text-xs leading-none"
          >
            &#9650;
          </button>
          <button
            onClick={onMoveDown}
            disabled={index === totalSections - 1}
            className="text-neutral-600 hover:text-white disabled:opacity-30 text-xs leading-none"
          >
            &#9660;
          </button>
        </div>
        <span className="text-xs text-neutral-500 w-12">
          Section {index + 1}
        </span>
        <input
          type="text"
          value={section.title}
          onChange={(e) => onUpdate({ title: e.target.value })}
          placeholder={`Section ${index + 1} title`}
          className="flex-1 bg-transparent border-none text-sm font-medium placeholder:text-neutral-600 focus:outline-none"
        />
        <button
          onClick={() => setPasteActive(!pasteActive)}
          className={`text-xs px-2 py-1 rounded transition-colors ${
            pasteActive
              ? "bg-blue-600 text-white"
              : "text-blue-400 hover:text-blue-300 bg-neutral-800"
          }`}
        >
          {analyzing ? "Analyzing..." : "Paste Inspiration"}
        </button>
        <button
          onClick={onDelete}
          className="text-xs text-neutral-600 hover:text-red-400"
        >
          Remove
        </button>
      </div>

      {/* Paste Zone */}
      {pasteActive && (
        <div className="px-4 py-3 border-b border-neutral-800">
          <ImagePasteZone
            active={pasteActive}
            onImagePasted={handleImagePasted}
            onCancel={() => setPasteActive(false)}
          />
        </div>
      )}

      {analyzeError && (
        <div className="px-4 py-2 border-b border-neutral-800">
          <p className="text-xs text-red-400">{analyzeError}</p>
        </div>
      )}

      {/* Content: Image + Copy */}
      <div className="flex gap-4 p-4">
        {/* Image */}
        <div className="w-48 shrink-0">
          <label className="block text-xs text-neutral-400 mb-1.5">
            Image
          </label>
          {section.imageUrl ? (
            <div className="relative group">
              <img
                src={section.imageUrl}
                alt={section.title || `Section ${index + 1}`}
                className="w-full aspect-square object-cover rounded-lg"
              />
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex flex-col items-center justify-center gap-1">
                <button
                  onClick={() => setShowImagePicker(true)}
                  className="text-xs text-white bg-neutral-700 px-2 py-1 rounded"
                >
                  Replace
                </button>
                <button
                  onClick={() => onUpdate({ imageUrl: "" })}
                  className="text-xs text-red-400 bg-neutral-700 px-2 py-1 rounded"
                >
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <div
              onClick={() => setShowImagePicker(true)}
              className="w-full aspect-square border-2 border-dashed border-neutral-700 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-neutral-500 transition-colors"
            >
              <span className="text-neutral-600 text-2xl">+</span>
              <span className="text-[10px] text-neutral-600 mt-1">
                Add image
              </span>
            </div>
          )}
          <input
            type="text"
            value={section.imageUrl}
            onChange={(e) => onUpdate({ imageUrl: e.target.value })}
            placeholder="Image URL"
            className="w-full mt-2 bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-[11px] placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
          />
        </div>

        {/* Copy Text */}
        <div className="flex-1">
          <label className="block text-xs text-neutral-400 mb-1.5">
            Copy Text (HTML)
          </label>
          <textarea
            value={section.copyText}
            onChange={(e) => onUpdate({ copyText: e.target.value })}
            placeholder="<p>Write persuasive copy for this section...</p>&#10;&#10;Highlight benefits, create desire, and guide the customer toward purchasing."
            rows={8}
            className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500 resize-none"
          />
        </div>
      </div>

      {/* Image Picker Modal */}
      {showImagePicker && (
        <ImagePicker
          storeId={storeId}
          categoryFilter="lifestyle"
          onPick={(url) => {
            onUpdate({ imageUrl: url });
            setShowImagePicker(false);
          }}
          onClose={() => setShowImagePicker(false)}
        />
      )}
    </div>
  );
}
