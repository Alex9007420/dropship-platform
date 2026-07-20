"use client";

import { useState } from "react";
import { ImagePicker } from "@/components/image-picker";

interface ProductImageData {
  id?: string;
  imageUrl: string;
  altText?: string | null;
  sortOrder: number;
}

export function ProductImageSlots({
  images,
  maxSlots = 5,
  storeId,
  onAdd,
  onRemove,
  onReorder,
}: {
  images: ProductImageData[];
  maxSlots?: number;
  storeId: string;
  onAdd: (imageUrl: string, sortOrder: number) => void;
  onRemove: (index: number) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
}) {
  const [pickerSlot, setPickerSlot] = useState<number | null>(null);
  const [urlInput, setUrlInput] = useState<{ slot: number; value: string } | null>(null);

  const slots = Array.from({ length: maxSlots }, (_, i) => images[i] || null);

  function handleDrop(e: React.DragEvent, toIndex: number) {
    e.preventDefault();
    const fromIndex = parseInt(e.dataTransfer.getData("text/plain"), 10);
    if (!isNaN(fromIndex) && fromIndex !== toIndex) {
      onReorder(fromIndex, toIndex);
    }
  }

  return (
    <>
      <div className="flex gap-3">
        {slots.map((img, idx) => (
          <div
            key={idx}
            className={`relative w-24 h-24 rounded-lg border-2 border-dashed flex items-center justify-center cursor-pointer transition-colors group ${
              img
                ? "border-neutral-700 bg-neutral-900"
                : "border-neutral-700 bg-neutral-900/50 hover:border-neutral-500"
            }`}
            draggable={!!img}
            onDragStart={(e) => {
              e.dataTransfer.setData("text/plain", String(idx));
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => handleDrop(e, idx)}
            onClick={() => {
              if (!img) setPickerSlot(idx);
            }}
          >
            {img ? (
              <>
                <img
                  src={img.imageUrl}
                  alt={img.altText || `Image ${idx + 1}`}
                  className="w-full h-full object-cover rounded-md"
                />
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity rounded-md flex flex-col items-center justify-center gap-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setPickerSlot(idx);
                    }}
                    className="text-[10px] text-white bg-neutral-700 px-2 py-0.5 rounded"
                  >
                    Replace
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemove(idx);
                    }}
                    className="text-[10px] text-red-400 bg-neutral-700 px-2 py-0.5 rounded"
                  >
                    Remove
                  </button>
                </div>
                <span className="absolute bottom-1 left-1 text-[9px] bg-black/50 text-white px-1 rounded">
                  {idx + 1}
                </span>
              </>
            ) : (
              <div className="text-center">
                <span className="text-neutral-600 text-lg">+</span>
                <p className="text-[9px] text-neutral-600">{idx + 1}</p>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* URL input for manual paste */}
      <div className="mt-2 flex items-center gap-2">
        <input
          type="text"
          value={urlInput?.value || ""}
          onChange={(e) =>
            setUrlInput({ slot: urlInput?.slot ?? images.length, value: e.target.value })
          }
          placeholder="Paste image URL and press Enter"
          className="flex-1 bg-neutral-800 border border-neutral-700 rounded-md px-3 py-1.5 text-xs placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
          onKeyDown={(e) => {
            if (e.key === "Enter" && urlInput?.value.trim()) {
              onAdd(urlInput.value.trim(), images.length);
              setUrlInput(null);
            }
          }}
        />
        <button
          onClick={() => setPickerSlot(images.length)}
          className="text-xs text-blue-400 hover:text-blue-300 whitespace-nowrap"
        >
          Image Studio
        </button>
      </div>

      {pickerSlot !== null && (
        <ImagePicker
          storeId={storeId}
          categoryFilter="product-hero"
          onPick={(url) => {
            if (slots[pickerSlot]) {
              // Replace existing
              onRemove(pickerSlot);
              onAdd(url, pickerSlot);
            } else {
              onAdd(url, pickerSlot);
            }
            setPickerSlot(null);
          }}
          onClose={() => setPickerSlot(null)}
        />
      )}
    </>
  );
}
