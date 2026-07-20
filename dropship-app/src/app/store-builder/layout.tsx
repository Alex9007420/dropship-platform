"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { StoreSelector } from "@/components/store-selector";
import { Suspense, useState, useCallback } from "react";

const tabs = [
  { href: "/store-builder", label: "Overview" },
  { href: "/store-builder/branding", label: "Branding" },
  { href: "/store-builder/product-page", label: "Product Page" },
  { href: "/store-builder/home-page", label: "Home Page" },
  { href: "/store-builder/images", label: "Images" },
  { href: "/store-builder/reviews", label: "Reviews" },
  { href: "/store-builder/copy", label: "Copy from Store" },
  { href: "/store-builder/website-research", label: "Website Research" },
];

function StoreBuilderNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [storeId, setStoreId] = useState<string | null>(
    searchParams.get("store")
  );

  const handleStoreChange = useCallback((id: string) => {
    setStoreId(id);
    const url = new URL(window.location.href);
    url.searchParams.set("store", id);
    window.history.replaceState({}, "", url.toString());
  }, []);

  return (
    <div className="border-b border-neutral-800 px-6 pt-4 pb-0">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold">Store Builder</h1>
        <StoreSelector value={storeId} onChange={handleStoreChange} />
      </div>
      <nav className="flex gap-1 -mb-px">
        {tabs.map((tab) => {
          const active =
            tab.href === "/store-builder"
              ? pathname === "/store-builder"
              : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={`${tab.href}${storeId ? `?store=${storeId}` : ""}`}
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

export default function StoreBuilderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col h-full">
      <Suspense>
        <StoreBuilderNav />
      </Suspense>
      <div className="flex-1 overflow-auto">{children}</div>
    </div>
  );
}
