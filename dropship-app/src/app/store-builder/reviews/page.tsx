"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";

interface Review {
  id: string;
  author: string;
  rating: number;
  title: string | null;
  body: string;
  photoUrl: string | null;
  verified: boolean;
  reviewDate: string;
}

interface Product {
  id: string;
  name: string;
  shopifyProductId: string | null;
}

interface WidgetConfig {
  layout: string;
  showPhotos: boolean;
  showVerified: boolean;
  showRatingFilter: boolean;
  maxDisplay: number;
  headerText: string;
  customCss: string;
}

const DEFAULT_WIDGET: WidgetConfig = {
  layout: "list",
  showPhotos: true,
  showVerified: true,
  showRatingFilter: true,
  maxDisplay: 10,
  headerText: "Customer Reviews",
  customCss: "",
};

function Stars({ rating, size = "sm" }: { rating: number; size?: "sm" | "lg" }) {
  const sizeClass = size === "lg" ? "text-lg" : "text-sm";
  return (
    <span className={sizeClass}>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={i < rating ? "text-yellow-400" : "text-neutral-700"}>
          &#9733;
        </span>
      ))}
    </span>
  );
}

function ReviewsContent() {
  const searchParams = useSearchParams();
  const storeId = searchParams.get("store");

  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<string | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [widgetConfig, setWidgetConfig] = useState<WidgetConfig>(DEFAULT_WIDGET);

  // Add review form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newReview, setNewReview] = useState({
    author: "",
    rating: 5,
    title: "",
    body: "",
    photoUrl: "",
    verified: false,
  });

  // Import
  const [showImport, setShowImport] = useState(false);
  const [importJson, setImportJson] = useState("");
  const [importError, setImportError] = useState<string | null>(null);

  // Push state
  const [pushing, setPushing] = useState(false);
  const [pushed, setPushed] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);

  // Editing
  const [editingId, setEditingId] = useState<string | null>(null);

  // Load products
  useEffect(() => {
    if (!storeId) return;
    fetch(`/dropshipping/api/products?storeId=${storeId}`)
      .then((r) => r.json())
      .then((data) => {
        setProducts(data);
        setLoading(false);
      });
  }, [storeId]);

  // Load widget config
  useEffect(() => {
    if (!storeId) return;
    fetch(`/dropshipping/api/stores/${storeId}/review-widget`)
      .then((r) => r.json())
      .then((data) => {
        if (data) setWidgetConfig({ ...DEFAULT_WIDGET, ...data, customCss: data.customCss || "" });
      });
  }, [storeId]);

  // Load reviews for selected product
  const loadReviews = useCallback(async () => {
    if (!selectedProduct) return;
    const res = await fetch(
      `/dropshipping/api/products/${selectedProduct}/reviews`
    );
    if (res.ok) setReviews(await res.json());
  }, [selectedProduct]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  async function handleAddReview() {
    if (!selectedProduct || !newReview.author || !newReview.body) return;

    const res = await fetch(
      `/dropshipping/api/products/${selectedProduct}/reviews`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newReview),
      }
    );

    if (res.ok) {
      setShowAddForm(false);
      setNewReview({ author: "", rating: 5, title: "", body: "", photoUrl: "", verified: false });
      loadReviews();
    }
  }

  async function handleDeleteReview(reviewId: string) {
    await fetch(
      `/dropshipping/api/products/${selectedProduct}/reviews?reviewId=${reviewId}`,
      { method: "DELETE" }
    );
    loadReviews();
  }

  async function handleImport() {
    if (!selectedProduct || !importJson.trim()) return;
    setImportError(null);

    try {
      const parsed = JSON.parse(importJson);
      const reviewsArr = Array.isArray(parsed) ? parsed : parsed.reviews;
      if (!Array.isArray(reviewsArr)) {
        throw new Error("Expected an array of reviews");
      }

      const res = await fetch(
        `/dropshipping/api/products/${selectedProduct}/reviews/import`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reviews: reviewsArr }),
        }
      );

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Import failed");
      }

      const result = await res.json();
      setShowImport(false);
      setImportJson("");
      loadReviews();
      alert(`Imported ${result.imported} reviews`);
    } catch (e) {
      setImportError(e instanceof Error ? e.message : "Invalid JSON");
    }
  }

  async function handleSaveWidget() {
    if (!storeId) return;
    await fetch(`/dropshipping/api/stores/${storeId}/review-widget`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(widgetConfig),
    });
  }

  async function handlePushToShopify() {
    if (!storeId || !selectedProduct) return;
    setPushing(true);
    setPushed(false);
    setPushError(null);

    await handleSaveWidget();

    try {
      const res = await fetch(
        `/dropshipping/api/stores/${storeId}/apply-review-widget`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId: selectedProduct }),
        }
      );
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to push");
      }
      setPushed(true);
      setTimeout(() => setPushed(false), 3000);
    } catch (e) {
      setPushError(e instanceof Error ? e.message : "Push failed");
    } finally {
      setPushing(false);
    }
  }

  if (!storeId) {
    return (
      <div className="p-6 text-neutral-500 text-sm">
        Select a store to manage reviews.
      </div>
    );
  }

  if (loading) {
    return <div className="p-6 text-neutral-500 text-sm">Loading...</div>;
  }

  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold">Reviews</h2>
          <p className="text-xs text-neutral-500">
            Create, import, and manage product reviews
          </p>
        </div>
        {selectedProduct && (
          <button
            onClick={handlePushToShopify}
            disabled={pushing}
            className="bg-white text-black px-4 py-2 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 transition-colors"
          >
            {pushing
              ? "Pushing..."
              : pushed
              ? "Pushed to Shopify"
              : "Push Reviews to Shopify"}
          </button>
        )}
      </div>

      {pushError && (
        <div className="bg-red-900/20 border border-red-800 rounded-md px-3 py-2 mb-4">
          <p className="text-xs text-red-400">{pushError}</p>
        </div>
      )}

      {/* Product Selector */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-4 mb-4">
        <label className="block text-xs text-neutral-400 mb-1.5">
          Product
        </label>
        <select
          value={selectedProduct || ""}
          onChange={(e) => setSelectedProduct(e.target.value || null)}
          className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500"
        >
          <option value="">Select a product</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {selectedProduct && (
        <>
          {/* Reviews Actions */}
          <div className="flex items-center gap-2 mb-4">
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="text-sm px-3 py-1.5 rounded-md font-medium border border-neutral-700 text-neutral-300 hover:text-white hover:border-neutral-500 transition-colors"
            >
              + Add Review
            </button>
            <button
              onClick={() => setShowImport(!showImport)}
              className="text-sm px-3 py-1.5 rounded-md font-medium border border-neutral-700 text-neutral-300 hover:text-white hover:border-neutral-500 transition-colors"
            >
              Import JSON
            </button>
            <span className="text-xs text-neutral-500 ml-auto">
              {reviews.length} review{reviews.length !== 1 ? "s" : ""}
            </span>
          </div>

          {/* Add Review Form */}
          {showAddForm && (
            <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-5 mb-4">
              <h3 className="text-sm font-medium mb-3">Add Review</h3>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <label className="block text-xs text-neutral-400 mb-1">Author</label>
                  <input
                    type="text"
                    value={newReview.author}
                    onChange={(e) => setNewReview({ ...newReview, author: e.target.value })}
                    placeholder="Jane D."
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-neutral-400 mb-1">Rating</label>
                  <select
                    value={newReview.rating}
                    onChange={(e) => setNewReview({ ...newReview, rating: parseInt(e.target.value) })}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>{r} star{r !== 1 ? "s" : ""}</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs text-neutral-400 mb-1">Title (optional)</label>
                  <input
                    type="text"
                    value={newReview.title}
                    onChange={(e) => setNewReview({ ...newReview, title: e.target.value })}
                    placeholder="Great product!"
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs text-neutral-400 mb-1">Review</label>
                  <textarea
                    value={newReview.body}
                    onChange={(e) => setNewReview({ ...newReview, body: e.target.value })}
                    placeholder="Write the review text..."
                    rows={3}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500 resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-neutral-400 mb-1">Photo URL (optional)</label>
                  <input
                    type="text"
                    value={newReview.photoUrl}
                    onChange={(e) => setNewReview({ ...newReview, photoUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500"
                  />
                </div>
                <div className="flex items-center">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newReview.verified}
                      onChange={(e) => setNewReview({ ...newReview, verified: e.target.checked })}
                      className="rounded border-neutral-600 bg-neutral-800"
                    />
                    <span className="text-sm">Verified Purchase</span>
                  </label>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleAddReview}
                  disabled={!newReview.author || !newReview.body}
                  className="bg-white text-black px-4 py-2 rounded-md text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 transition-colors"
                >
                  Add Review
                </button>
                <button
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 rounded-md text-sm text-neutral-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Import JSON */}
          {showImport && (
            <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-5 mb-4">
              <h3 className="text-sm font-medium mb-2">Import Reviews</h3>
              <p className="text-xs text-neutral-500 mb-3">
                Paste JSON array: [{'"'}author{'"'}: {'"'}Name{'"'}, {'"'}rating{'"'}: 5, {'"'}body{'"'}: {'"'}Review text{'"'}, {'"'}photoUrl{'"'}: {'"'}...{'"'}, {'"'}verified{'"'}: true]
              </p>
              <textarea
                value={importJson}
                onChange={(e) => setImportJson(e.target.value)}
                placeholder='[{"author": "Jane", "rating": 5, "body": "Amazing product!"}]'
                rows={6}
                spellCheck={false}
                className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm font-mono placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500 resize-none mb-3"
              />
              {importError && (
                <p className="text-xs text-red-400 mb-2">{importError}</p>
              )}
              <div className="flex gap-2">
                <button
                  onClick={handleImport}
                  className="bg-white text-black px-4 py-2 rounded-md text-sm font-medium hover:bg-neutral-200 transition-colors"
                >
                  Import
                </button>
                <button
                  onClick={() => setShowImport(false)}
                  className="px-4 py-2 rounded-md text-sm text-neutral-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Reviews List */}
          {reviews.length === 0 ? (
            <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-8 text-center mb-6">
              <p className="text-sm text-neutral-400">No reviews yet.</p>
              <p className="text-xs text-neutral-600 mt-1">
                Add reviews manually or import from JSON.
              </p>
            </div>
          ) : (
            <div className="space-y-2 mb-6">
              {reviews.map((review) => (
                <div
                  key={review.id}
                  className="bg-neutral-900 border border-neutral-800 rounded-lg p-4"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <Stars rating={review.rating} />
                      <span className="text-sm font-medium">
                        {review.author}
                      </span>
                      {review.verified && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-green-900/30 text-green-400">
                          Verified
                        </span>
                      )}
                      <span className="text-[10px] text-neutral-600">
                        {new Date(review.reviewDate).toLocaleDateString()}
                      </span>
                    </div>
                    <button
                      onClick={() => handleDeleteReview(review.id)}
                      className="text-xs text-neutral-600 hover:text-red-400"
                    >
                      Delete
                    </button>
                  </div>
                  {review.title && (
                    <p className="text-sm font-medium mb-1">{review.title}</p>
                  )}
                  <p className="text-sm text-neutral-300">{review.body}</p>
                  {review.photoUrl && (
                    <img
                      src={review.photoUrl}
                      alt="Review photo"
                      className="mt-2 w-16 h-16 rounded-md object-cover"
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Widget Config */}
          <section className="bg-neutral-900 border border-neutral-800 rounded-lg p-5 mb-4">
            <h3 className="text-sm font-medium mb-4">Widget Settings</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-neutral-400 mb-1.5">
                  Layout
                </label>
                <select
                  value={widgetConfig.layout}
                  onChange={(e) =>
                    setWidgetConfig({ ...widgetConfig, layout: e.target.value })
                  }
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500"
                >
                  <option value="list">List</option>
                  <option value="grid">Grid</option>
                  <option value="carousel">Carousel</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-neutral-400 mb-1.5">
                  Max Display
                </label>
                <input
                  type="number"
                  value={widgetConfig.maxDisplay}
                  onChange={(e) =>
                    setWidgetConfig({
                      ...widgetConfig,
                      maxDisplay: parseInt(e.target.value) || 10,
                    })
                  }
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs text-neutral-400 mb-1.5">
                  Header Text
                </label>
                <input
                  type="text"
                  value={widgetConfig.headerText}
                  onChange={(e) =>
                    setWidgetConfig({ ...widgetConfig, headerText: e.target.value })
                  }
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-neutral-500"
                />
              </div>
            </div>

            <div className="space-y-2 mt-4">
              {[
                { key: "showPhotos" as const, label: "Show review photos" },
                { key: "showVerified" as const, label: "Show verified badge" },
                { key: "showRatingFilter" as const, label: "Show rating filter" },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between p-2 rounded border border-neutral-700 cursor-pointer hover:border-neutral-600 transition-colors"
                >
                  <span className="text-sm">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={widgetConfig[item.key]}
                    onChange={(e) =>
                      setWidgetConfig({
                        ...widgetConfig,
                        [item.key]: e.target.checked,
                      })
                    }
                    className="rounded border-neutral-600 bg-neutral-800"
                  />
                </label>
              ))}
            </div>
          </section>

          {/* Custom CSS */}
          <section className="bg-neutral-900 border border-neutral-800 rounded-lg p-5">
            <h3 className="text-sm font-medium mb-3">Widget Custom CSS</h3>
            <textarea
              value={widgetConfig.customCss}
              onChange={(e) =>
                setWidgetConfig({ ...widgetConfig, customCss: e.target.value })
              }
              placeholder=".reviews-widget { /* styles */ }"
              rows={3}
              spellCheck={false}
              className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm font-mono placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500 resize-none"
            />
          </section>
        </>
      )}
    </div>
  );
}

export default function ReviewsPage() {
  return (
    <Suspense>
      <ReviewsContent />
    </Suspense>
  );
}
