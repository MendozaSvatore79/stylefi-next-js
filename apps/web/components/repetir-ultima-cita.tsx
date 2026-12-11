"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";

import { obtenerUltimaCitaRepetible, type RepeatableBooking } from "@/lib/experiencia";

export default function RepetirUltimaCita() {
  const [cita, setCita] = useState<RepeatableBooking | null>(null);

  useEffect(() => {
    let active = true;
    void obtenerUltimaCitaRepetible().then((res) => {
      if (active) setCita(res);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!cita) return null;

  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700">
          <RotateCcw className="size-4" strokeWidth={1.5} aria-hidden="true" />
        </div>
        <div>
          <p className="text-xs font-medium text-zinc-500">Repetir en 1 toque</p>
          <p className="text-sm font-medium text-zinc-900">
            {cita.serviceName} · {cita.businessName}
          </p>
          <p className="text-xs text-zinc-500">
            {cita.stylistName ? `Con ${cita.stylistName} · ` : ""}${cita.price.toFixed(2)} MXN ·{" "}
            {cita.durationMinutes} min
          </p>
        </div>
      </div>

      <Link
        href={`/dashboard/cliente/salones?repeatBusiness=${cita.businessUserId}&repeatService=${cita.serviceId}`}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
      >
        Volver a agendar
        <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
      </Link>
    </section>
  );
}
