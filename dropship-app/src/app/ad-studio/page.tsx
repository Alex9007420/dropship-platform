"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";

interface Product {
  id: string;
  name: string;
  niche: string;
  stage: string;
  _count?: {
    sourceVideos: number;
    clips: number;
    adCompositions: number;
    voiceovers: number;
  };
}

interface Stats {
  sourceVideos: number;
  clips: number;
  adCompositions: number;
  voiceovers: number;
}

function AdStudioOverview() {
  const searchParams = useSearchParams();
  const productId = searchParams.get("product");
  const [products, setProducts] = useState<Product[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/dropshipping/api/products")
      .then((r) => r.json())
      .then((data: Product[]) => {
        const eligible = data.filter((p) =>
          ["store-live", "creatives-ready", "testing", "scaling"].includes(
            p.stage
          )
        );
        setProducts(eligible);
        if (productId) {
          const found = data.find((p) => p.id === productId);
          setSelectedProduct(found || null);
        }
      })
      .finally(() => setLoading(false));
  }, [productId]);

  useEffect(() => {
    if (!productId) {
      setStats(null);
      return;
    }
    Promise.all([
      fetch(`/dropshipping/api/ad-studio/videos?productId=${productId}`).then((r) =>
        r.json()
      ),
      fetch(`/dropshipping/api/ad-studio/clips?productId=${productId}`).then((r) =>
        r.json()
      ),
      fetch(`/dropshipping/api/ad-studio/compositions?productId=${productId}`).then((r) =>
        r.json()
      ),
      fetch(`/dropshipping/api/ad-studio/voiceovers?productId=${productId}`).then((r) =>
        r.json()
      ),
    ]).then(([videos, clips, compositions, voiceovers]) => {
      setStats({
        sourceVideos: Array.isArray(videos) ? videos.length : 0,
        clips: Array.isArray(clips) ? clips.length : 0,
        adCompositions: Array.isArray(compositions) ? compositions.length : 0,
        voiceovers: Array.isArray(voiceovers) ? voiceovers.length : 0,
      });
    });
  }, [productId]);

  if (loading) {
    return (
      <div className="p-6 text-neutral-500 text-sm">Loading products...</div>
    );
  }

  // No product selected — show product picker grid
  if (!productId) {
    return (
      <div className="p-6">
        <h2 className="text-lg font-semibold mb-1">Select a Product</h2>
        <p className="text-neutral-500 text-sm mb-6">
          Choose a product to start creating ad content.
        </p>
        {products.length === 0 ? (
          <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-6">
            <p className="text-sm text-neutral-400">
              No products ready for creatives yet. Products need to be in stage
              &quot;store-live&quot; or later.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map((p) => (
              <Link
                key={p.id}
                href={`/ad-studio?product=${p.id}`}
                className="bg-neutral-900 border border-neutral-800 rounded-lg p-5 hover:border-neutral-600 transition-colors"
              >
                <h3 className="font-medium mb-1">{p.name}</h3>
                <p className="text-xs text-neutral-500">{p.niche}</p>
                <span className="inline-block mt-3 text-xs px-2 py-0.5 rounded bg-neutral-800 text-neutral-400">
                  {p.stage}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Product selected — show dashboard
  const statCards = [
    {
      label: "Source Videos",
      value: stats?.sourceVideos ?? "...",
      href: `/ad-studio/discover?product=${productId}`,
      action: "Discover Videos",
    },
    {
      label: "Clips",
      value: stats?.clips ?? "...",
      href: `/ad-studio/clips?product=${productId}`,
      action: "View Library",
    },
    {
      label: "Compositions",
      value: stats?.adCompositions ?? "...",
      href: `/ad-studio/compose?product=${productId}`,
      action: "Create Ad",
    },
    {
      label: "Voiceovers",
      value: stats?.voiceovers ?? "...",
      href: `/ad-studio/voiceovers?product=${productId}`,
      action: "Generate Voice",
    },
  ];

  return (
    <div className="p-6">
      <h2 className="text-lg font-semibold mb-1">
        {selectedProduct?.name || "Product"}
      </h2>
      <p className="text-neutral-500 text-sm mb-6">Ad Studio Dashboard</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="bg-neutral-900 border border-neutral-800 rounded-lg p-5 hover:border-neutral-600 transition-colors"
          >
            <p className="text-xs text-neutral-500 mb-1">{card.label}</p>
            <p className="text-2xl font-bold mb-3">{card.value}</p>
            <span className="text-xs text-blue-400">{card.action} &rarr;</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function AdStudioPage() {
  return (
    <Suspense>
      <AdStudioOverview />
    </Suspense>
  );
}
