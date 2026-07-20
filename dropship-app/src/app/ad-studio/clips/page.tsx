"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { ClipCard } from "@/components/clip-card";
import { useToast } from "@/components/toast";

interface Clip {
  id: string;
  sourceVideoId: string;
  thumbnailPath: string | null;
  localPath: string;
  durationSec: number;
  startTimeSec: number;
  endTimeSec: number;
  label: string | null;
  favorite: boolean;
  sortOrder: number;
  sourceVideo?: { title: string | null; platform: string };
}

interface SourceVideoOption {
  id: string;
  title: string | null;
  platform: string;
}

function ClipLibraryContent() {
  const searchParams = useSearchParams();
  const productId = searchParams.get("product");
  const { toast } = useToast();

  const [clips, setClips] = useState<Clip[]>([]);
  const [loading, setLoading] = useState(true);
  const [sourceVideos, setSourceVideos] = useState<SourceVideoOption[]>([]);
  // Filters
  const [filterSource, setFilterSource] = useState("");
  const [filterLabel, setFilterLabel] = useState("");
  const [filterFavorite, setFilterFavorite] = useState(false);
  const [sort, setSort] = useState("newest");

  const loadClips = useCallback(() => {
    if (!productId) return;
    const params = new URLSearchParams({ productId, sort });
    if (filterLabel) params.set("label", filterLabel);
    if (filterFavorite) params.set("favorite", "true");
    if (filterSource) params.set("sourceVideoId", filterSource);

    fetch(`/dropshipping/api/ad-studio/clips?${params}`)
      .then((r) => r.json())
      .then(setClips)
      .finally(() => setLoading(false));
  }, [productId, filterLabel, filterFavorite, filterSource, sort]);

  useEffect(() => {
    loadClips();
  }, [loadClips]);

  // Load source videos for filter dropdown
  useEffect(() => {
    if (!productId) return;
    fetch(`/dropshipping/api/ad-studio/videos?productId=${productId}`)
      .then((r) => r.json())
      .then((vids: SourceVideoOption[]) => setSourceVideos(vids));
  }, [productId]);

  const handleLabelChange = async (clipId: string, label: string | null) => {
    try {
      await fetch("/dropshipping/api/ad-studio/clips", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: clipId, label }),
      });
      loadClips();
    } catch {
      toast("error", "Failed to update label");
    }
  };

  const handleToggleFavorite = async (clip: Clip) => {
    try {
      await fetch("/dropshipping/api/ad-studio/clips", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: clip.id, favorite: !clip.favorite }),
      });
      loadClips();
    } catch {
      toast("error", "Failed to update");
    }
  };

  const handleDelete = async (clipId: string) => {
    try {
      await fetch(`/dropshipping/api/ad-studio/clips/${clipId}`, { method: "DELETE" });
      loadClips();
    } catch {
      toast("error", "Failed to delete");
    }
  };

  if (!productId) {
    return (
      <div className="p-6 text-neutral-500 text-sm">
        Select a product to view clips.
      </div>
    );
  }

  return (
    <div className="p-6">
      <h2 className="text-lg font-semibold mb-1">Clip Library</h2>
      <p className="text-neutral-500 text-xs mb-4">
        {clips.length} clips extracted from source videos.
      </p>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <select
          value={filterSource}
          onChange={(e) => setFilterSource(e.target.value)}
          className="bg-neutral-800 border border-neutral-700 rounded-md px-2 py-1.5 text-xs"
        >
          <option value="">All videos</option>
          {sourceVideos.map((v) => (
            <option key={v.id} value={v.id}>
              {v.title || v.id} ({v.platform})
            </option>
          ))}
        </select>

        <select
          value={filterLabel}
          onChange={(e) => setFilterLabel(e.target.value)}
          className="bg-neutral-800 border border-neutral-700 rounded-md px-2 py-1.5 text-xs"
        >
          <option value="">All labels</option>
          <option value="hook">hook</option>
          <option value="demo">demo</option>
          <option value="cta">cta</option>
          <option value="testimonial">testimonial</option>
          <option value="b-roll">b-roll</option>
        </select>

        <label className="flex items-center gap-1.5 text-xs text-neutral-400">
          <input
            type="checkbox"
            checked={filterFavorite}
            onChange={(e) => setFilterFavorite(e.target.checked)}
            className="accent-yellow-400"
          />
          Favorites only
        </label>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="bg-neutral-800 border border-neutral-700 rounded-md px-2 py-1.5 text-xs"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="duration">Longest first</option>
        </select>

      </div>

      {/* Clip grid */}
      {loading ? (
        <p className="text-neutral-500 text-sm">Loading clips...</p>
      ) : clips.length === 0 ? (
        <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-6">
          <p className="text-sm text-neutral-400">
            No clips yet. Go to the Discover tab to find and extract clips from
            videos.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
          {clips.map((clip) => (
            <ClipCard
              key={clip.id}
              id={clip.id}
              thumbnailPath={clip.thumbnailPath}
              localPath={clip.localPath}
              durationSec={clip.durationSec}
              label={clip.label}
              favorite={clip.favorite}
              sourceTitle={clip.sourceVideo?.title}
              onToggleFavorite={() => handleToggleFavorite(clip)}
              onLabelChange={(label) => handleLabelChange(clip.id, label)}
              onDelete={() => handleDelete(clip.id)}
            />
          ))}
        </div>
      )}

    </div>
  );
}

export default function ClipLibraryPage() {
  return (
    <Suspense>
      <ClipLibraryContent />
    </Suspense>
  );
}
