"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { VoiceoverPlayer } from "@/components/voiceover-player";
import { useToast } from "@/components/toast";

interface Voice {
  voice_id: string;
  name: string;
  preview_url: string | null;
  category: string;
  labels: Record<string, string>;
}

interface VoiceoverRecord {
  id: string;
  productId: string;
  script: string;
  voiceId: string;
  voiceName: string | null;
  localPath: string | null;
  durationSec: number | null;
  status: string;
  errorMessage: string | null;
  createdAt: string;
}

const statusStyles: Record<string, string> = {
  draft: "bg-neutral-800 text-neutral-400",
  generating: "bg-blue-900/30 text-blue-400",
  ready: "bg-green-900/30 text-green-400",
  error: "bg-red-900/30 text-red-400",
};

function VoiceoversContent() {
  const searchParams = useSearchParams();
  const productId = searchParams.get("product");
  const { toast } = useToast();

  const [voices, setVoices] = useState<Voice[]>([]);
  const [voiceovers, setVoiceovers] = useState<VoiceoverRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [voicesLoading, setVoicesLoading] = useState(true);

  // Form state
  const [script, setScript] = useState("");
  const [selectedVoice, setSelectedVoice] = useState("");
  const [generating, setGenerating] = useState(false);

  // Load voices
  useEffect(() => {
    fetch("/dropshipping/api/ad-studio/voices")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setVoices(data);
          if (data.length > 0) setSelectedVoice(data[0].voice_id);
        }
      })
      .finally(() => setVoicesLoading(false));
  }, []);

  // Load voiceovers
  const loadVoiceovers = useCallback(() => {
    if (!productId) return;
    fetch(`/dropshipping/api/ad-studio/voiceovers?productId=${productId}`)
      .then((r) => r.json())
      .then(setVoiceovers)
      .finally(() => setLoading(false));
  }, [productId]);

  useEffect(() => {
    loadVoiceovers();
  }, [loadVoiceovers]);

  // Poll for generating voiceovers
  useEffect(() => {
    const active = voiceovers.filter((v) => v.status === "generating");
    if (active.length === 0) return;
    const interval = setInterval(loadVoiceovers, 2000);
    return () => clearInterval(interval);
  }, [voiceovers, loadVoiceovers]);

  const handleGenerate = async () => {
    if (!productId || !script.trim() || !selectedVoice) return;
    setGenerating(true);

    try {
      const voiceName =
        voices.find((v) => v.voice_id === selectedVoice)?.name || null;

      // Create voiceover record
      const createRes = await fetch("/dropshipping/api/ad-studio/voiceovers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          script: script.trim(),
          voiceId: selectedVoice,
          voiceName,
        }),
      });

      if (!createRes.ok) {
        toast("error", "Failed to create voiceover");
        return;
      }

      const voiceover = await createRes.json();

      // Trigger generation
      await fetch(`/dropshipping/api/ad-studio/voiceovers/${voiceover.id}/generate`, {
        method: "POST",
      });

      setScript("");
      toast("success", "Voiceover generation started");
      loadVoiceovers();
    } catch {
      toast("error", "Failed to generate voiceover");
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await fetch(`/dropshipping/api/ad-studio/voiceovers/${id}`, { method: "DELETE" });
      loadVoiceovers();
    } catch {
      toast("error", "Failed to delete");
    }
  };

  const handleRegenerate = async (id: string) => {
    try {
      await fetch(`/dropshipping/api/ad-studio/voiceovers/${id}/generate`, {
        method: "POST",
      });
      loadVoiceovers();
    } catch {
      toast("error", "Failed to regenerate");
    }
  };

  if (!productId) {
    return (
      <div className="p-6 text-neutral-500 text-sm">
        Select a product to manage voiceovers.
      </div>
    );
  }

  return (
    <div className="p-6 space-y-8">
      {/* Generation form */}
      <section>
        <h2 className="text-lg font-semibold mb-1">Generate Voiceover</h2>
        <p className="text-neutral-500 text-xs mb-3">
          Write a script and generate AI voiceover using ElevenLabs.
        </p>

        <div className="space-y-3 max-w-2xl">
          <div>
            <label className="block text-xs text-neutral-400 mb-1.5">
              Script
            </label>
            <textarea
              value={script}
              onChange={(e) => setScript(e.target.value)}
              rows={5}
              placeholder="Write your ad script here... e.g. 'Are you tired of looking tired? This revolutionary device uses microcurrent technology to...'"
              className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500 resize-y"
            />
          </div>

          <div>
            <label className="block text-xs text-neutral-400 mb-1.5">
              Voice
            </label>
            {voicesLoading ? (
              <p className="text-xs text-neutral-500">Loading voices...</p>
            ) : voices.length === 0 ? (
              <p className="text-xs text-red-400">
                No voices available. Check your ELEVENLABS_API_KEY in .env
              </p>
            ) : (
              <select
                value={selectedVoice}
                onChange={(e) => setSelectedVoice(e.target.value)}
                className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500"
              >
                {voices.map((v) => (
                  <option key={v.voice_id} value={v.voice_id}>
                    {v.name}{" "}
                    {v.labels?.gender ? `(${v.labels.gender})` : ""}{" "}
                    {v.labels?.accent ? `- ${v.labels.accent}` : ""}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Preview selected voice */}
          {selectedVoice && (
            <div>
              {(() => {
                const voice = voices.find(
                  (v) => v.voice_id === selectedVoice
                );
                if (voice?.preview_url) {
                  return (
                    <div>
                      <label className="block text-xs text-neutral-400 mb-1.5">
                        Voice preview
                      </label>
                      <VoiceoverPlayer src={voice.preview_url} compact />
                    </div>
                  );
                }
                return null;
              })()}
            </div>
          )}

          <button
            onClick={handleGenerate}
            disabled={
              generating || !script.trim() || !selectedVoice || voicesLoading
            }
            className="bg-white text-black px-4 py-2 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {generating ? "Creating..." : "Generate Voiceover"}
          </button>
        </div>
      </section>

      {/* Voiceover gallery */}
      <section>
        <h2 className="text-lg font-semibold mb-1">Voiceovers</h2>
        <p className="text-neutral-500 text-xs mb-3">
          {voiceovers.length} voiceover{voiceovers.length !== 1 ? "s" : ""}{" "}
          generated.
        </p>

        {loading ? (
          <p className="text-neutral-500 text-sm">Loading...</p>
        ) : voiceovers.length === 0 ? (
          <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-6">
            <p className="text-sm text-neutral-400">
              No voiceovers yet. Write a script above to get started.
            </p>
          </div>
        ) : (
          <div className="space-y-3 max-w-2xl">
            {voiceovers.map((vo) => (
              <div
                key={vo.id}
                className="bg-neutral-900 border border-neutral-800 rounded-lg p-4"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm line-clamp-2">{vo.script}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-neutral-500">
                        {vo.voiceName || vo.voiceId}
                      </span>
                      {vo.durationSec != null && (
                        <span className="text-xs text-neutral-500">
                          {Math.floor(vo.durationSec / 60)}:
                          {Math.floor(vo.durationSec % 60)
                            .toString()
                            .padStart(2, "0")}
                        </span>
                      )}
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded ${statusStyles[vo.status] || ""}`}
                      >
                        {vo.status === "generating" && (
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
                        )}
                        {vo.status}
                      </span>
                    </div>
                    {vo.errorMessage && (
                      <p className="text-xs text-red-400 mt-1">
                        {vo.errorMessage}
                      </p>
                    )}
                  </div>
                </div>

                {/* Audio player */}
                {vo.status === "ready" && vo.localPath && (
                  <div className="mt-3">
                    <VoiceoverPlayer
                      src={`/dropshipping/api/ad-studio/media/${vo.localPath}`}
                    />
                  </div>
                )}

                {/* Actions */}
                <div className="mt-3 flex gap-2">
                  {(vo.status === "error" || vo.status === "ready") && (
                    <button
                      onClick={() => handleRegenerate(vo.id)}
                      className="text-xs border border-neutral-700 text-neutral-400 hover:text-white hover:border-neutral-500 px-2.5 py-1 rounded transition-colors"
                    >
                      Regenerate
                    </button>
                  )}
                  {vo.status !== "generating" && (
                    <button
                      onClick={() => handleDelete(vo.id)}
                      className="text-xs border border-neutral-700 text-neutral-400 hover:text-red-400 hover:border-red-800 px-2.5 py-1 rounded transition-colors"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function VoiceoversPage() {
  return (
    <Suspense>
      <VoiceoversContent />
    </Suspense>
  );
}
