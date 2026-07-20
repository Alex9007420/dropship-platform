"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ImagePicker } from "@/components/image-picker";

interface SectionConfig {
  id: string;
  type: string;
  label: string;
  enabled: boolean;
  settings: Record<string, string>;
}

const DEFAULT_SECTIONS: SectionConfig[] = [
  {
    id: "hero",
    type: "hero-banner",
    label: "Hero Banner",
    enabled: true,
    settings: {
      heading: "Welcome to our store",
      subheading: "Discover premium products",
      buttonText: "Shop Now",
      buttonLink: "/collections/all",
      imageUrl: "",
    },
  },
  {
    id: "featured",
    type: "featured-products",
    label: "Featured Products",
    enabled: true,
    settings: {
      heading: "Best Sellers",
      count: "8",
      columns: "4",
    },
  },
  {
    id: "testimonials",
    type: "testimonials",
    label: "Testimonials",
    enabled: true,
    settings: {
      heading: "What our customers say",
    },
  },
  {
    id: "brand-story",
    type: "brand-story",
    label: "Brand Story",
    enabled: false,
    settings: {
      heading: "Our Story",
      text: "",
      imageUrl: "",
    },
  },
  {
    id: "faq",
    type: "faq",
    label: "FAQ",
    enabled: false,
    settings: {
      heading: "Frequently Asked Questions",
    },
  },
  {
    id: "newsletter",
    type: "newsletter",
    label: "Newsletter",
    enabled: true,
    settings: {
      heading: "Stay in the loop",
      subheading: "Get exclusive deals and updates",
    },
  },
  {
    id: "instagram",
    type: "instagram-feed",
    label: "Instagram Feed",
    enabled: false,
    settings: {
      heading: "Follow us on Instagram",
      handle: "",
    },
  },
];

function HomePageContent() {
  const searchParams = useSearchParams();
  const storeId = searchParams.get("store");

  const [sections, setSections] = useState<SectionConfig[]>(DEFAULT_SECTIONS);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiPrompt, setAiPrompt] = useState("");
  const [imagePicker, setImagePicker] = useState<{
    sectionId: string;
    field: string;
  } | null>(null);

  function toggleSection(id: string) {
    setSections((prev) =>
      prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s))
    );
  }

  function updateSetting(id: string, key: string, value: string) {
    setSections((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, settings: { ...s.settings, [key]: value } }
          : s
      )
    );
  }

  function moveSection(id: string, direction: "up" | "down") {
    setSections((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      if (idx === -1) return prev;
      if (direction === "up" && idx === 0) return prev;
      if (direction === "down" && idx === prev.length - 1) return prev;
      const newSections = [...prev];
      const swapIdx = direction === "up" ? idx - 1 : idx + 1;
      [newSections[idx], newSections[swapIdx]] = [
        newSections[swapIdx],
        newSections[idx],
      ];
      return newSections;
    });
  }

  async function handleApply() {
    if (!storeId) return;
    setApplying(true);
    setError(null);
    setApplied(false);

    try {
      const res = await fetch(
        `/dropshipping/api/stores/${storeId}/apply-home-page`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sections, aiPrompt }),
        }
      );
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to apply");
      }
      setApplied(true);
      setTimeout(() => setApplied(false), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to apply");
    } finally {
      setApplying(false);
    }
  }

  if (!storeId) {
    return (
      <div className="p-6 text-neutral-500 text-sm">
        Select a store to configure the home page.
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold">Home Page</h2>
          <p className="text-xs text-neutral-500">
            Configure sections and their order
          </p>
        </div>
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

      {error && (
        <div className="bg-red-900/20 border border-red-800 rounded-md px-3 py-2 mb-4">
          <p className="text-xs text-red-400">{error}</p>
        </div>
      )}

      {/* Section List */}
      <div className="space-y-2 mb-6">
        {sections.map((section, idx) => (
          <div
            key={section.id}
            className={`bg-neutral-900 border rounded-lg transition-colors ${
              section.enabled
                ? "border-neutral-700"
                : "border-neutral-800 opacity-60"
            }`}
          >
            {/* Section header */}
            <div className="flex items-center gap-3 px-4 py-3">
              <div className="flex flex-col gap-0.5">
                <button
                  onClick={() => moveSection(section.id, "up")}
                  disabled={idx === 0}
                  className="text-neutral-600 hover:text-white disabled:opacity-30 text-xs leading-none"
                >
                  &#9650;
                </button>
                <button
                  onClick={() => moveSection(section.id, "down")}
                  disabled={idx === sections.length - 1}
                  className="text-neutral-600 hover:text-white disabled:opacity-30 text-xs leading-none"
                >
                  &#9660;
                </button>
              </div>

              <div
                className="flex-1 cursor-pointer"
                onClick={() =>
                  setExpandedSection(
                    expandedSection === section.id ? null : section.id
                  )
                }
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs text-neutral-600 w-5">
                    {idx + 1}.
                  </span>
                  <span className="text-sm font-medium">{section.label}</span>
                  <span className="text-[10px] text-neutral-600">
                    {section.type}
                  </span>
                </div>
              </div>

              <button
                onClick={() =>
                  setExpandedSection(
                    expandedSection === section.id ? null : section.id
                  )
                }
                className="text-xs text-neutral-500 hover:text-neutral-300 px-2"
              >
                {expandedSection === section.id ? "Close" : "Edit"}
              </button>

              <label className="cursor-pointer">
                <input
                  type="checkbox"
                  checked={section.enabled}
                  onChange={() => toggleSection(section.id)}
                  className="rounded border-neutral-600 bg-neutral-800"
                />
              </label>
            </div>

            {/* Section settings (expanded) */}
            {expandedSection === section.id && (
              <div className="px-4 pb-4 pt-1 border-t border-neutral-800">
                <div className="grid grid-cols-2 gap-3 mt-3">
                  {Object.entries(section.settings).map(([key, value]) => {
                    const isImageField = key.toLowerCase().includes("image");
                    return (
                      <div
                        key={key}
                        className={
                          key === "text" ? "col-span-2" : ""
                        }
                      >
                        <label className="block text-xs text-neutral-400 mb-1 capitalize">
                          {key.replace(/([A-Z])/g, " $1").trim()}
                        </label>
                        {key === "text" ? (
                          <textarea
                            value={value}
                            onChange={(e) =>
                              updateSetting(section.id, key, e.target.value)
                            }
                            rows={3}
                            className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500 resize-none"
                          />
                        ) : (
                          <div>
                            <input
                              type="text"
                              value={value}
                              onChange={(e) =>
                                updateSetting(section.id, key, e.target.value)
                              }
                              className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500"
                            />
                            {isImageField && (
                              <button
                                onClick={() =>
                                  setImagePicker({
                                    sectionId: section.id,
                                    field: key,
                                  })
                                }
                                className="text-xs text-blue-400 hover:text-blue-300 mt-1"
                              >
                                Pick from Image Studio &rarr;
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* AI Prompt */}
      <section className="bg-neutral-900 border border-neutral-800 rounded-lg p-5 mb-4">
        <h3 className="text-sm font-medium mb-2">AI Prompt</h3>
        <p className="text-xs text-neutral-500 mb-3">
          Describe changes in natural language. The AI will modify the home page
          template accordingly.
        </p>
        <textarea
          value={aiPrompt}
          onChange={(e) => setAiPrompt(e.target.value)}
          placeholder="e.g. Add a countdown timer section after the hero, make the testimonials section use a card layout with photos, add a 'Featured Collection' section"
          rows={3}
          className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500 resize-none"
        />
      </section>

      {/* Image Picker Modal */}
      {imagePicker && (
        <ImagePicker
          storeId={storeId}
          categoryFilter="banner"
          onPick={(url) => {
            updateSetting(imagePicker.sectionId, imagePicker.field, url);
            setImagePicker(null);
          }}
          onClose={() => setImagePicker(null)}
        />
      )}
    </div>
  );
}

export default function HomePageEditor() {
  return (
    <Suspense>
      <HomePageContent />
    </Suspense>
  );
}
