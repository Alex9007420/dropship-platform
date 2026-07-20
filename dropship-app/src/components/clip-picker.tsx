"use client";

import { useEffect, useState } from "react";
import { ClipCard } from "./clip-card";

interface Clip {
  id: string;
  thumbnailPath: string | null;
  durationSec: number;
  label: string | null;
  favorite: boolean;
  localPath: string;
  sourceVideo?: { title: string | null; platform: string };
}

interface ClipPickerProps {
  productId: string;
  onSelect: (clips: Clip[]) => void;
  onClose: () => void;
  excludeIds?: string[];
}

export function ClipPicker({
  productId,
  onSelect,
  onClose,
  excludeIds = [],
}: ClipPickerProps) {
  const [clips, setClips] = useState<Clip[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [labelFilter, setLabelFilter] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams({ productId });
    if (labelFilter) params.set("label", labelFilter);
    fetch(`/dropshipping/api/ad-studio/clips?${params}`)
      .then((r) => r.json())
      .then((data: Clip[]) => {
        setClips(data.filter((c) => !excludeIds.includes(c.id)));
      })
      .finally(() => setLoading(false));
  }, [productId, labelFilter, excludeIds]);

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirm = () => {
    const selectedClips = clips.filter((c) => selected.has(c.id));
    onSelect(selectedClips);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
      <div className="bg-neutral-900 border border-neutral-700 rounded-xl w-full max-w-4xl max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-800">
          <div>
            <h3 className="font-semibold">Select Clips</h3>
            <p className="text-xs text-neutral-500">
              {selected.size} selected
            </p>
          </div>
          <div className="flex items-center gap-3">
            <select
              value={labelFilter || ""}
              onChange={(e) => setLabelFilter(e.target.value || null)}
              className="bg-neutral-800 border border-neutral-700 rounded-md px-2 py-1 text-xs"
            >
              <option value="">All labels</option>
              <option value="hook">hook</option>
              <option value="demo">demo</option>
              <option value="cta">cta</option>
              <option value="testimonial">testimonial</option>
              <option value="b-roll">b-roll</option>
            </select>
            <button onClick={onClose} className="text-neutral-500 hover:text-white text-lg">
              &times;
            </button>
          </div>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-auto p-4">
          {loading ? (
            <p className="text-neutral-500 text-sm">Loading clips...</p>
          ) : clips.length === 0 ? (
            <p className="text-neutral-500 text-sm">
              No clips available. Extract clips from videos first.
            </p>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-3">
              {clips.map((clip) => (
                <ClipCard
                  key={clip.id}
                  id={clip.id}
                  thumbnailPath={clip.thumbnailPath}
                  durationSec={clip.durationSec}
                  label={clip.label}
                  favorite={clip.favorite}
                  sourceTitle={clip.sourceVideo?.title}
                  selected={selected.has(clip.id)}
                  onToggleSelect={() => toggleSelect(clip.id)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-5 py-3 border-t border-neutral-800">
          <button
            onClick={onClose}
            className="text-sm text-neutral-400 hover:text-white px-3 py-1.5"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={selected.size === 0}
            className="bg-white text-black px-4 py-1.5 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Add {selected.size} Clip{selected.size !== 1 ? "s" : ""}
          </button>
        </div>
      </div>
    </div>
  );
}
