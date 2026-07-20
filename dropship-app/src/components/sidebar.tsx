"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useOutlines, useOutlineToggle } from "@/components/outline-provider";

const nav = [
  { href: "/", label: "Pipeline", icon: "📋" },
  { href: "/products", label: "Products", icon: "📦" },
  { href: "/research", label: "Research", icon: "🔍" },
  { href: "/competitors", label: "Competitors", icon: "🎯" },
  { href: "/store-builder", label: "Store Builder", icon: "🏪" },
  { href: "/ad-studio", label: "Ad Studio", icon: "🎬" },
  { href: "/performance", label: "Performance", icon: "📊" },
  { href: "/settings", label: "Settings", icon: "⚙️" },
];

export function Sidebar() {
  const pathname = usePathname();
  const outlines = useOutlines();
  const toggleOutlines = useOutlineToggle();

  return (
    <aside className="w-56 shrink-0 border-r border-neutral-800 bg-neutral-950 flex flex-col">
      <div className="px-4 py-5 border-b border-neutral-800">
        <h1 className="text-lg font-bold tracking-tight text-white">
          DropShip Agent
        </h1>
        <p className="text-xs text-neutral-500 mt-0.5">AI-first pipeline</p>
      </div>
      <nav className="flex-1 px-2 py-3 space-y-0.5">
        {nav.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors ${
                active
                  ? "bg-neutral-800 text-white"
                  : "text-neutral-400 hover:text-white hover:bg-neutral-900"
              }`}
            >
              <span className="text-base">{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="px-3 py-3 border-t border-neutral-800">
        <button
          onClick={toggleOutlines}
          className={`flex items-center gap-2 w-full px-3 py-2 rounded-md text-xs transition-colors ${
            outlines
              ? "bg-red-900/30 text-red-400"
              : "text-neutral-500 hover:text-neutral-300 hover:bg-neutral-900"
          }`}
        >
          <span className="text-base">{outlines ? "[ ]" : "[ ]"}</span>
          {outlines ? "Outlines ON" : "Show outlines"}
        </button>
      </div>
    </aside>
  );
}
