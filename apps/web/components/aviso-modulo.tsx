"use client";

import { Ban, Wrench } from "lucide-react";

import { useLanguage } from "@/lib/language-context";

/**
 * Aviso de un módulo desactivado o en mantenimiento. Va EN LUGAR del contenido: antes se ponía encima, pero el
 * formulario seguía debajo y se podía llegar a él con el teclado o haciendo scroll.
 */
export default function AvisoModulo({ titulo, razon }: { titulo?: string | null; razon: "disabled" | "maintenance" | null }) {
  const { t } = useLanguage();
  const Icon = razon === "maintenance" ? Wrench : Ban;

  return (
    <div role="status" className="flex min-h-[56vh] items-center justify-center px-4">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
        <div className="mx-auto flex size-10 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-600">
          <Icon className="size-4" strokeWidth={1.5} aria-hidden="true" />
        </div>
        <p className="mt-4 text-xs font-medium text-zinc-500">{t("module.status")}</p>
        <h2 className="mt-1 text-2xl font-medium tracking-[-0.02em] text-zinc-900">{titulo || t("module.fallback")}</h2>
        <p className="mt-3 text-sm leading-6 text-zinc-600">{razon === "maintenance" ? t("module.maintenance") : t("module.disabled")}</p>
      </div>
    </div>
  );
}
