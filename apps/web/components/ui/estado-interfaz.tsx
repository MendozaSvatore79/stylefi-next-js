"use client";

import type { ReactNode } from "react";
import { AlertCircle, type LucideIcon } from "lucide-react";

import { useLanguage } from "@/lib/language-context";
import { cn } from "@/lib/utils";

/** Bloque de carga neutro sin brillo ni parpadeo excesivo. */
export function SkeletonBlock({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("rounded-lg bg-zinc-200/70", className)} />;
}

/** Cabecera consistente de página de panel: título en sentence case, subtítulo y acciones opcionales. */
export function PageHeader({
  title,
  description,
  actions,
  meta,
  as = "h1",
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  meta?: ReactNode;
  as?: "h1" | "h2";
}) {
  const Heading = as;
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {meta ? <div className="mb-1 text-xs font-medium text-zinc-500">{meta}</div> : null}
        <Heading className="text-2xl font-medium tracking-[-0.02em] text-zinc-900 sm:text-[28px] sm:leading-[1.15]">
          {title}
        </Heading>
        {description ? <p className="mt-1 text-sm text-zinc-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

const STAT_TONE: Record<"default" | "success" | "warning" | "danger", string> = {
  default: "text-zinc-900",
  success: "text-emerald-800",
  warning: "text-amber-700",
  danger: "text-red-700",
};

/**
 * Tarjeta numérica minimalista siguiendo Unslop: solo etiqueta, cifra tabular y referencia comparativa opcional.
 */
export function StatCard({
  label,
  value,
  detail,
  accent = false,
  tone = "default",
  icon: Icon,
  loading = false,
}: {
  label: string;
  value: string | number;
  detail?: string;
  accent?: boolean;
  tone?: "default" | "success" | "warning" | "danger";
  icon?: LucideIcon;
  loading?: boolean;
}) {
  return (
    <article className="rounded-xl border border-zinc-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-zinc-500">{label}</p>
        {Icon ? <Icon className="size-4 shrink-0 text-zinc-400" strokeWidth={1.5} aria-hidden="true" /> : null}
      </div>
      {loading ? (
        <SkeletonBlock className="mt-3 h-8 w-24" />
      ) : (
        <p
          className={cn(
            "mt-2 font-mono text-[28px] font-medium leading-none tracking-[-0.02em] tabular-nums",
            accent ? "text-[#b45309]" : STAT_TONE[tone],
          )}
        >
          {value}
        </p>
      )}
      {detail ? <p className="mt-2 text-xs text-zinc-500">{detail}</p> : null}
    </article>
  );
}

/** Estado vacío limpio y directo con acción opcional. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 bg-zinc-50/50 px-6 py-10 text-center", className)}>
      {Icon ? (
        <div className="mb-3 flex size-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500">
          <Icon className="size-4" strokeWidth={1.5} aria-hidden="true" />
        </div>
      ) : null}
      <p className="text-sm font-medium text-zinc-900">{title}</p>
      {description ? <p className="mt-1 max-w-md text-xs leading-5 text-zinc-500">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/** Banner de error con botón de reintento. */
export function ErrorState({
  title,
  message,
  onRetry,
  retryLabel,
}: {
  title: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  const { language } = useLanguage();
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-700" strokeWidth={1.5} aria-hidden="true" />
        <div>
          <p className="text-sm font-medium text-red-900">{title}</p>
          {message ? <p className="mt-0.5 text-xs text-red-800">{message}</p> : null}
        </div>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="h-8 shrink-0 rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-red-800 transition-colors duration-150 hover:bg-red-50"
        >
          {retryLabel ?? (language === "en" ? "Retry" : "Reintentar")}
        </button>
      ) : null}
    </div>
  );
}

/** Selector compacto ES / EN reutilizable en barras de navegación. */
export function SelectorIdioma({ className }: { className?: string }) {
  const { language, setLanguage } = useLanguage();

  return (
    <div
      role="group"
      aria-label={language === "en" ? "Language" : "Idioma"}
      className={cn("inline-flex h-8 items-center rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 text-xs", className)}
    >
      {(["es", "en"] as const).map((code) => {
        const active = language === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLanguage(code)}
            aria-pressed={active}
            className={cn(
              "h-7 rounded-md px-2 font-mono text-xs font-medium transition-colors duration-150",
              active ? "bg-white text-zinc-900 shadow-[0_1px_2px_rgba(24,24,27,0.06)]" : "text-zinc-500 hover:text-zinc-900",
            )}
          >
            {code.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
