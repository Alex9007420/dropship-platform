"use client";

import { useState } from "react";

interface VideoCardProps {
  title: string;
  author?: string;
  platform: string;
  thumbnailUrl?: string | null;
  durationSec?: number | null;
  status?: string;
  clipCount?: number;
  errorMessage?: string | null;
  localPath?: string | null;
  transcript?: string | null;
  visualAnalysis?: string | null;
  analysisStatus?: string | null;
  analysisError?: string | null;
  onDownload?: () => void;
  onExtractClips?: () => void;
  onDelete?: () => void;
  onOpen?: () => void;
  onAnalyze?: () => void;
}

const platformBadge: Record<string, string> = {
  tiktok: "bg-pink-900/40 text-pink-400",
  instagram: "bg-purple-900/40 text-purple-400",
  youtube: "bg-red-900/40 text-red-400",
};

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const statusStyles: Record<string, string> = {
  discovered: "bg-neutral-800 text-neutral-400",
  downloading: "bg-blue-900/30 text-blue-400",
  downloaded: "bg-green-900/30 text-green-400",
  extracting: "bg-yellow-900/30 text-yellow-400",
  ready: "bg-green-900/30 text-green-400",
  error: "bg-red-900/30 text-red-400",
};

const Spinner = () => (
  <svg
    className="inline w-3 h-3 animate-spin mr-1"
    viewBox="0 0 24 24"
    fill="none"
  >
    <circle
      cx="12"
      cy="12"
      r="10"
      stroke="currentColor"
      strokeWidth="3"
      opacity="0.2"
    />
    <path
      d="M12 2a10 10 0 0 1 10 10"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
    />
  </svg>
);

export function VideoCard({
  title,
  author,
  platform,
  thumbnailUrl,
  durationSec,
  status,
  clipCount,
  errorMessage,
  localPath,
  transcript,
  visualAnalysis,
  analysisStatus,
  analysisError,
  onDownload,
  onExtractClips,
  onDelete,
  onOpen,
  onAnalyze,
}: VideoCardProps) {
  const isProcessing = status === "downloading" || status === "extracting";
  const isAnalyzing = analysisStatus === "analyzing";
  const hasAnalysis = transcript || visualAnalysis;
  const [showAnalysis, setShowAnalysis] = useState(false);

  const parsedVisual = visualAnalysis
    ? (() => {
        try {
          return JSON.parse(visualAnalysis) as {
            characters?: string;
            settings?: string;
            summary?: string;
          };
        } catch {
          return null;
        }
      })()
    : null;

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-lg overflow-hidden">
      {/* Thumbnail */}
      <div
        className="relative aspect-[9/16] max-h-48 bg-neutral-950 flex items-center justify-center cursor-pointer"
        onClick={onOpen}
      >
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt={title}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-neutral-700 text-3xl">&#9654;</span>
        )}
        {durationSec != null && (
          <span className="absolute bottom-1 right-1 bg-black/80 text-xs px-1.5 py-0.5 rounded">
            {formatDuration(durationSec)}
          </span>
        )}
        <span
          className={`absolute top-1 left-1 text-[10px] px-1.5 py-0.5 rounded ${platformBadge[platform] || "bg-neutral-800 text-neutral-400"}`}
        >
          {platform}
        </span>
      </div>

      {/* Info */}
      <div className="p-3">
        <p className="text-sm font-medium truncate" title={title}>
          {title}
        </p>
        {author && (
          <p className="text-xs text-neutral-500 truncate">@{author}</p>
        )}

        {/* Status */}
        {status && (
          <div className="mt-2 flex items-center gap-2">
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded ${statusStyles[status] || ""}`}
            >
              {isProcessing && <Spinner />}
              {status}
            </span>
            {clipCount != null && clipCount > 0 && (
              <span className="text-[10px] text-neutral-500">
                {clipCount} clips
              </span>
            )}
          </div>
        )}

        {errorMessage && (
          <p className="text-xs text-red-400 mt-1 truncate" title={errorMessage}>
            {errorMessage}
          </p>
        )}

        {/* Analysis status */}
        {isAnalyzing && (
          <div className="mt-1 flex items-center text-[10px] text-violet-400">
            <Spinner />
            Analyzing...
          </div>
        )}
        {analysisError && (
          <p
            className="text-xs text-red-400 mt-1 truncate"
            title={analysisError}
          >
            {analysisError}
          </p>
        )}

        {/* Actions */}
        <div className="mt-3 flex gap-2 flex-wrap">
          {status === "discovered" && onDownload && (
            <button
              onClick={onDownload}
              className="text-xs bg-blue-600 hover:bg-blue-700 px-2.5 py-1 rounded transition-colors"
            >
              Download
            </button>
          )}
          {status === "downloaded" && onExtractClips && (
            <button
              onClick={onExtractClips}
              className="text-xs bg-blue-600 hover:bg-blue-700 px-2.5 py-1 rounded transition-colors"
            >
              Extract Clips
            </button>
          )}
          {(status === "downloaded" || status === "ready") &&
            onAnalyze &&
            !isAnalyzing &&
            analysisStatus !== "done" && (
              <button
                onClick={onAnalyze}
                className="text-xs bg-violet-600 hover:bg-violet-700 px-2.5 py-1 rounded transition-colors"
              >
                Analyze
              </button>
            )}
          {(status === "downloaded" || status === "ready") && localPath && (
            <a
              href={`/dropshipping/api/ad-studio/media/${localPath}?dl=1`}
              download
              className="text-xs border border-neutral-700 text-neutral-400 hover:text-white hover:border-neutral-500 px-2.5 py-1 rounded transition-colors"
            >
              Save to PC
            </a>
          )}
          {status === "error" && onDownload && (
            <button
              onClick={onDownload}
              className="text-xs bg-blue-600 hover:bg-blue-700 px-2.5 py-1 rounded transition-colors"
            >
              Retry
            </button>
          )}
          {analysisStatus === "error" && onAnalyze && (
            <button
              onClick={onAnalyze}
              className="text-xs bg-violet-600 hover:bg-violet-700 px-2.5 py-1 rounded transition-colors"
            >
              Retry Analysis
            </button>
          )}
          {onDelete && !isProcessing && (
            <button
              onClick={onDelete}
              className="text-xs border border-neutral-700 text-neutral-400 hover:text-red-400 hover:border-red-800 px-2.5 py-1 rounded transition-colors"
            >
              Delete
            </button>
          )}
        </div>

        {/* Analysis results */}
        {hasAnalysis && (
          <div className="mt-3 border-t border-neutral-800 pt-2">
            <button
              onClick={() => setShowAnalysis(!showAnalysis)}
              className="text-[10px] text-violet-400 hover:text-violet-300 flex items-center gap-1"
            >
              <span className={`transition-transform ${showAnalysis ? "rotate-90" : ""}`}>
                &#9654;
              </span>
              Analysis
            </button>
            {showAnalysis && (
              <div className="mt-2 space-y-2">
                {parsedVisual?.summary && (
                  <p className="text-xs text-neutral-300 italic">
                    {parsedVisual.summary}
                  </p>
                )}
                {parsedVisual?.characters && (
                  <div>
                    <p className="text-[10px] text-neutral-500 uppercase tracking-wider mb-0.5">
                      Characters
                    </p>
                    <p className="text-xs text-neutral-300">
                      {parsedVisual.characters}
                    </p>
                  </div>
                )}
                {parsedVisual?.settings && (
                  <div>
                    <p className="text-[10px] text-neutral-500 uppercase tracking-wider mb-0.5">
                      Settings
                    </p>
                    <p className="text-xs text-neutral-300">
                      {parsedVisual.settings}
                    </p>
                  </div>
                )}
                {transcript && (
                  <div>
                    <p className="text-[10px] text-neutral-500 uppercase tracking-wider mb-0.5">
                      Transcript
                    </p>
                    <p className="text-xs text-neutral-400 max-h-32 overflow-y-auto whitespace-pre-wrap">
                      {transcript}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Simplified card for search results (not yet saved) */
export function DiscoverResultCard({
  title,
  author,
  platform,
  thumbnailUrl,
  durationSec,
  onSave,
  onOpenUrl,
}: {
  title: string;
  author: string;
  platform: string;
  thumbnailUrl: string | null;
  durationSec: number | null;
  onSave: () => void;
  onOpenUrl: () => void;
}) {
  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-lg overflow-hidden">
      <div className="relative aspect-[9/16] max-h-48 bg-neutral-950 flex items-center justify-center">
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt={title}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-neutral-700 text-3xl">&#9654;</span>
        )}
        {durationSec != null && (
          <span className="absolute bottom-1 right-1 bg-black/80 text-xs px-1.5 py-0.5 rounded">
            {formatDuration(durationSec)}
          </span>
        )}
        <span
          className={`absolute top-1 left-1 text-[10px] px-1.5 py-0.5 rounded ${platformBadge[platform] || "bg-neutral-800 text-neutral-400"}`}
        >
          {platform}
        </span>
      </div>
      <div className="p-3">
        <p className="text-sm font-medium truncate" title={title}>
          {title}
        </p>
        <p className="text-xs text-neutral-500 truncate">@{author}</p>
        <div className="mt-3 flex gap-2">
          <button
            onClick={onSave}
            className="text-xs bg-white text-black hover:bg-neutral-200 px-2.5 py-1 rounded transition-colors font-medium"
          >
            Save
          </button>
          <button
            onClick={onOpenUrl}
            className="text-xs border border-neutral-700 text-neutral-400 hover:text-white px-2.5 py-1 rounded transition-colors"
          >
            Open
          </button>
        </div>
      </div>
    </div>
  );
}
