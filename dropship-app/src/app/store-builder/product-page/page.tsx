"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ProductImageSlots } from "@/components/product-image-slots";
import { FunnelSectionEditor } from "@/components/funnel-section-editor";
import { useToast } from "@/components/toast";

interface ShopifyProduct {
  id: number;
  title: string;
  status: string;
  handle: string;
  images: Array<{ src: string }>;
  variants: Array<{ price: string }>;
}

interface ProductImage {
  id?: string;
  imageUrl: string;
  altText?: string | null;
  sortOrder: number;
}

interface FunnelSection {
  id?: string;
  title: string;
  copyText: string;
  imageUrl: string;
  sortOrder: number;
  sourceImageUrl?: string | null;
}

interface PageConfig {
  id?: string;
  productId: string;
  galleryStyle: string;
  showTrustBadges: boolean;
  trustBadgeText: string;
  stickyAddToCart: boolean;
  showComparePrice: boolean;
  customCss: string;
  images: ProductImage[];
  funnelSections: FunnelSection[];
}

// ─── Spinner ───

function Spinner({ size = "md" }: { size?: "sm" | "md" }) {
  const px = size === "sm" ? "w-4 h-4" : "w-5 h-5";
  return (
    <svg className={`${px} animate-spin text-neutral-500`} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-20" />
      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

// ─── Product Picker Grid ───

function ProductPicker({
  storeId,
  onSelect,
}: {
  storeId: string;
  onSelect: (productId: string, shopifyId: number) => void;
}) {
  const [products, setProducts] = useState<ShopifyProduct[]>([]);
  const [localProducts, setLocalProducts] = useState<
    Array<{ id: string; shopifyProductId: string | null; name: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    Promise.all([
      fetch(`/dropshipping/api/shopify/products?storeId=${storeId}`).then((r) =>
        r.ok ? r.json() : Promise.reject(`Shopify API: ${r.status}`)
      ),
      fetch(`/dropshipping/api/products?storeId=${storeId}`).then((r) =>
        r.ok ? r.json() : []
      ),
    ])
      .then(([shopifyProducts, locals]) => {
        setProducts(shopifyProducts);
        setLocalProducts(locals);
      })
      .catch((e) => setError(typeof e === "string" ? e : "Failed to load products"))
      .finally(() => setLoading(false));
  }, [storeId]);

  function hasPageConfig(shopifyId: number): boolean {
    return localProducts.some(
      (p) => p.shopifyProductId === String(shopifyId)
    );
  }

  function getLocalProductId(shopifyId: number): string | null {
    const local = localProducts.find(
      (p) => p.shopifyProductId === String(shopifyId)
    );
    return local?.id || null;
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-neutral-500 text-sm py-8">
        <Spinner /> Loading products...
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-950/30 border border-red-900 rounded-lg p-6 text-center">
        <p className="text-sm text-red-400">{error}</p>
        <button
          onClick={() => { setLoading(true); setError(null); }}
          className="text-xs text-red-400 hover:text-red-300 underline mt-2"
        >
          Retry
        </button>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-8 text-center">
        <p className="text-sm text-neutral-400">
          No products found on Shopify.
        </p>
        <p className="text-xs text-neutral-600 mt-1">
          Create products in the Overview tab or import from AliExpress.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
      {products.map((product) => {
        const designed = hasPageConfig(product.id);
        const localId = getLocalProductId(product.id);
        return (
          <button
            key={product.id}
            onClick={() =>
              onSelect(localId || `shopify-${product.id}`, product.id)
            }
            className="bg-neutral-900 border border-neutral-800 rounded-lg p-4 text-left hover:border-neutral-600 transition-colors group"
          >
            {product.images[0] ? (
              <img
                src={product.images[0].src}
                alt={product.title}
                className="w-full aspect-square object-cover rounded-md mb-3"
              />
            ) : (
              <div className="w-full aspect-square bg-neutral-800 rounded-md mb-3 flex items-center justify-center text-neutral-600 text-xs">
                No image
              </div>
            )}
            <p className="text-sm font-medium truncate">{product.title}</p>
            <div className="flex items-center justify-between mt-1.5">
              <span className="text-xs text-neutral-500">
                {product.variants[0]?.price
                  ? `CHF ${product.variants[0].price}`
                  : ""}
              </span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded ${
                  designed
                    ? "bg-green-900/30 text-green-400"
                    : "bg-neutral-800 text-neutral-500"
                }`}
              >
                {designed ? "Page Designed" : "No Page"}
              </span>
            </div>
            <p className="text-xs text-blue-400 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
              Design Page &rarr;
            </p>
          </button>
        );
      })}
    </div>
  );
}

// ─── Live Preview ───

function ProductPreview({
  config,
  productName,
  previewMode,
}: {
  config: PageConfig;
  productName: string;
  previewMode: "desktop" | "mobile";
}) {
  const width = previewMode === "mobile" ? "w-[375px]" : "w-full";

  return (
    <div className={`${width} mx-auto bg-white text-black rounded-lg overflow-hidden shadow-lg`}>
      {/* Image Gallery */}
      <div className={config.galleryStyle === "grid" ? "grid grid-cols-2 gap-1" : ""}>
        {config.images.length > 0 ? (
          config.galleryStyle === "grid" ? (
            config.images.map((img, i) => (
              <img key={i} src={img.imageUrl} alt={img.altText || ""} className="w-full aspect-square object-cover" />
            ))
          ) : (
            <img src={config.images[0]?.imageUrl} alt="" className="w-full aspect-square object-cover" />
          )
        ) : (
          <div className="w-full aspect-square bg-gray-100 flex items-center justify-center text-gray-400 text-sm">
            No images
          </div>
        )}
        {config.galleryStyle === "carousel" && config.images.length > 1 && (
          <div className="flex gap-1 p-2 overflow-x-auto">
            {config.images.map((img, i) => (
              <img key={i} src={img.imageUrl} alt="" className="w-14 h-14 object-cover rounded border border-gray-200 shrink-0" />
            ))}
          </div>
        )}
      </div>

      {/* Product Info */}
      <div className="p-4">
        <h1 className={`font-bold mb-1 ${previewMode === "mobile" ? "text-lg" : "text-xl"}`}>
          {productName || "Product Title"}
        </h1>
        <div className="flex items-center gap-2 mb-3">
          <span className="text-lg font-bold">CHF 49.99</span>
          {config.showComparePrice && (
            <span className="text-sm text-gray-400 line-through">CHF 89.99</span>
          )}
        </div>

        {/* Add to Cart */}
        <button className="w-full bg-black text-white py-3 rounded-md text-sm font-medium mb-3">
          Add to Cart
        </button>

        {/* Trust Badges */}
        {config.showTrustBadges && (
          <div className="flex items-center justify-center gap-2 py-2 border-t border-gray-100 mb-4">
            <span className="text-[11px] text-gray-500">{config.trustBadgeText}</span>
          </div>
        )}
      </div>

      {/* Funnel Sections */}
      {config.funnelSections.filter(s => s.title || s.copyText || s.imageUrl).map((section, i) => (
        <div
          key={i}
          className={`flex ${i % 2 === 1 ? "flex-row-reverse" : ""} ${previewMode === "mobile" ? "flex-col" : ""} border-t border-gray-100`}
        >
          {section.imageUrl ? (
            <img src={section.imageUrl} alt="" className={`object-cover ${previewMode === "mobile" ? "w-full h-48" : "w-1/2 h-auto"}`} />
          ) : (
            <div className={`bg-gray-50 flex items-center justify-center text-gray-300 text-xs ${previewMode === "mobile" ? "w-full h-32" : "w-1/2"}`}>
              Section image
            </div>
          )}
          <div className={`p-4 flex flex-col justify-center ${previewMode === "mobile" ? "w-full" : "w-1/2"}`}>
            {section.title && <h3 className="font-semibold text-sm mb-1">{section.title}</h3>}
            {section.copyText && (
              <div className="text-xs text-gray-600 leading-relaxed" dangerouslySetInnerHTML={{ __html: section.copyText }} />
            )}
          </div>
        </div>
      ))}

      {/* Sticky ATC indicator */}
      {config.stickyAddToCart && (
        <div className="sticky bottom-0 bg-black text-white py-2.5 px-4 flex items-center justify-between text-sm">
          <span className="font-medium truncate">{productName || "Product"}</span>
          <button className="bg-white text-black px-4 py-1.5 rounded text-xs font-medium shrink-0">
            Add to Cart
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Per-Product Page Editor ───

function ProductPageEditor({
  storeId,
  productId,
  shopifyProductId,
  onBack,
}: {
  storeId: string;
  productId: string;
  shopifyProductId: string;
  onBack: () => void;
}) {
  const { toast } = useToast();
  const [config, setConfig] = useState<PageConfig>({
    productId,
    galleryStyle: "carousel",
    showTrustBadges: true,
    trustBadgeText: "Free Shipping | 30-Day Returns | Secure Checkout",
    stickyAddToCart: true,
    showComparePrice: true,
    customCss: "",
    images: [],
    funnelSections: [
      { title: "", copyText: "", imageUrl: "", sortOrder: 0 },
      { title: "", copyText: "", imageUrl: "", sortOrder: 1 },
      { title: "", copyText: "", imageUrl: "", sortOrder: 2 },
    ],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [applying, setApplying] = useState(false);
  const [productName, setProductName] = useState("");
  const [showPreview, setShowPreview] = useState(true);
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");

  // Load existing config + Shopify product data
  useEffect(() => {
    setLoading(true);

    Promise.all([
      fetch(`/dropshipping/api/products/${productId}/page-config`).then((r) => r.json()),
      fetch(`/dropshipping/api/shopify/products?storeId=${storeId}`).then((r) => r.json()),
    ])
      .then(([data, shopifyProducts]: [PageConfig | null, ShopifyProduct[]]) => {
        const sp = shopifyProducts.find((p) => String(p.id) === shopifyProductId);
        if (sp) setProductName(sp.title);

        // Build Shopify images as fallback
        const shopifyImages: ProductImage[] = (sp?.images || [])
          .slice(0, 5)
          .map((img, i) => ({ imageUrl: img.src, altText: null, sortOrder: i }));

        if (data) {
          const hasLocalImages = data.images && data.images.length > 0;
          setConfig({
            ...data,
            customCss: data.customCss || "",
            images: hasLocalImages ? data.images : shopifyImages,
            funnelSections:
              data.funnelSections?.length > 0
                ? data.funnelSections
                : [
                    { title: "", copyText: "", imageUrl: "", sortOrder: 0 },
                    { title: "", copyText: "", imageUrl: "", sortOrder: 1 },
                    { title: "", copyText: "", imageUrl: "", sortOrder: 2 },
                  ],
          });
        } else {
          // No config yet — pre-populate with Shopify images
          setConfig((prev) => ({ ...prev, images: shopifyImages }));
        }
      })
      .catch(() => toast("error", "Failed to load page config"))
      .finally(() => setLoading(false));
  }, [productId, shopifyProductId, storeId, toast]);

  const saveConfig = useCallback(async () => {
    setSaving(true);
    try {
      await fetch(`/dropshipping/api/products/${productId}/page-config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          galleryStyle: config.galleryStyle,
          showTrustBadges: config.showTrustBadges,
          trustBadgeText: config.trustBadgeText,
          stickyAddToCart: config.stickyAddToCart,
          showComparePrice: config.showComparePrice,
          customCss: config.customCss || null,
          shopifyProductId,
        }),
      });

      for (const img of config.images) {
        if (!img.id) {
          await fetch(
            `/dropshipping/api/products/${productId}/page-config/images`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(img),
            }
          );
        }
      }

      for (const section of config.funnelSections) {
        if (section.id) {
          await fetch(
            `/dropshipping/api/products/${productId}/page-config/funnel-sections`,
            {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(section),
            }
          );
        } else {
          await fetch(
            `/dropshipping/api/products/${productId}/page-config/funnel-sections`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...section, productId }),
            }
          );
        }
      }

      const res = await fetch(
        `/dropshipping/api/products/${productId}/page-config`
      );
      const updated = await res.json();
      if (updated) {
        setConfig({
          ...updated,
          customCss: updated.customCss || "",
          funnelSections:
            updated.funnelSections.length > 0
              ? updated.funnelSections
              : config.funnelSections,
        });
      }
      toast("success", "Saved");
    } catch {
      toast("error", "Failed to save config");
    } finally {
      setSaving(false);
    }
  }, [config, productId, shopifyProductId, toast]);

  async function handleApply() {
    setApplying(true);
    await saveConfig();
    try {
      const res = await fetch(
        `/dropshipping/api/stores/${storeId}/apply-product-page`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId }),
        }
      );
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to apply");
      }
      toast("success", "Applied to Shopify");
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Failed to apply");
    } finally {
      setApplying(false);
    }
  }

  function handleAddImage(imageUrl: string, sortOrder: number) {
    if (config.images.length >= 5) return;
    setConfig((prev) => ({
      ...prev,
      images: [...prev.images, { imageUrl, sortOrder, altText: null }],
    }));
  }

  function handleRemoveImage(index: number) {
    const img = config.images[index];
    if (img?.id) {
      fetch(
        `/dropshipping/api/products/${productId}/page-config/images?imageId=${img.id}`,
        { method: "DELETE" }
      );
    }
    setConfig((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  }

  function handleReorderImages(fromIndex: number, toIndex: number) {
    setConfig((prev) => {
      const newImages = [...prev.images];
      const [moved] = newImages.splice(fromIndex, 1);
      newImages.splice(toIndex, 0, moved);
      return {
        ...prev,
        images: newImages.map((img, i) => ({ ...img, sortOrder: i })),
      };
    });
  }

  function updateFunnelSection(index: number, updates: Partial<FunnelSection>) {
    setConfig((prev) => ({
      ...prev,
      funnelSections: prev.funnelSections.map((s, i) =>
        i === index ? { ...s, ...updates } : s
      ),
    }));
  }

  function deleteFunnelSection(index: number) {
    const section = config.funnelSections[index];
    if (section?.id) {
      fetch(
        `/dropshipping/api/products/${productId}/page-config/funnel-sections?sectionId=${section.id}`,
        { method: "DELETE" }
      );
    }
    setConfig((prev) => ({
      ...prev,
      funnelSections: prev.funnelSections.filter((_, i) => i !== index),
    }));
  }

  function addFunnelSection() {
    setConfig((prev) => ({
      ...prev,
      funnelSections: [
        ...prev.funnelSections,
        {
          title: "",
          copyText: "",
          imageUrl: "",
          sortOrder: prev.funnelSections.length,
        },
      ],
    }));
  }

  function moveFunnelSection(index: number, direction: "up" | "down") {
    setConfig((prev) => {
      const sections = [...prev.funnelSections];
      const swapIdx = direction === "up" ? index - 1 : index + 1;
      if (swapIdx < 0 || swapIdx >= sections.length) return prev;
      [sections[index], sections[swapIdx]] = [
        sections[swapIdx],
        sections[index],
      ];
      return {
        ...prev,
        funnelSections: sections.map((s, i) => ({ ...s, sortOrder: i })),
      };
    });
  }

  if (loading) {
    return (
      <div className="p-6 flex items-center gap-2 text-neutral-500 text-sm">
        <Spinner /> Loading page config...
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800 shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="text-neutral-500 hover:text-white text-sm"
          >
            &larr; Back
          </button>
          <div>
            <h2 className="text-lg font-semibold">
              {productName || "Product Page"}
            </h2>
            <p className="text-xs text-neutral-500">
              5 product images + 3 funnel sections
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Preview toggle */}
          <div className="flex items-center border border-neutral-700 rounded-md overflow-hidden mr-2">
            <button
              onClick={() => setShowPreview(!showPreview)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${showPreview ? "bg-neutral-700 text-white" : "text-neutral-400 hover:text-white"}`}
            >
              Preview
            </button>
            {showPreview && (
              <>
                <button
                  onClick={() => setPreviewMode("desktop")}
                  className={`px-2 py-1.5 text-xs transition-colors border-l border-neutral-700 ${previewMode === "desktop" ? "text-white" : "text-neutral-500 hover:text-neutral-300"}`}
                  title="Desktop"
                >
                  &#9634;
                </button>
                <button
                  onClick={() => setPreviewMode("mobile")}
                  className={`px-2 py-1.5 text-xs transition-colors border-l border-neutral-700 ${previewMode === "mobile" ? "text-white" : "text-neutral-500 hover:text-neutral-300"}`}
                  title="Mobile"
                >
                  &#9635;
                </button>
              </>
            )}
          </div>
          <button
            onClick={saveConfig}
            disabled={saving}
            className="px-4 py-2 rounded-md text-sm font-medium border border-neutral-700 text-neutral-300 hover:text-white hover:border-neutral-500 disabled:opacity-50 transition-colors flex items-center gap-2"
          >
            {saving && <Spinner size="sm" />}
            {saving ? "Saving..." : "Save"}
          </button>
          <button
            onClick={handleApply}
            disabled={applying}
            className="bg-white text-black px-4 py-2 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 transition-colors flex items-center gap-2"
          >
            {applying && <Spinner size="sm" />}
            {applying ? "Applying..." : "Apply to Shopify"}
          </button>
        </div>
      </div>

      {/* Split Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Editor Panel */}
        <div className={`overflow-y-auto p-6 ${showPreview ? "w-1/2 border-r border-neutral-800" : "w-full max-w-4xl"}`}>
          {/* Product Images (5 slots) */}
          <section className="bg-neutral-900 border border-neutral-800 rounded-lg p-5 mb-4">
            <h3 className="text-sm font-medium mb-3">
              Product Images ({config.images.length}/5)
            </h3>
            <ProductImageSlots
              images={config.images}
              maxSlots={5}
              storeId={storeId}
              onAdd={handleAddImage}
              onRemove={handleRemoveImage}
              onReorder={handleReorderImages}
            />
          </section>

          {/* Funnel Sections */}
          <section className="mb-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium">
                Funnel Sections ({config.funnelSections.length})
              </h3>
              {config.funnelSections.length < 5 && (
                <button
                  onClick={addFunnelSection}
                  className="text-xs text-blue-400 hover:text-blue-300"
                >
                  + Add Section
                </button>
              )}
            </div>
            <div className="space-y-3">
              {config.funnelSections.map((section, idx) => (
                <FunnelSectionEditor
                  key={section.id || `new-${idx}`}
                  section={section}
                  index={idx}
                  totalSections={config.funnelSections.length}
                  storeId={storeId}
                  productId={productId}
                  onUpdate={(updates) => updateFunnelSection(idx, updates)}
                  onDelete={() => deleteFunnelSection(idx)}
                  onMoveUp={() => moveFunnelSection(idx, "up")}
                  onMoveDown={() => moveFunnelSection(idx, "down")}
                />
              ))}
            </div>
          </section>

          {/* Settings */}
          <section className="bg-neutral-900 border border-neutral-800 rounded-lg p-5 mb-4">
            <h3 className="text-sm font-medium mb-4">Settings</h3>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-xs text-neutral-400 mb-1.5">
                  Gallery Style
                </label>
                <select
                  value={config.galleryStyle}
                  onChange={(e) =>
                    setConfig({ ...config, galleryStyle: e.target.value })
                  }
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500"
                >
                  <option value="carousel">Carousel</option>
                  <option value="grid">Grid</option>
                  <option value="stacked">Stacked</option>
                </select>
              </div>
            </div>

            <div className="space-y-3">
              {([
                { key: "showTrustBadges" as const, label: "Trust Badges" },
                { key: "stickyAddToCart" as const, label: "Sticky Add to Cart" },
                { key: "showComparePrice" as const, label: "Compare-at Price" },
              ]).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between p-3 rounded-lg border border-neutral-700 cursor-pointer hover:border-neutral-600 transition-colors"
                >
                  <span className="text-sm">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={config[item.key] as boolean}
                    onChange={(e) =>
                      setConfig({ ...config, [item.key]: e.target.checked })
                    }
                    className="rounded border-neutral-600 bg-neutral-800"
                  />
                </label>
              ))}
            </div>

            {config.showTrustBadges && (
              <div className="mt-3">
                <label className="block text-xs text-neutral-400 mb-1.5">
                  Trust Badge Text
                </label>
                <input
                  type="text"
                  value={config.trustBadgeText}
                  onChange={(e) =>
                    setConfig({ ...config, trustBadgeText: e.target.value })
                  }
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500"
                />
              </div>
            )}
          </section>

          {/* Custom CSS */}
          <section className="bg-neutral-900 border border-neutral-800 rounded-lg p-5">
            <h3 className="text-sm font-medium mb-3">Custom CSS</h3>
            <textarea
              value={config.customCss}
              onChange={(e) =>
                setConfig({ ...config, customCss: e.target.value })
              }
              placeholder=".product-gallery { /* styles */ }"
              rows={4}
              spellCheck={false}
              className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm font-mono placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500 resize-none"
            />
          </section>
        </div>

        {/* Preview Panel */}
        {showPreview && (
          <div className="w-1/2 overflow-y-auto bg-neutral-950 p-6">
            <div className="flex items-center justify-center min-h-full">
              <ProductPreview config={config} productName={productName} previewMode={previewMode} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Page ───

function ProductPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();
  const storeId = searchParams.get("store");
  const productParam = searchParams.get("product");

  const [localProductId, setLocalProductId] = useState<string | null>(null);
  const [shopifyProductId, setShopifyProductId] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);

  useEffect(() => {
    if (!productParam || !storeId) {
      setLocalProductId(null);
      setShopifyProductId(null);
      setResolving(false);
      return;
    }

    setResolving(true);
    setResolveError(null);

    if (productParam.startsWith("shopify-")) {
      const shopId = productParam.replace("shopify-", "");
      setShopifyProductId(shopId);
      ensureLocalProduct(shopId);
    } else {
      setLocalProductId(productParam);
      fetch(`/dropshipping/api/products/${productParam}/page-config`)
        .then((r) => r.json())
        .then((data) => {
          if (data?.shopifyProductId) {
            setShopifyProductId(data.shopifyProductId);
          }
          setResolving(false);
        })
        .catch((e) => {
          setResolveError("Failed to load product");
          setResolving(false);
          toast("error", "Failed to load product", e.message);
        });
    }
  }, [productParam, storeId]);

  async function ensureLocalProduct(shopifyId: string) {
    try {
      const res = await fetch(`/dropshipping/api/products?storeId=${storeId}`);
      if (!res.ok) throw new Error("Failed to fetch products");
      const products = await res.json();
      const existing = products.find(
        (p: { shopifyProductId: string | null }) =>
          p.shopifyProductId === shopifyId
      );

      if (existing) {
        setLocalProductId(existing.id);
      } else {
        const shopifyRes = await fetch(
          `/dropshipping/api/shopify/products?storeId=${storeId}`
        );
        if (!shopifyRes.ok) throw new Error("Failed to fetch Shopify products");
        const shopifyProducts: ShopifyProduct[] = await shopifyRes.json();
        const sp = shopifyProducts.find((p) => String(p.id) === shopifyId);

        const createRes = await fetch("/dropshipping/api/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: sp?.title || "Untitled Product",
            niche: "",
            storeId,
            shopifyProductId: shopifyId,
            stage: "store-live",
          }),
        });
        if (!createRes.ok) throw new Error("Failed to create local product");
        const created = await createRes.json();
        setLocalProductId(created.id);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to load product";
      setResolveError(msg);
      toast("error", msg);
    } finally {
      setResolving(false);
    }
  }

  function handleSelectProduct(productId: string, shopifyId: number) {
    const params = new URLSearchParams(window.location.search);
    params.set("product", productId);
    router.push(`/store-builder/product-page?${params.toString()}`);
  }

  function handleBack() {
    setLocalProductId(null);
    setShopifyProductId(null);
    const params = new URLSearchParams(window.location.search);
    params.delete("product");
    router.push(`/store-builder/product-page?${params.toString()}`);
  }

  if (!storeId) {
    return (
      <div className="p-6 text-neutral-500 text-sm">
        Select a store to configure product pages.
      </div>
    );
  }

  // Loading state while resolving product IDs
  if (productParam && resolving) {
    return (
      <div className="p-6 flex items-center gap-2 text-neutral-500 text-sm">
        <Spinner /> Loading product...
      </div>
    );
  }

  // Error resolving product
  if (productParam && resolveError) {
    return (
      <div className="p-6 max-w-xl">
        <div className="bg-red-950/30 border border-red-900 rounded-lg p-6">
          <p className="text-sm text-red-400 mb-3">{resolveError}</p>
          <button
            onClick={handleBack}
            className="text-xs text-neutral-400 hover:text-white underline"
          >
            &larr; Back to products
          </button>
        </div>
      </div>
    );
  }

  // Product editor mode
  if (productParam && localProductId && shopifyProductId) {
    return (
      <ProductPageEditor
        storeId={storeId}
        productId={localProductId}
        shopifyProductId={shopifyProductId}
        onBack={handleBack}
      />
    );
  }

  // Product picker mode
  return (
    <div className="p-6 max-w-4xl">
      <div className="mb-6">
        <h2 className="text-lg font-semibold">Product Page</h2>
        <p className="text-xs text-neutral-500">
          Select a product to design its page
        </p>
      </div>
      <ProductPicker storeId={storeId} onSelect={handleSelectProduct} />
    </div>
  );
}

export default function ProductPageEditorPage() {
  return (
    <Suspense>
      <ProductPageContent />
    </Suspense>
  );
}
