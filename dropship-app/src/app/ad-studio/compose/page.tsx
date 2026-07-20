"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { TimelineEditor } from "@/components/timeline-editor";
import { ClipPicker } from "@/components/clip-picker";
import { VideoPlayer } from "@/components/video-player";
import { useToast } from "@/components/toast";
import Link from "next/link";

interface ClipData {
  id: string;
  localPath: string;
  thumbnailPath: string | null;
  durationSec: number;
  label: string | null;
}

interface CompositionClip {
  id: string;
  clipId: string;
  sortOrder: number;
  transition: string;
  clip: ClipData;
}

interface Voiceover {
  id: string;
  voiceName: string | null;
  status: string;
  durationSec: number | null;
  script: string;
}

interface Composition {
  id: string;
  name: string;
  status: string;
  aspectRatio: string;
  outputPath: string | null;
  durationSec: number | null;
  voiceoverId: string | null;
  errorMessage: string | null;
  clips: CompositionClip[];
  voiceover: Voiceover | null;
}

const statusStyles: Record<string, string> = {
  draft: "bg-neutral-800 text-neutral-400",
  rendering: "bg-blue-900/30 text-blue-400",
  rendered: "bg-green-900/30 text-green-400",
  error: "bg-red-900/30 text-red-400",
};

function ComposeContent() {
  const searchParams = useSearchParams();
  const productId = searchParams.get("product");
  const { toast } = useToast();

  const [compositions, setCompositions] = useState<Composition[]>([]);
  const [activeComp, setActiveComp] = useState<Composition | null>(null);
  const [voiceovers, setVoiceovers] = useState<Voiceover[]>([]);
  const [loading, setLoading] = useState(true);
  const [showClipPicker, setShowClipPicker] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");

  // Load compositions
  const loadCompositions = useCallback(() => {
    if (!productId) return;
    fetch(`/dropshipping/api/ad-studio/compositions?productId=${productId}`)
      .then((r) => r.json())
      .then((data: Composition[]) => {
        setCompositions(data);
        // If active comp exists, refresh it
        if (activeComp) {
          const updated = data.find((c) => c.id === activeComp.id);
          if (updated) setActiveComp(updated);
        }
      })
      .finally(() => setLoading(false));
  }, [productId, activeComp]);

  useEffect(() => {
    loadCompositions();
  }, [productId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load voiceovers for dropdown
  useEffect(() => {
    if (!productId) return;
    fetch(`/dropshipping/api/ad-studio/voiceovers?productId=${productId}`)
      .then((r) => r.json())
      .then((data: Voiceover[]) =>
        setVoiceovers(data.filter((v) => v.status === "ready"))
      );
  }, [productId]);

  // Poll for rendering status
  useEffect(() => {
    const rendering = compositions.filter((c) => c.status === "rendering");
    if (rendering.length === 0) return;
    const interval = setInterval(loadCompositions, 2000);
    return () => clearInterval(interval);
  }, [compositions, loadCompositions]);

  const handleCreate = async () => {
    if (!productId || !newName.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/dropshipping/api/ad-studio/compositions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, name: newName.trim() }),
      });
      const comp = await res.json();
      setNewName("");
      setActiveComp(comp);
      loadCompositions();
    } catch {
      toast("error", "Failed to create composition");
    } finally {
      setCreating(false);
    }
  };

  const handleAddClips = async (
    clips: Array<{ id: string; thumbnailPath: string | null; durationSec: number; label: string | null; localPath: string }>
  ) => {
    if (!activeComp) return;
    setShowClipPicker(false);
    for (const clip of clips) {
      await fetch(`/dropshipping/api/ad-studio/compositions/${activeComp.id}/clips`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clipId: clip.id }),
      });
    }
    // Refresh active composition
    const res = await fetch(
      `/dropshipping/api/ad-studio/compositions/${activeComp.id}`
    );
    const updated = await res.json();
    setActiveComp(updated);
    loadCompositions();
  };

  const handleRemoveClip = async (compositionClipId: string) => {
    if (!activeComp) return;
    const compClip = activeComp.clips.find((c) => c.id === compositionClipId);
    if (!compClip) return;

    await fetch(
      `/dropshipping/api/ad-studio/compositions/${activeComp.id}/clips?clipId=${compClip.clipId}`,
      { method: "DELETE" }
    );

    const res = await fetch(
      `/dropshipping/api/ad-studio/compositions/${activeComp.id}`
    );
    const updated = await res.json();
    setActiveComp(updated);
  };

  const handleReorder = async (
    reordered: Array<{
      id: string;
      sortOrder: number;
      transition: string;
    }>
  ) => {
    if (!activeComp) return;
    // Optimistic update
    setActiveComp((prev) => {
      if (!prev) return prev;
      const clipMap = new Map(prev.clips.map((c) => [c.id, c]));
      const newClips = reordered.map((r) => ({
        ...clipMap.get(r.id)!,
        sortOrder: r.sortOrder,
      }));
      return { ...prev, clips: newClips };
    });

    await fetch(`/dropshipping/api/ad-studio/compositions/${activeComp.id}/clips`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clips: reordered.map((c) => ({
          id: c.id,
          sortOrder: c.sortOrder,
        })),
      }),
    });
  };

  const handleTransitionChange = async (
    compositionClipId: string,
    transition: string
  ) => {
    if (!activeComp) return;
    const clip = activeComp.clips.find((c) => c.id === compositionClipId);
    if (!clip) return;

    await fetch(`/dropshipping/api/ad-studio/compositions/${activeComp.id}/clips`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clips: [{ id: compositionClipId, sortOrder: clip.sortOrder, transition }],
      }),
    });

    setActiveComp((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        clips: prev.clips.map((c) =>
          c.id === compositionClipId ? { ...c, transition } : c
        ),
      };
    });
  };

  const handleAspectChange = async (aspectRatio: string) => {
    if (!activeComp) return;
    await fetch(`/dropshipping/api/ad-studio/compositions/${activeComp.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aspectRatio }),
    });
    setActiveComp((prev) => (prev ? { ...prev, aspectRatio } : prev));
  };

  const handleVoiceoverChange = async (voiceoverId: string | null) => {
    if (!activeComp) return;
    await fetch(`/dropshipping/api/ad-studio/compositions/${activeComp.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ voiceoverId }),
    });
    const vo = voiceovers.find((v) => v.id === voiceoverId) || null;
    setActiveComp((prev) =>
      prev ? { ...prev, voiceoverId, voiceover: vo } : prev
    );
  };

  const handleRender = async () => {
    if (!activeComp) return;
    try {
      await fetch(
        `/dropshipping/api/ad-studio/compositions/${activeComp.id}/render`,
        { method: "POST" }
      );
      toast("success", "Rendering started");
      loadCompositions();
    } catch {
      toast("error", "Failed to start render");
    }
  };

  const handleDelete = async (compId: string) => {
    try {
      await fetch(`/dropshipping/api/ad-studio/compositions/${compId}`, {
        method: "DELETE",
      });
      if (activeComp?.id === compId) setActiveComp(null);
      loadCompositions();
    } catch {
      toast("error", "Failed to delete");
    }
  };

  if (!productId) {
    return (
      <div className="p-6 text-neutral-500 text-sm">
        Select a product to compose ads.
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="flex gap-6 h-[calc(100vh-180px)]">
        {/* Left panel — editor */}
        <div className="flex-1 overflow-auto space-y-5">
          {/* Create new / select existing */}
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <label className="block text-xs text-neutral-400 mb-1.5">
                New Composition
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ad name..."
                className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500"
                onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              />
            </div>
            <button
              onClick={handleCreate}
              disabled={creating || !newName.trim()}
              className="bg-white text-black px-4 py-2 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50"
            >
              Create
            </button>
          </div>

          {/* Existing compositions list */}
          {compositions.length > 0 && (
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">
                Compositions
              </label>
              <div className="space-y-1">
                {compositions.map((comp) => (
                  <div
                    key={comp.id}
                    onClick={() => setActiveComp(comp)}
                    className={`flex items-center justify-between px-3 py-2 rounded-md cursor-pointer transition-colors ${
                      activeComp?.id === comp.id
                        ? "bg-neutral-800 border border-neutral-600"
                        : "bg-neutral-900 border border-neutral-800 hover:border-neutral-700"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-sm">{comp.name}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded ${statusStyles[comp.status] || ""}`}
                      >
                        {comp.status}
                      </span>
                      <span className="text-[10px] text-neutral-500">
                        {comp.clips.length} clips
                      </span>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(comp.id);
                      }}
                      className="text-neutral-600 hover:text-red-400 text-sm"
                    >
                      &times;
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Active composition editor */}
          {activeComp && (
            <div className="space-y-4 border-t border-neutral-800 pt-4">
              <h3 className="text-sm font-semibold">{activeComp.name}</h3>

              {/* Aspect ratio */}
              <div>
                <label className="block text-xs text-neutral-400 mb-1.5">
                  Aspect Ratio
                </label>
                <div className="flex gap-2">
                  {["9:16", "1:1", "16:9"].map((ar) => (
                    <button
                      key={ar}
                      onClick={() => handleAspectChange(ar)}
                      className={`text-xs px-3 py-1.5 rounded border transition-colors ${
                        activeComp.aspectRatio === ar
                          ? "bg-white text-black border-white"
                          : "border-neutral-700 text-neutral-400 hover:text-white hover:border-neutral-500"
                      }`}
                    >
                      {ar}
                      <span className="ml-1 text-[10px] opacity-60">
                        {ar === "9:16"
                          ? "TikTok"
                          : ar === "1:1"
                            ? "Feed"
                            : "YouTube"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Timeline */}
              <TimelineEditor
                clips={activeComp.clips.map((cc) => ({
                  id: cc.id,
                  clipId: cc.clipId,
                  thumbnailPath: cc.clip.thumbnailPath,
                  durationSec: cc.clip.durationSec,
                  label: cc.clip.label,
                  transition: cc.transition,
                  sortOrder: cc.sortOrder,
                }))}
                onReorder={handleReorder}
                onRemove={handleRemoveClip}
                onTransitionChange={handleTransitionChange}
                onAddClips={() => setShowClipPicker(true)}
              />

              {/* Voiceover */}
              <div>
                <label className="block text-xs text-neutral-400 mb-1.5">
                  Voiceover
                </label>
                {voiceovers.length === 0 ? (
                  <p className="text-xs text-neutral-500">
                    No voiceovers available.{" "}
                    <Link
                      href={`/ad-studio/voiceovers?product=${productId}`}
                      className="text-blue-400 hover:underline"
                    >
                      Generate one
                    </Link>
                  </p>
                ) : (
                  <select
                    value={activeComp.voiceoverId || ""}
                    onChange={(e) =>
                      handleVoiceoverChange(e.target.value || null)
                    }
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500"
                  >
                    <option value="">No voiceover</option>
                    {voiceovers.map((vo) => (
                      <option key={vo.id} value={vo.id}>
                        {vo.voiceName || "Voice"} —{" "}
                        {vo.script.substring(0, 50)}...
                        {vo.durationSec != null &&
                          ` (${Math.floor(vo.durationSec)}s)`}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Render button */}
              <button
                onClick={handleRender}
                disabled={
                  activeComp.clips.length === 0 ||
                  activeComp.status === "rendering"
                }
                className="w-full bg-white text-black px-4 py-2.5 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {activeComp.status === "rendering"
                  ? "Rendering..."
                  : "Render Ad"}
              </button>

              {activeComp.errorMessage && (
                <div className="bg-red-950/30 border border-red-900 rounded-lg p-3">
                  <p className="text-xs text-red-400">
                    {activeComp.errorMessage}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right panel — preview */}
        <div className="w-80 flex-shrink-0 space-y-4">
          <h3 className="text-sm font-semibold">Preview</h3>

          {activeComp?.status === "rendered" && activeComp.outputPath ? (
            <div>
              <VideoPlayer
                src={`/dropshipping/api/ad-studio/media/${activeComp.outputPath}`}
                className="w-full"
              />
              <div className="mt-2 flex items-center justify-between">
                <span className="text-xs text-neutral-500">
                  {activeComp.durationSec != null &&
                    `${Math.floor(activeComp.durationSec)}s`}{" "}
                  · {activeComp.aspectRatio}
                </span>
                <a
                  href={`/dropshipping/api/ad-studio/media/${activeComp.outputPath}`}
                  download
                  className="text-xs text-blue-400 hover:underline"
                >
                  Download
                </a>
              </div>
            </div>
          ) : activeComp?.status === "rendering" ? (
            <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-6 text-center">
              <svg
                className="w-8 h-8 animate-spin text-neutral-500 mx-auto mb-2"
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
              <p className="text-sm text-neutral-400">Rendering...</p>
            </div>
          ) : (
            <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-6 text-center">
              <p className="text-sm text-neutral-500">
                {activeComp
                  ? "Add clips and render to preview"
                  : "Select a composition to preview"}
              </p>
            </div>
          )}

          {/* Previously rendered compositions */}
          {compositions.filter((c) => c.status === "rendered").length > 0 && (
            <div>
              <label className="block text-xs text-neutral-400 mb-2">
                Rendered Ads
              </label>
              <div className="space-y-2">
                {compositions
                  .filter((c) => c.status === "rendered" && c.outputPath)
                  .map((comp) => (
                    <div
                      key={comp.id}
                      className="bg-neutral-900 border border-neutral-800 rounded-md p-3 flex items-center justify-between"
                    >
                      <div>
                        <p className="text-sm">{comp.name}</p>
                        <p className="text-[10px] text-neutral-500">
                          {comp.durationSec != null &&
                            `${Math.floor(comp.durationSec)}s`}{" "}
                          · {comp.aspectRatio} · {comp.clips.length} clips
                        </p>
                      </div>
                      <a
                        href={`/dropshipping/api/ad-studio/media/${comp.outputPath}`}
                        download
                        className="text-xs text-blue-400 hover:underline"
                      >
                        Download
                      </a>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Clip picker modal */}
      {showClipPicker && productId && (
        <ClipPicker
          productId={productId}
          onSelect={handleAddClips}
          onClose={() => setShowClipPicker(false)}
          excludeIds={activeComp?.clips.map((c) => c.clipId) || []}
        />
      )}
    </div>
  );
}

export default function ComposePage() {
  return (
    <Suspense>
      <ComposeContent />
    </Suspense>
  );
}
