"use client";

import { useState } from "react";

interface TimelineClip {
  id: string; // AdCompositionClip id
  clipId: string;
  thumbnailPath: string | null;
  durationSec: number;
  label: string | null;
  transition: string;
  sortOrder: number;
}

interface TimelineEditorProps {
  clips: TimelineClip[];
  onReorder: (clips: TimelineClip[]) => void;
  onRemove: (compositionClipId: string) => void;
  onTransitionChange: (compositionClipId: string, transition: string) => void;
  onAddClips: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const transitionOptions = [
  { value: "cut", label: "Cut" },
  { value: "crossfade", label: "Crossfade" },
  { value: "fade-black", label: "Fade" },
];

export function TimelineEditor({
  clips,
  onReorder,
  onRemove,
  onTransitionChange,
  onAddClips,
}: TimelineEditorProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const handleDragStart = (index: number) => {
    setDragIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (dragIndex === null || dragIndex === index) return;

    const reordered = [...clips];
    const [moved] = reordered.splice(dragIndex, 1);
    reordered.splice(index, 0, moved);

    // Update sort orders
    const updated = reordered.map((c, i) => ({ ...c, sortOrder: i }));
    onReorder(updated);
    setDragIndex(index);
  };

  const handleDragEnd = () => {
    setDragIndex(null);
  };

  const totalDuration = clips.reduce((sum, c) => sum + c.durationSec, 0);

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="text-xs text-neutral-400">
          Timeline ({clips.length} clips, {formatDuration(totalDuration)})
        </label>
        <button
          onClick={onAddClips}
          className="text-xs bg-blue-600 hover:bg-blue-700 px-2.5 py-1 rounded transition-colors"
        >
          + Add Clips
        </button>
      </div>

      {clips.length === 0 ? (
        <div className="border-2 border-dashed border-neutral-700 rounded-lg p-6 text-center">
          <p className="text-sm text-neutral-500">
            No clips added yet. Click &quot;+ Add Clips&quot; to select from
            your library.
          </p>
        </div>
      ) : (
        <div className="flex gap-1 overflow-x-auto pb-2">
          {clips.map((clip, index) => (
            <div key={clip.id} className="flex items-center gap-1 flex-shrink-0">
              {/* Clip card */}
              <div
                draggable
                onDragStart={() => handleDragStart(index)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDragEnd={handleDragEnd}
                className={`relative w-20 bg-neutral-800 border rounded-md overflow-hidden cursor-grab active:cursor-grabbing ${
                  dragIndex === index
                    ? "border-blue-500 opacity-50"
                    : "border-neutral-700"
                }`}
              >
                {/* Thumbnail */}
                <div className="aspect-[9/16] max-h-28 bg-neutral-950 flex items-center justify-center">
                  {clip.thumbnailPath ? (
                    <img
                      src={`/dropshipping/api/ad-studio/media/${clip.thumbnailPath}`}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-neutral-700 text-lg">&#9654;</span>
                  )}
                  <span className="absolute bottom-0.5 right-0.5 bg-black/80 text-[9px] px-1 py-0.5 rounded">
                    {formatDuration(clip.durationSec)}
                  </span>
                </div>

                {/* Remove button */}
                <button
                  onClick={() => onRemove(clip.id)}
                  className="absolute top-0.5 right-0.5 w-4 h-4 bg-black/70 rounded-full text-neutral-400 hover:text-red-400 text-[10px] flex items-center justify-center"
                >
                  &times;
                </button>

                {/* Label */}
                {clip.label && (
                  <div className="text-center py-0.5">
                    <span className="text-[8px] text-neutral-500">
                      {clip.label}
                    </span>
                  </div>
                )}
              </div>

              {/* Transition selector (between clips) */}
              {index < clips.length - 1 && (
                <select
                  value={clips[index + 1]?.transition || "cut"}
                  onChange={(e) =>
                    onTransitionChange(clips[index + 1].id, e.target.value)
                  }
                  className="bg-neutral-900 border border-neutral-700 rounded text-[9px] px-1 py-0.5 w-14"
                  title="Transition"
                >
                  {transitionOptions.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
