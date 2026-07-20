"use client";

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";

const OutlineContext = createContext(false);
const OutlineToggleContext = createContext<() => void>(() => {});

export function useOutlines() {
  return useContext(OutlineContext);
}

export function useOutlineToggle() {
  return useContext(OutlineToggleContext);
}

function getLabel(el: HTMLElement): string {
  const tag = el.tagName.toLowerCase();

  // Check for React-style data attributes or component hints
  const role = el.getAttribute("role");
  const id = el.id;
  const classes = Array.from(el.classList)
    .filter((c) => !c.startsWith("debug-") && c.length < 30)
    .slice(0, 3)
    .join(".");

  let label = tag;
  if (id) label += `#${id}`;
  if (classes) label += `.${classes}`;
  if (role) label += `[${role}]`;

  return label;
}

export function OutlineProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false);

  const handleMouseOver = useCallback((e: MouseEvent) => {
    const target = e.target as HTMLElement;
    if (!target || target === document.body || target === document.documentElement) return;

    // Remove previous label
    const prev = document.getElementById("debug-element-label");
    if (prev) prev.remove();

    const label = getLabel(target);

    const tooltip = document.createElement("div");
    tooltip.id = "debug-element-label";
    tooltip.textContent = label;
    tooltip.style.cssText = `
      position: fixed;
      z-index: 99999;
      background: rgba(0,0,0,0.85);
      color: #f87171;
      font-size: 11px;
      font-family: monospace;
      padding: 2px 6px;
      border-radius: 3px;
      pointer-events: none;
      white-space: nowrap;
      border: 1px solid rgba(239,68,68,0.5);
    `;

    const rect = target.getBoundingClientRect();
    tooltip.style.top = `${Math.max(0, rect.top - 20)}px`;
    tooltip.style.left = `${Math.max(0, rect.left)}px`;

    document.body.appendChild(tooltip);
  }, []);

  const handleMouseOut = useCallback(() => {
    const prev = document.getElementById("debug-element-label");
    if (prev) prev.remove();
  }, []);

  useEffect(() => {
    if (enabled) {
      document.body.classList.add("debug-outlines");
      document.addEventListener("mouseover", handleMouseOver, true);
      document.addEventListener("mouseout", handleMouseOut, true);
    } else {
      document.body.classList.remove("debug-outlines");
      document.removeEventListener("mouseover", handleMouseOver, true);
      document.removeEventListener("mouseout", handleMouseOut, true);
      const prev = document.getElementById("debug-element-label");
      if (prev) prev.remove();
    }
    return () => {
      document.removeEventListener("mouseover", handleMouseOver, true);
      document.removeEventListener("mouseout", handleMouseOut, true);
    };
  }, [enabled, handleMouseOver, handleMouseOut]);

  return (
    <OutlineContext.Provider value={enabled}>
      <OutlineToggleContext.Provider value={() => setEnabled((v) => !v)}>
        {children}
      </OutlineToggleContext.Provider>
    </OutlineContext.Provider>
  );
}
