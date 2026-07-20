"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { VideoCard, DiscoverResultCard } from "@/components/video-card";
import { useToast } from "@/components/toast";

interface DiscoveredVideo {
  url: string;
  title: string;
  author: string;
  platform: string;
  thumbnailUrl: string | null;
  durationSec: number | null;
}

interface SourceVideo {
  id: string;
  productId: string;
  platform: string;
  sourceUrl: string;
  title: string | null;
  author: string | null;
  thumbnailUrl: string | null;
  durationSec: number | null;
  localPath: string | null;
  status: string;
  errorMessage: string | null;
  transcript: string | null;
  visualAnalysis: string | null;
  analysisStatus: string | null;
  analysisError: string | null;
  _count?: { clips: number };
}

const KEYWORD_OPTIONS = [
  "review",
  "unboxing",
  "before and after",
  "how to use",
  "ad",
  "tiktok made me buy",
  "honest review",
  "is it worth it",
];

function DiscoverContent() {
  const searchParams = useSearchParams();
  const productId = searchParams.get("product");
  const { toast } = useToast();

  const [productName, setProductName] = useState("");
  const [pasteUrl, setPasteUrl] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedKeywords, setSelectedKeywords] = useState<string[]>([
    "review",
  ]);
  const [platforms, setPlatforms] = useState<string[]>(["tiktok", "youtube"]);
  const [searching, setSearching] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [results, setResults] = useState<DiscoveredVideo[]>([]);
  const [savedVideos, setSavedVideos] = useState<SourceVideo[]>([]);
  const [loadingVideos, setLoadingVideos] = useState(true);

  // Image search state
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageSearching, setImageSearching] = useState(false);
  const [imageResults, setImageResults] = useState<DiscoveredVideo[]>([]);
  const [imageDescription, setImageDescription] = useState("");
  const [imageQueries, setImageQueries] = useState<string[]>([]);
  const [imagePlatforms, setImagePlatforms] = useState<string[]>(["tiktok", "youtube"]);
  const imageFileRef = useRef<HTMLInputElement>(null);

  // Load product name
  useEffect(() => {
    if (!productId) return;
    fetch(`/dropshipping/api/products`)
      .then((r) => r.json())
      .then((products: { id: string; name: string }[]) => {
        const p = products.find((x) => x.id === productId);
        if (p) {
          setProductName(p.name);
          setSearchQuery(p.name);
        }
      });
  }, [productId]);

  // Load saved videos
  const loadSavedVideos = useCallback(() => {
    if (!productId) return;
    fetch(`/dropshipping/api/ad-studio/videos?productId=${productId}`)
      .then((r) => r.json())
      .then(setSavedVideos)
      .finally(() => setLoadingVideos(false));
  }, [productId]);

  useEffect(() => {
    loadSavedVideos();
  }, [loadSavedVideos]);

  // Poll for status updates on active videos
  useEffect(() => {
    const activeVideos = savedVideos.filter(
      (v) =>
        v.status === "downloading" ||
        v.status === "extracting" ||
        v.analysisStatus === "analyzing"
    );
    if (activeVideos.length === 0) return;

    const interval = setInterval(loadSavedVideos, 2000);
    return () => clearInterval(interval);
  }, [savedVideos, loadSavedVideos]);

  const handlePasteUrl = async () => {
    if (!pasteUrl.trim() || !productId) return;
    setPasting(true);
    try {
      // Get metadata
      const metaRes = await fetch("/dropshipping/api/ad-studio/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: pasteUrl.trim() }),
      });
      const metaData = await metaRes.json();

      if (!metaRes.ok) {
        toast("error", metaData.error || "Failed to fetch video");
        return;
      }

      const video = metaData.results[0];

      // Save directly
      const saveRes = await fetch("/dropshipping/api/ad-studio/videos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          platform: video.platform,
          sourceUrl: video.url,
          title: video.title,
          author: video.author,
          thumbnailUrl: video.thumbnailUrl,
          durationSec: video.durationSec,
        }),
      });

      if (saveRes.status === 409) {
        toast("error", "Video already saved");
      } else if (saveRes.ok) {
        toast("success", "Video saved");
        setPasteUrl("");
        loadSavedVideos();
      }
    } catch {
      toast("error", "Failed to add video");
    } finally {
      setPasting(false);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    setResults([]);
    try {
      const res = await fetch("/dropshipping/api/ad-studio/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: searchQuery,
          keywords: selectedKeywords,
          platforms,
        }),
      });
      const data = await res.json();
      setResults(data.results || []);
      if (data.results?.length === 0) {
        toast("error", "No videos found. Try different keywords.");
      }
    } catch {
      toast("error", "Search failed");
    } finally {
      setSearching(false);
    }
  };

  // --- Image paste listener ---
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      // Only intercept if not focused on a text input
      const active = document.activeElement;
      if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return;

      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          e.preventDefault();
          const file = item.getAsFile();
          if (file) handleImageFile(file);
          break;
        }
      }
    };
    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  });

  // --- Image search handlers ---
  const handleImageFile = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(reader.result as string);
      setImageResults([]);
      setImageDescription("");
      setImageQueries([]);
    };
    reader.readAsDataURL(file);
  };

  const handleImageSearch = async () => {
    if (!imagePreview) return;
    setImageSearching(true);
    setImageResults([]);
    setImageDescription("");
    setImageQueries([]);
    try {
      const res = await fetch("/dropshipping/api/ad-studio/search-by-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageDataUrl: imagePreview,
          platforms: imagePlatforms,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast("error", data.error || "Image search failed");
        return;
      }
      setImageResults(data.results || []);
      setImageDescription(data.description || "");
      setImageQueries(data.queries || []);
      if (data.results?.length === 0) {
        toast("error", "No videos found for this image. Try a different picture.");
      }
    } catch {
      toast("error", "Image search failed");
    } finally {
      setImageSearching(false);
    }
  };

  const handleSaveResult = async (video: DiscoveredVideo) => {
    if (!productId) return;
    try {
      const res = await fetch("/dropshipping/api/ad-studio/videos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          platform: video.platform,
          sourceUrl: video.url,
          title: video.title,
          author: video.author,
          thumbnailUrl: video.thumbnailUrl,
          durationSec: video.durationSec,
        }),
      });
      if (res.status === 409) {
        toast("error", "Already saved");
      } else if (res.ok) {
        toast("success", "Saved");
        loadSavedVideos();
      }
    } catch {
      toast("error", "Failed to save");
    }
  };

  const handleDownload = async (videoId: string) => {
    try {
      await fetch(`/dropshipping/api/ad-studio/videos/${videoId}/download`, {
        method: "POST",
      });
      loadSavedVideos();
    } catch {
      toast("error", "Download failed");
    }
  };

  const handleExtractClips = async (videoId: string) => {
    try {
      await fetch(`/dropshipping/api/ad-studio/videos/${videoId}/extract-clips`, {
        method: "POST",
      });
      loadSavedVideos();
    } catch {
      toast("error", "Extraction failed");
    }
  };

  const handleDelete = async (videoId: string) => {
    try {
      await fetch(`/dropshipping/api/ad-studio/videos/${videoId}`, { method: "DELETE" });
      loadSavedVideos();
    } catch {
      toast("error", "Delete failed");
    }
  };

  const handleAnalyze = async (videoId: string) => {
    try {
      await fetch(`/dropshipping/api/ad-studio/videos/${videoId}/analyze`, {
        method: "POST",
      });
      loadSavedVideos();
    } catch {
      toast("error", "Analysis failed");
    }
  };

  if (!productId) {
    return (
      <div className="p-6 text-neutral-500 text-sm">
        Select a product to discover videos.
      </div>
    );
  }

  return (
    <div className="p-6 space-y-8">
      {/* Manual URL Paste */}
      <section>
        <h2 className="text-lg font-semibold mb-1">Paste Video URL</h2>
        <p className="text-neutral-500 text-xs mb-3">
          Paste a TikTok, Instagram, YouTube, or Meta Ad Library URL to add it directly.
        </p>
        <div className="flex gap-2">
          <input
            type="text"
            value={pasteUrl}
            onChange={(e) => setPasteUrl(e.target.value)}
            placeholder="https://www.tiktok.com/@user/video/..."
            className="flex-1 bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500"
            onKeyDown={(e) => e.key === "Enter" && handlePasteUrl()}
          />
          <button
            onClick={handlePasteUrl}
            disabled={pasting || !pasteUrl.trim()}
            className="bg-white text-black px-4 py-2 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {pasting ? "Adding..." : "Add Video"}
          </button>
        </div>
      </section>

      {/* Auto Search */}
      <section>
        <h2 className="text-lg font-semibold mb-1">Search for Videos</h2>
        <p className="text-neutral-500 text-xs mb-3">
          Search TikTok, Instagram, and YouTube for {productName || "product"}{" "}
          videos.
        </p>

        <div className="space-y-3">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Product name..."
            className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500"
          />

          {/* Keywords */}
          <div>
            <label className="block text-xs text-neutral-400 mb-1.5">
              Keywords
            </label>
            <div className="flex flex-wrap gap-1.5">
              {KEYWORD_OPTIONS.map((kw) => (
                <button
                  key={kw}
                  onClick={() =>
                    setSelectedKeywords((prev) =>
                      prev.includes(kw)
                        ? prev.filter((k) => k !== kw)
                        : [...prev, kw]
                    )
                  }
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                    selectedKeywords.includes(kw)
                      ? "bg-blue-600 border-blue-600 text-white"
                      : "border-neutral-700 text-neutral-400 hover:text-white hover:border-neutral-500"
                  }`}
                >
                  {kw}
                </button>
              ))}
            </div>
          </div>

          {/* Platforms */}
          <div>
            <label className="block text-xs text-neutral-400 mb-1.5">
              Platforms
            </label>
            <div className="flex gap-3">
              {["tiktok", "instagram", "youtube"].map((p) => (
                <label key={p} className="flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={platforms.includes(p)}
                    onChange={() =>
                      setPlatforms((prev) =>
                        prev.includes(p)
                          ? prev.filter((x) => x !== p)
                          : [...prev, p]
                      )
                    }
                    className="accent-blue-600"
                  />
                  {p}
                </label>
              ))}
            </div>
          </div>

          <button
            onClick={handleSearch}
            disabled={searching || !searchQuery.trim()}
            className="bg-white text-black px-4 py-2 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {searching ? "Searching..." : "Search"}
          </button>
        </div>

        {/* Search Results */}
        {results.length > 0 && (
          <div className="mt-4">
            <h3 className="text-sm font-medium text-neutral-300 mb-3">
              Results ({results.length})
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
              {results.map((r, i) => (
                <DiscoverResultCard
                  key={`${r.url}-${i}`}
                  title={r.title}
                  author={r.author}
                  platform={r.platform}
                  thumbnailUrl={r.thumbnailUrl}
                  durationSec={r.durationSec}
                  onSave={() => handleSaveResult(r)}
                  onOpenUrl={() => window.open(r.url, "_blank")}
                />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Search by Image */}
      <section>
        <h2 className="text-lg font-semibold mb-1">Search by Image</h2>
        <p className="text-neutral-500 text-xs mb-3">
          Upload or paste a product photo, ad screenshot, or any reference image to find similar videos on TikTok, Instagram, and YouTube.
        </p>

        <div className="space-y-3">
          {/* Image input area */}
          {!imagePreview ? (
            <div
              onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add("border-blue-500", "bg-blue-950/20"); }}
              onDragLeave={(e) => { e.currentTarget.classList.remove("border-blue-500", "bg-blue-950/20"); }}
              onDrop={(e) => {
                e.preventDefault();
                e.currentTarget.classList.remove("border-blue-500", "bg-blue-950/20");
                const file = e.dataTransfer.files[0];
                if (file) handleImageFile(file);
              }}
              className="border-2 border-dashed border-neutral-700 rounded-lg p-8 text-center hover:border-neutral-500 transition-colors cursor-pointer"
              onClick={() => imageFileRef.current?.click()}
            >
              <svg className="w-8 h-8 text-neutral-500 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0022.5 18.75V5.25A2.25 2.25 0 0020.25 3H3.75A2.25 2.25 0 001.5 5.25v13.5A2.25 2.25 0 003.75 21z" />
              </svg>
              <p className="text-sm text-neutral-400 mb-1">
                Drag & drop or paste (Ctrl+V)
              </p>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); imageFileRef.current?.click(); }}
                className="mt-2 inline-flex items-center gap-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-sm px-3 py-1.5 rounded-md transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                </svg>
                Upload Image
              </button>
              <p className="text-xs text-neutral-600 mt-2">
                Product photos, ad screenshots, social media posts
              </p>
              <input
                ref={imageFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImageFile(file);
                }}
              />
            </div>
          ) : (
            <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-4">
              <div className="flex items-start gap-4">
                <img src={imagePreview} alt="Search image" className="w-32 h-32 object-cover rounded-md flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  {imageDescription && (
                    <p className="text-sm text-neutral-300 mb-2">{imageDescription}</p>
                  )}
                  {imageQueries.length > 0 && (
                    <div className="mb-3">
                      <span className="text-xs text-neutral-500">Search queries: </span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {imageQueries.map((q, i) => (
                          <span key={i} className="text-xs bg-neutral-800 text-neutral-300 px-2 py-0.5 rounded-full">
                            {q}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => {
                        setImagePreview(null);
                        setImageResults([]);
                        setImageDescription("");
                        setImageQueries([]);
                        if (imageFileRef.current) imageFileRef.current.value = "";
                      }}
                      className="text-xs text-neutral-500 hover:text-neutral-300"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Image search platforms */}
          {imagePreview && (
            <div className="flex items-center gap-4">
              <div className="flex gap-3">
                {["tiktok", "instagram", "youtube"].map((p) => (
                  <label key={p} className="flex items-center gap-1.5 text-sm">
                    <input
                      type="checkbox"
                      checked={imagePlatforms.includes(p)}
                      onChange={() =>
                        setImagePlatforms((prev) =>
                          prev.includes(p)
                            ? prev.filter((x) => x !== p)
                            : [...prev, p]
                        )
                      }
                      className="accent-blue-600"
                    />
                    {p}
                  </label>
                ))}
              </div>
              <button
                onClick={handleImageSearch}
                disabled={imageSearching}
                className="bg-white text-black px-4 py-2 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {imageSearching ? "Analyzing & Searching..." : "Search by Image"}
              </button>
            </div>
          )}

          {/* Image search results */}
          {imageResults.length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-medium text-neutral-300 mb-3">
                Image Search Results ({imageResults.length})
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                {imageResults.map((r, i) => (
                  <DiscoverResultCard
                    key={`img-${r.url}-${i}`}
                    title={r.title}
                    author={r.author}
                    platform={r.platform}
                    thumbnailUrl={r.thumbnailUrl}
                    durationSec={r.durationSec}
                    onSave={() => handleSaveResult(r)}
                    onOpenUrl={() => window.open(r.url, "_blank")}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Saved Videos */}
      <section>
        <h2 className="text-lg font-semibold mb-1">Saved Videos</h2>
        <p className="text-neutral-500 text-xs mb-3">
          Download videos and extract clips for your ad library.
        </p>

        {loadingVideos ? (
          <p className="text-neutral-500 text-sm">Loading...</p>
        ) : savedVideos.length === 0 ? (
          <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-6">
            <p className="text-sm text-neutral-400">
              No videos saved yet. Paste a URL or search to find videos.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {savedVideos.map((v) => (
              <VideoCard
                key={v.id}
                title={v.title || "Untitled"}
                author={v.author || undefined}
                platform={v.platform}
                thumbnailUrl={v.thumbnailUrl}
                durationSec={v.durationSec}
                status={v.status}
                clipCount={v._count?.clips}
                errorMessage={v.errorMessage}
                localPath={v.localPath}
                transcript={v.transcript}
                visualAnalysis={v.visualAnalysis}
                analysisStatus={v.analysisStatus}
                analysisError={v.analysisError}
                onDownload={() => handleDownload(v.id)}
                onExtractClips={() => handleExtractClips(v.id)}
                onDelete={() => handleDelete(v.id)}
                onAnalyze={() => handleAnalyze(v.id)}
                onOpen={() =>
                  v.localPath
                    ? window.open(
                        `/dropshipping/api/ad-studio/media/${v.localPath}`,
                        "_blank"
                      )
                    : window.open(v.sourceUrl, "_blank")
                }
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <Suspense>
      <DiscoverContent />
    </Suspense>
  );
}
