"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

import { useLanguage } from "@/lib/language-context";

type ToastType = "success" | "error" | "info";

type Toast = {
  id: string;
  title: string;
  message?: string;
  type: ToastType;
};

type ToastContextValue = {
  showToast: (toast: Omit<Toast, "id">) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const { language } = useLanguage();

  const removeToast = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback(
    ({ title, message, type }: Omit<Toast, "id">) => {
      const id = crypto.randomUUID();
      setToasts((current) => [...current, { id, title, message, type }]);

      window.setTimeout(() => {
        removeToast(id);
      }, 3800);
    },
    [removeToast],
  );

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 sm:right-6 sm:top-6">
        {toasts.map((toast) => {
          const Icon = toast.type === "success" ? CheckCircle2 : toast.type === "error" ? AlertCircle : Info;
          const iconColor =
            toast.type === "success"
              ? "text-emerald-700"
              : toast.type === "error"
                ? "text-red-700"
                : "text-zinc-600";
          const borderAccent =
            toast.type === "success"
              ? "border-l-emerald-600"
              : toast.type === "error"
                ? "border-l-red-600"
                : "border-l-zinc-900";

          return (
            <article
              key={toast.id}
              role="status"
              className={`enter-soft pointer-events-auto rounded-xl border border-zinc-200 border-l-2 bg-white px-4 py-3 text-zinc-900 shadow-[0_8px_24px_rgba(24,24,27,0.08)] ${borderAccent}`}
            >
              <div className="flex items-start gap-3">
                <Icon className={`mt-0.5 size-4 shrink-0 ${iconColor}`} strokeWidth={1.5} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-zinc-900">{toast.title}</p>
                  {toast.message ? <p className="mt-0.5 text-xs leading-5 text-zinc-600">{toast.message}</p> : null}
                </div>
                <button
                  type="button"
                  aria-label={language === "en" ? "Close notification" : "Cerrar notificación"}
                  className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-zinc-400 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-700"
                  onClick={() => removeToast(toast.id)}
                >
                  <X className="size-4" strokeWidth={1.5} />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast debe usarse dentro de ToastProvider");
  }

  return context;
}
