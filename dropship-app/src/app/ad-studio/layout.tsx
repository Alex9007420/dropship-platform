"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useState, useCallback, useEffect } from "react";

const tabs = [
  { href: "/ad-studio", label: "Overview" },
  { href: "/ad-studio/discover", label: "Discover" },
  { href: "/ad-studio/clips", label: "Clip Library" },
  { href: "/ad-studio/compose", label: "Compose" },
  { href: "/ad-studio/voiceovers", label: "Voiceovers" },
];

interface Product {
  id: string;
  name: string;
  stage: string;
}

function ProductSelector({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (id: string) => void;
}) {
  const [products, setProducts] = useState<Product[]>([]);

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
      });
  }, []);

  return (
    <select
      value={value || ""}
      onChange={(e) => onChange(e.target.value)}
      className="bg-neutral-800 border border-neutral-700 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-neutral-500"
    >
      <option value="">Select product...</option>
      {products.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>
  );
}

function AdStudioNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [productId, setProductId] = useState<string | null>(
    searchParams.get("product")
  );

  const handleProductChange = useCallback((id: string) => {
    setProductId(id || null);
    const url = new URL(window.location.href);
    if (id) {
      url.searchParams.set("product", id);
    } else {
      url.searchParams.delete("product");
    }
    window.history.replaceState({}, "", url.toString());
  }, []);

  return (
    <div className="border-b border-neutral-800 px-6 pt-4 pb-0">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold">Ad Studio</h1>
        <ProductSelector value={productId} onChange={handleProductChange} />
      </div>
      <nav className="flex gap-1 -mb-px">
        {tabs.map((tab) => {
          const active =
            tab.href === "/ad-studio"
              ? pathname === "/ad-studio"
              : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={`${tab.href}${productId ? `?product=${productId}` : ""}`}
              className={`px-3 py-2 text-sm rounded-t-md border-b-2 transition-colors ${
                active
                  ? "border-white text-white"
                  : "border-transparent text-neutral-500 hover:text-neutral-300"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export default function AdStudioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col h-full">
      <Suspense>
        <AdStudioNav />
      </Suspense>
      <div className="flex-1 overflow-auto">{children}</div>
    </div>
  );
}
