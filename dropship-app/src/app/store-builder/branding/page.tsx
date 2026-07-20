"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";

interface BrandColors {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  text: string;
}

const DEFAULT_COLORS: BrandColors = {
  primary: "#000000",
  secondary: "#333333",
  accent: "#3b82f6",
  background: "#ffffff",
  text: "#111111",
};

const FONT_OPTIONS = [
  "Inter",
  "Poppins",
  "Montserrat",
  "Playfair Display",
  "Roboto",
  "Open Sans",
  "Lato",
  "Oswald",
  "Raleway",
  "DM Sans",
  "Space Grotesk",
  "Outfit",
];

function loadGoogleFont(fontName: string) {
  const id = `gfont-${fontName.replace(/\s+/g, "-")}`;
  if (document.getElementById(id)) return;
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fontName)}:wght@400;700&display=swap`;
  document.head.appendChild(link);
}

function BrandingContent() {
  const searchParams = useSearchParams();
  const storeId = searchParams.get("store");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);

  const [colors, setColors] = useState<BrandColors>(DEFAULT_COLORS);
  const [logoUrl, setLogoUrl] = useState("");
  const [tagline, setTagline] = useState("");
  const [fontHeading, setFontHeading] = useState("Inter");
  const [fontBody, setFontBody] = useState("Inter");

  // Load all Google Fonts for preview
  useEffect(() => {
    FONT_OPTIONS.forEach(loadGoogleFont);
  }, []);

  useEffect(() => {
    if (!storeId) return;
    setLoading(true);
    fetch(`/dropshipping/api/stores/${storeId}`)
      .then((r) => r.json())
      .then((store) => {
        if (store.brandColors) {
          try {
            setColors({ ...DEFAULT_COLORS, ...JSON.parse(store.brandColors) });
          } catch {}
        }
        setLogoUrl(store.logoUrl || "");
        setTagline(store.tagline || "");
        setFontHeading(store.fontHeading || "Inter");
        setFontBody(store.fontBody || "Inter");
      })
      .finally(() => setLoading(false));
  }, [storeId]);

  async function handleSave() {
    if (!storeId) return;
    setSaving(true);
    setSaved(false);
    await fetch(`/dropshipping/api/stores/${storeId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brandColors: JSON.stringify(colors),
        logoUrl: logoUrl || null,
        tagline: tagline || null,
        fontHeading,
        fontBody,
      }),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  async function handleApply() {
    if (!storeId) return;
    setApplying(true);
    setApplied(false);
    setApplyError(null);

    // Save first
    await handleSave();

    try {
      const res = await fetch(
        `/dropshipping/api/stores/${storeId}/apply-branding`,
        { method: "POST" }
      );
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to apply branding");
      }
      setApplied(true);
      setTimeout(() => setApplied(false), 3000);
    } catch (e) {
      setApplyError(e instanceof Error ? e.message : "Failed to apply");
    } finally {
      setApplying(false);
    }
  }

  if (!storeId) {
    return (
      <div className="p-6 text-neutral-500 text-sm">
        Select a store to configure branding.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-6 text-neutral-500 text-sm">Loading branding...</div>
    );
  }

  return (
    <div className="p-6 max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold">Branding</h2>
          <p className="text-xs text-neutral-500">
            Colors, fonts, logo, and tagline for your store
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-md text-sm font-medium border border-neutral-700 text-neutral-300 hover:text-white hover:border-neutral-500 disabled:opacity-50 transition-colors"
          >
            {saving ? "Saving..." : saved ? "Saved" : "Save"}
          </button>
          <button
            onClick={handleApply}
            disabled={applying}
            className="bg-white text-black px-4 py-2 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 transition-colors"
          >
            {applying
              ? "Applying..."
              : applied
              ? "Applied to Shopify"
              : "Apply to Shopify"}
          </button>
        </div>
      </div>

      {applyError && (
        <div className="bg-red-900/20 border border-red-800 rounded-md px-3 py-2 mb-4">
          <p className="text-xs text-red-400">{applyError}</p>
        </div>
      )}

      {/* Brand Colors */}
      <section className="bg-neutral-900 border border-neutral-800 rounded-lg p-5 mb-4">
        <h3 className="text-sm font-medium mb-4">Brand Colors</h3>
        <div className="grid grid-cols-5 gap-4">
          {(Object.keys(colors) as Array<keyof BrandColors>).map((key) => (
            <div key={key}>
              <label className="block text-xs text-neutral-400 mb-1.5 capitalize">
                {key}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={colors[key]}
                  onChange={(e) =>
                    setColors({ ...colors, [key]: e.target.value })
                  }
                  className="w-8 h-8 rounded cursor-pointer border border-neutral-700 bg-transparent"
                />
                <input
                  type="text"
                  value={colors[key]}
                  onChange={(e) =>
                    setColors({ ...colors, [key]: e.target.value })
                  }
                  className="flex-1 bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-xs font-mono focus:outline-none focus:border-neutral-500"
                />
              </div>
            </div>
          ))}
        </div>

        {/* Color Preview */}
        <div className="mt-4 rounded-lg overflow-hidden border border-neutral-700">
          <div
            className="p-4"
            style={{ backgroundColor: colors.background, color: colors.text }}
          >
            <div className="flex items-center gap-3 mb-2">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: colors.primary }}
              />
              <span className="text-sm font-medium">Preview</span>
            </div>
            <p className="text-xs opacity-70 mb-3">
              This is how your brand colors look together.
            </p>
            <div className="flex gap-2">
              <button
                className="px-3 py-1 rounded text-xs text-white"
                style={{ backgroundColor: colors.primary }}
              >
                Primary
              </button>
              <button
                className="px-3 py-1 rounded text-xs text-white"
                style={{ backgroundColor: colors.secondary }}
              >
                Secondary
              </button>
              <button
                className="px-3 py-1 rounded text-xs text-white"
                style={{ backgroundColor: colors.accent }}
              >
                Accent
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Fonts */}
      <section className="bg-neutral-900 border border-neutral-800 rounded-lg p-5 mb-4">
        <h3 className="text-sm font-medium mb-4">Typography</h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-neutral-400 mb-1.5">
              Heading Font
            </label>
            <select
              value={fontHeading}
              onChange={(e) => setFontHeading(e.target.value)}
              className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500"
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f} value={f} style={{ fontFamily: `'${f}', sans-serif` }}>
                  {f}
                </option>
              ))}
            </select>
            <p
              className="mt-2 text-lg font-bold text-neutral-300"
              style={{ fontFamily: `'${fontHeading}', sans-serif` }}
            >
              The quick brown fox
            </p>
          </div>
          <div>
            <label className="block text-xs text-neutral-400 mb-1.5">
              Body Font
            </label>
            <select
              value={fontBody}
              onChange={(e) => setFontBody(e.target.value)}
              className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500"
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f} value={f} style={{ fontFamily: `'${f}', sans-serif` }}>
                  {f}
                </option>
              ))}
            </select>
            <p
              className="mt-2 text-sm text-neutral-400"
              style={{ fontFamily: `'${fontBody}', sans-serif` }}
            >
              The quick brown fox jumps over the lazy dog.
            </p>
          </div>
        </div>
      </section>

      {/* Logo & Tagline */}
      <section className="bg-neutral-900 border border-neutral-800 rounded-lg p-5">
        <h3 className="text-sm font-medium mb-4">Logo & Tagline</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-xs text-neutral-400 mb-1.5">
              Logo URL
            </label>
            <input
              type="text"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://example.com/logo.png"
              className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
            />
            {logoUrl && (
              <div className="mt-3 bg-neutral-800 rounded-lg p-4 inline-block">
                <img
                  src={logoUrl}
                  alt="Store logo"
                  className="max-h-16 max-w-48 object-contain"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                  }}
                />
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs text-neutral-400 mb-1.5">
              Tagline
            </label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="e.g. Your skin deserves the best"
              className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
            />
          </div>
        </div>
      </section>
    </div>
  );
}

export default function BrandingPage() {
  return (
    <Suspense>
      <BrandingContent />
    </Suspense>
  );
}
