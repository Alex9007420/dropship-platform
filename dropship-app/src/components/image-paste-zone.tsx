"use client";

import { useState, useCallback, useRef, useEffect } from "react";

export function ImagePasteZone({
  onImagePasted,
  active,
  onCancel,
}: {
  onImagePasted: (dataUrl: string) => void;
  active: boolean;
  onCancel: () => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const zoneRef = useRef<HTMLDivElement>(null);

  const handlePaste = useCallback(
    (e: ClipboardEvent) => {
      if (!active) return;
      const items = e.clipboardData?.items;
      if (!items) return;

      for (const item of items) {
        if (item.type.startsWith("image/")) {
          e.preventDefault();
          const file = item.getAsFile();
          if (!file) continue;

          const reader = new FileReader();
          reader.onload = () => {
            const dataUrl = reader.result as string;
            setPreview(dataUrl);
            onImagePasted(dataUrl);
          };
          reader.readAsDataURL(file);
          break;
        }
      }
    },
    [active, onImagePasted]
  );

  useEffect(() => {
    if (active) {
      document.addEventListener("paste", handlePaste);
      return () => document.removeEventListener("paste", handlePaste);
    }
  }, [active, handlePaste]);

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (!file || !file.type.startsWith("image/")) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setPreview(dataUrl);
      onImagePasted(dataUrl);
    };
    reader.readAsDataURL(file);
  }

  if (!active) return null;

  return (
    <div
      ref={zoneRef}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
        dragOver
          ? "border-blue-500 bg-blue-950/20"
          : "border-neutral-600 bg-neutral-900/50"
      }`}
    >
      {preview ? (
        <div className="flex flex-col items-center gap-2">
          <img
            src={preview}
            alt="Pasted"
            className="max-h-32 rounded-md"
          />
          <p className="text-xs text-neutral-400">Image captured</p>
        </div>
      ) : (
        <div>
          <p className="text-sm text-neutral-400 mb-1">
            Paste an image (Ctrl+V) or drag & drop
          </p>
          <p className="text-xs text-neutral-600">
            The AI will analyze it and create an adapted section for your store
          </p>
        </div>
      )}
      <button
        onClick={() => {
          setPreview(null);
          onCancel();
        }}
        className="mt-3 text-xs text-neutral-500 hover:text-neutral-300"
      >
        Cancel
      </button>
    </div>
  );
}
