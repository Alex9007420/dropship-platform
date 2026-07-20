"use client";

import { createContext, useContext, useState, useCallback, useEffect, useRef } from "react";

type ToastType = "error" | "success" | "info" | "loading";

interface Toast {
  id: string;
  type: ToastType;
  message: string;
  detail?: string;
  dismissAt?: number; // timestamp when to auto-dismiss
}

interface ToastContextValue {
  toast: (type: ToastType, message: string, detail?: string, durationMs?: number) => string;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}

// Global fetch interceptor toast — catches unhandled API errors
function useGlobalFetchInterceptor(toastFn: ToastContextValue["toast"]) {
  const originalFetch = useRef<typeof fetch | null>(null);

  useEffect(() => {
    if (originalFetch.current) return; // already patched
    originalFetch.current = window.fetch;
    const orig = originalFetch.current;

    window.fetch = async (...args: Parameters<typeof fetch>) => {
      try {
        const res = await orig(...args);
        if (!res.ok && res.status >= 500) {
          const url = typeof args[0] === "string" ? args[0] : (args[0] as Request).url;
          const path = url.replace(/^https?:\/\/[^/]+/, "").replace(/\/dropshipping/, "");
          toastFn("error", `Server error ${res.status}`, path);
        }
        return res;
      } catch (err) {
        const url = typeof args[0] === "string" ? args[0] : (args[0] as Request).url;
        const path = url.replace(/^https?:\/\/[^/]+/, "").replace(/\/dropshipping/, "");
        toastFn("error", "Network error", path);
        throw err;
      }
    };

    return () => {
      window.fetch = orig;
    };
  }, [toastFn]);
}

const ICONS: Record<ToastType, string> = {
  error: "\u2715",
  success: "\u2713",
  info: "\u2139",
  loading: "\u25CB",
};

const COLORS: Record<ToastType, { bg: string; border: string; text: string; icon: string }> = {
  error: { bg: "bg-red-950/90", border: "border-red-800", text: "text-red-300", icon: "text-red-400" },
  success: { bg: "bg-green-950/90", border: "border-green-800", text: "text-green-300", icon: "text-green-400" },
  info: { bg: "bg-blue-950/90", border: "border-blue-800", text: "text-blue-300", icon: "text-blue-400" },
  loading: { bg: "bg-neutral-900/90", border: "border-neutral-700", text: "text-neutral-300", icon: "text-neutral-400" },
};

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const c = COLORS[toast.type];
  return (
    <div
      className={`${c.bg} ${c.border} border rounded-lg px-4 py-3 shadow-lg backdrop-blur-sm flex items-start gap-3 min-w-[280px] max-w-[400px] animate-in slide-in-from-right`}
      style={{ animation: "slideIn 0.2s ease-out" }}
    >
      <span className={`${c.icon} text-sm mt-0.5 ${toast.type === "loading" ? "animate-spin" : ""}`}>
        {ICONS[toast.type]}
      </span>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium ${c.text}`}>{toast.message}</p>
        {toast.detail && (
          <p className="text-xs text-neutral-500 mt-0.5 truncate">{toast.detail}</p>
        )}
      </div>
      {toast.type !== "loading" && (
        <button onClick={onDismiss} className="text-neutral-600 hover:text-neutral-400 text-xs mt-0.5">
          {"\u2715"}
        </button>
      )}
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counterRef = useRef(0);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (type: ToastType, message: string, detail?: string, durationMs?: number) => {
      const id = `toast-${++counterRef.current}`;
      const duration = durationMs ?? (type === "loading" ? 0 : type === "error" ? 6000 : 3000);
      const dismissAt = duration > 0 ? Date.now() + duration : undefined;
      setToasts((prev) => [...prev.slice(-4), { id, type, message, detail, dismissAt }]);

      if (dismissAt) {
        setTimeout(() => dismiss(id), duration);
      }

      return id;
    },
    [dismiss]
  );

  useGlobalFetchInterceptor(toast);

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      {/* Toast container — fixed bottom-right */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
          {toasts.map((t) => (
            <ToastItem key={t.id} toast={t} onDismiss={() => dismiss(t.id)} />
          ))}
        </div>
      )}
      <style>{`
        @keyframes slideIn {
          from { opacity: 0; transform: translateX(20px); }
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </ToastContext.Provider>
  );
}
