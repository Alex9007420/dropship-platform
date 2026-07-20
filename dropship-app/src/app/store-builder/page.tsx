"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";

interface ShopifyProduct {
  id: number;
  title: string;
  status: string;
  product_type: string;
  variants: Array<{
    price: string;
    compare_at_price: string | null;
    inventory_quantity: number;
  }>;
  images: Array<{ src: string }>;
  handle: string;
}

interface ShopInfo {
  name: string;
  domain: string;
  email: string;
  primary_locale: string;
  currency: string;
}

function StoreBuilderContent() {
  const searchParams = useSearchParams();
  const storeId = searchParams.get("store");
  const [shop, setShop] = useState<ShopInfo | null>(null);
  const [products, setProducts] = useState<ShopifyProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [importUrl, setImportUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  // Create product form
  const [showForm, setShowForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    price: "",
    compareAtPrice: "",
    productType: "",
    imageUrls: "",
  });

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [shopRes, productsRes] = await Promise.all([
        fetch("/dropshipping/api/shopify/shop"),
        fetch("/dropshipping/api/shopify/products"),
      ]);

      if (!shopRes.ok) {
        const err = await shopRes.json();
        setError(err.error || "Failed to connect to Shopify");
        return;
      }

      setShop(await shopRes.json());
      setProducts(await productsRes.json());
    } catch {
      setError("Failed to connect to Shopify");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate() {
    setCreating(true);
    try {
      const res = await fetch("/dropshipping/api/shopify/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          imageUrls: form.imageUrls
            ? form.imageUrls.split("\n").filter(Boolean)
            : [],
        }),
      });

      if (res.ok) {
        setShowForm(false);
        setForm({
          title: "",
          description: "",
          price: "",
          compareAtPrice: "",
          productType: "",
          imageUrls: "",
        });
        loadData();
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleAliImport() {
    if (!importUrl.trim()) return;
    setImporting(true);
    setImportError(null);

    try {
      const res = await fetch("/dropshipping/api/aliexpress/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: importUrl.trim(), storeId }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Import failed");
      }
      setShowImport(false);
      setImportUrl("");
      loadData();
    } catch (e) {
      setImportError(e instanceof Error ? e.message : "Import failed");
    } finally {
      setImporting(false);
    }
  }

  if (loading) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-bold mb-2">Store Builder</h1>
        <div className="flex items-center gap-2 text-neutral-500 text-sm">
          <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-20" />
            <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          </svg>
          Loading Shopify data...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-bold mb-2">Store Builder</h1>
        <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-6 max-w-xl">
          <p className="text-sm text-red-400">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Store Builder</h1>
          <p className="text-neutral-500 text-sm">
            Manage products on Shopify
          </p>
        </div>
        {shop && (
          <div className="text-right">
            <p className="text-sm font-medium">{shop.name}</p>
            <a
              href={`https://${shop.domain}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-blue-400 hover:text-blue-300"
            >
              {shop.domain} &rarr;
            </a>
          </div>
        )}
      </div>

      {/* Existing Products */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium text-neutral-400 uppercase tracking-wide">
            Products ({products.length})
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowImport(!showImport)}
              className="text-sm px-3 py-1.5 rounded-md font-medium border border-neutral-700 text-neutral-300 hover:text-white hover:border-neutral-500 transition-colors"
            >
              Import from AliExpress
            </button>
            <button
              onClick={() => setShowForm(!showForm)}
              className="text-sm bg-white text-black px-3 py-1.5 rounded-md font-medium hover:bg-neutral-200 transition-colors"
            >
              + New Product
            </button>
          </div>
        </div>

        {products.length === 0 ? (
          <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-8 text-center">
            <p className="text-sm text-neutral-400">
              No products on Shopify yet.
            </p>
            <p className="text-xs text-neutral-600 mt-1">
              Create your first product or push one from the Pipeline.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {products.map((product) => (
              <div
                key={product.id}
                className="bg-neutral-900 border border-neutral-800 rounded-lg p-4 flex items-center gap-4"
              >
                {product.images[0] ? (
                  <img
                    src={product.images[0].src}
                    alt={product.title}
                    className="w-14 h-14 rounded-md object-cover"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-md bg-neutral-800 flex items-center justify-center text-neutral-600 text-xs">
                    No img
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {product.title}
                  </p>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-xs text-neutral-500">
                      {product.variants[0]?.price
                        ? `CHF ${product.variants[0].price}`
                        : "No price"}
                    </span>
                    {product.variants[0]?.compare_at_price && (
                      <span className="text-xs text-neutral-600 line-through">
                        CHF {product.variants[0].compare_at_price}
                      </span>
                    )}
                    {product.product_type && (
                      <span className="text-xs text-neutral-600">
                        {product.product_type}
                      </span>
                    )}
                  </div>
                </div>
                <span
                  className={`text-xs px-2 py-1 rounded ${
                    product.status === "active"
                      ? "bg-green-900/30 text-green-400"
                      : "bg-neutral-800 text-neutral-500"
                  }`}
                >
                  {product.status}
                </span>
                <a
                  href={`/dropshipping/store-builder/product-page?store=${storeId}&product=shopify-${product.id}`}
                  className="text-xs text-blue-400 hover:text-blue-300 shrink-0"
                >
                  Design Page
                </a>
                <a
                  href={`https://${shop?.domain}/products/${product.handle}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-neutral-500 hover:text-neutral-300 shrink-0"
                >
                  View
                </a>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* AliExpress Import */}
      {showImport && (
        <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-5 mb-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-medium">Import from AliExpress</h2>
            <button
              onClick={() => setShowImport(false)}
              className="text-xs text-neutral-500 hover:text-neutral-300"
            >
              Cancel
            </button>
          </div>
          <p className="text-xs text-neutral-500 mb-3">
            Paste an AliExpress product URL to import product data and create it on Shopify.
          </p>
          <input
            type="text"
            value={importUrl}
            onChange={(e) => setImportUrl(e.target.value)}
            placeholder="https://www.aliexpress.com/item/..."
            className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500 mb-3"
          />
          {importError && (
            <div className="bg-red-900/20 border border-red-800 rounded-md px-3 py-2 mb-3">
              <p className="text-xs text-red-400">{importError}</p>
            </div>
          )}
          <button
            onClick={handleAliImport}
            disabled={importing || !importUrl.trim()}
            className="w-full bg-white text-black py-2 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {importing ? "Importing..." : "Import Product"}
          </button>
        </div>
      )}

      {/* Create Product Form */}
      {showForm && (
        <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-medium">Create Product on Shopify</h2>
            <button
              onClick={() => setShowForm(false)}
              className="text-xs text-neutral-500 hover:text-neutral-300"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-4">
            <div className="col-span-2">
              <label className="block text-xs text-neutral-400 mb-1">
                Title *
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Facelift Wand - Anti-Aging Device"
                className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs text-neutral-400 mb-1">
                Description (HTML)
              </label>
              <textarea
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="<p>Product description with benefits...</p>"
                rows={4}
                className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500 resize-none font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1">
                Price (CHF)
              </label>
              <input
                type="text"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                placeholder="29.99"
                className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1">
                Compare-at Price
              </label>
              <input
                type="text"
                value={form.compareAtPrice}
                onChange={(e) =>
                  setForm({ ...form, compareAtPrice: e.target.value })
                }
                placeholder="49.99"
                className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1">
                Product Type
              </label>
              <input
                type="text"
                value={form.productType}
                onChange={(e) =>
                  setForm({ ...form, productType: e.target.value })
                }
                placeholder="e.g. Beauty Device"
                className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1">
                Image URLs (one per line)
              </label>
              <textarea
                value={form.imageUrls}
                onChange={(e) =>
                  setForm({ ...form, imageUrls: e.target.value })
                }
                placeholder="https://example.com/image1.jpg"
                rows={2}
                className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500 resize-none"
              />
            </div>
          </div>

          <p className="text-xs text-neutral-600 mb-3">
            Product will be created as Draft. Publish from Shopify admin when
            ready.
          </p>

          <button
            onClick={handleCreate}
            disabled={creating || !form.title}
            className="w-full bg-white text-black py-2.5 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {creating ? "Creating..." : "Create Draft Product"}
          </button>
        </div>
      )}
    </div>
  );
}

export default function StoreBuilderPage() {
  return (
    <Suspense>
      <StoreBuilderContent />
    </Suspense>
  );
}
