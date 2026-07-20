"use client";

import { useCallback, useRef, useState } from "react";

interface ClipCardProps {
  id: string;
  thumbnailPath: string | null;
  localPath?: string;
  durationSec: number;
  label: string | null;
  favorite: boolean;
  sourceTitle?: string | null;
  selected?: boolean;
  onToggleSelect?: () => void;
  onToggleFavorite?: () => void;
  onLabelChange?: (label: string | null) => void;
  onDelete?: () => void;
  onPreview?: () => void;
}

const LABEL_OPTIONS = ["hook", "demo", "cta", "testimonial", "b-roll"];

const labelColors: Record<string, string> = {
  hook: "bg-orange-900/40 text-orange-400",
  demo: "bg-blue-900/40 text-blue-400",
  cta: "bg-green-900/40 text-green-400",
  testimonial: "bg-purple-900/40 text-purple-400",
  "b-roll": "bg-neutral-700 text-neutral-300",
};

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function ClipCard({
  thumbnailPath,
  localPath,
  durationSec,
  label,
  favorite,
  sourceTitle,
  selected,
  onToggleSelect,
  onToggleFavorite,
  onLabelChange,
  onDelete,
  onPreview,
}: ClipCardProps) {
  const [showLabelMenu, setShowLabelMenu] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const handleMouseEnter = useCallback(() => {
    if (!localPath) return;
    setHovering(true);
    const v = videoRef.current;
    if (v) {
      v.currentTime = 0;
      v.play().catch(() => {});
    }
  }, [localPath]);

  const handleMouseLeave = useCallback(() => {
    setHovering(false);
    const v = videoRef.current;
    if (v) {
      v.pause();
      v.currentTime = 0;
    }
  }, []);

  const mediaUrl = localPath
    ? `/dropshipping/api/ad-studio/media/${localPath}`
    : undefined;

  return (
    <>
      <div
        className={`relative bg-neutral-900 border rounded-lg overflow-hidden group ${
          selected ? "border-blue-500 border-2" : "border-neutral-800"
        }`}
      >
        {/* Thumbnail / Inline Player */}
        <div
          className="relative aspect-[9/16] max-h-40 bg-neutral-950 flex items-center justify-center cursor-pointer"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onClick={() => {
            if (onToggleSelect) {
              onToggleSelect();
            } else if (onPreview) {
              onPreview();
            }
          }}
        >
          {/* Thumbnail (base layer) */}
          {thumbnailPath ? (
            <img
              src={`/dropshipping/api/ad-studio/media/${thumbnailPath}`}
              alt="Clip thumbnail"
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <span className="text-neutral-700 text-2xl">&#9654;</span>
          )}

          {/* Video overlay (on top, shown on hover) */}
          {mediaUrl && (
            <video
              ref={videoRef}
              src={mediaUrl}
              muted
              playsInline
              loop
              className={`absolute inset-0 w-full h-full object-cover transition-opacity z-[1] ${
                hovering ? "opacity-100" : "opacity-0 pointer-events-none"
              }`}
            />
          )}

          {/* Duration badge */}
          {!hovering && (
            <span className="absolute bottom-1 right-1 bg-black/80 text-[10px] px-1.5 py-0.5 rounded">
              {formatDuration(durationSec)}
            </span>
          )}

          {/* Label badge */}
          {label && !hovering && (
            <span
              className={`absolute top-1 left-1 text-[10px] px-1.5 py-0.5 rounded ${labelColors[label] || "bg-neutral-700 text-neutral-300"}`}
            >
              {label}
            </span>
          )}

          {/* Selection indicator */}
          {selected !== undefined && !hovering && (
            <div className="absolute top-1 right-1">
              <div
                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                  selected
                    ? "bg-blue-500 border-blue-500"
                    : "border-neutral-500 bg-black/50"
                }`}
              >
                {selected && (
                  <svg
                    className="w-3 h-3 text-white"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={3}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                )}
              </div>
            </div>
          )}

          {/* Fullscreen button (visible on hover) */}
          {hovering && mediaUrl && (
            <button
              className="absolute bottom-1 right-1 bg-black/70 hover:bg-black/90 text-white p-1 rounded transition-colors z-[2]"
              title="Open fullscreen"
              onClick={(e) => {
                e.stopPropagation();
                handleMouseLeave();
                setFullscreen(true);
              }}
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5v-4m0 4h-4m4 0l-5-5" />
              </svg>
            </button>
          )}
        </div>

        {/* Info + Actions */}
        <div className="p-2">
          {sourceTitle && (
            <p className="text-[10px] text-neutral-500 truncate mb-1">
              {sourceTitle}
            </p>
          )}

          <div className="flex items-center gap-1.5">
            {/* Favorite */}
            {onToggleFavorite && (
              <button
                onClick={onToggleFavorite}
                className={`text-sm ${favorite ? "text-yellow-400" : "text-neutral-600 hover:text-yellow-400"} transition-colors`}
                title={favorite ? "Unfavorite" : "Favorite"}
              >
                {favorite ? "\u2605" : "\u2606"}
              </button>
            )}

            {/* Label dropdown */}
            {onLabelChange && (
              <div className="relative">
                <button
                  onClick={() => setShowLabelMenu(!showLabelMenu)}
                  className="text-[10px] border border-neutral-700 text-neutral-400 hover:text-white px-1.5 py-0.5 rounded transition-colors"
                >
                  {label || "label"}
                </button>
                {showLabelMenu && (
                  <div className="absolute top-full left-0 mt-1 bg-neutral-800 border border-neutral-700 rounded-md shadow-lg z-10 min-w-[100px]">
                    {LABEL_OPTIONS.map((l) => (
                      <button
                        key={l}
                        onClick={() => {
                          onLabelChange(label === l ? null : l);
                          setShowLabelMenu(false);
                        }}
                        className={`block w-full text-left text-xs px-3 py-1.5 hover:bg-neutral-700 ${
                          label === l ? "text-blue-400" : "text-neutral-300"
                        }`}
                      >
                        {l}
                      </button>
                    ))}
                    {label && (
                      <button
                        onClick={() => {
                          onLabelChange(null);
                          setShowLabelMenu(false);
                        }}
                        className="block w-full text-left text-xs px-3 py-1.5 hover:bg-neutral-700 text-red-400 border-t border-neutral-700"
                      >
                        clear
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="flex-1" />

            {/* Download */}
            {mediaUrl && (
              <a
                href={mediaUrl}
                download
                className="text-xs text-neutral-600 hover:text-blue-400 transition-colors"
                title="Download clip"
                onClick={(e) => e.stopPropagation()}
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V3" />
                </svg>
              </a>
            )}

            {/* Delete */}
            {onDelete && (
              <button
                onClick={onDelete}
                className="text-xs text-neutral-600 hover:text-red-400 transition-colors"
                title="Delete clip"
              >
                &times;
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Fullscreen modal */}
      {fullscreen && mediaUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
          onClick={() => setFullscreen(false)}
        >
          <button
            className="absolute top-4 right-4 text-white/70 hover:text-white text-2xl z-10"
            onClick={() => setFullscreen(false)}
          >
            &times;
          </button>
          <video
            src={mediaUrl}
            autoPlay
            controls
            playsInline
            className="max-h-[90vh] max-w-[90vw] rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}
