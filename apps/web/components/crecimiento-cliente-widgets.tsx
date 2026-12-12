"use client";

import { useEffect, useState } from "react";
import { Award, Clock, HeartHandshake, X } from "lucide-react";

import {
  enviarPropinaCita,
  obtenerLealtadCliente,
  obtenerListaEsperaCliente,
  salirListaEsperaCliente,
  type LoyaltyCard,
  type WaitlistEntry,
} from "@/lib/crecimiento";

export function LealtadYEsperaClienteWidgets() {
  const [cards, setCards] = useState<LoyaltyCard[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);

  useEffect(() => {
    let active = true;
    void Promise.all([obtenerLealtadCliente(), obtenerListaEsperaCliente()]).then(
      ([l, w]) => {
        if (!active) return;
        setCards(l);
        setWaitlist(w);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  if (cards.length === 0 && waitlist.length === 0) return null;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {cards.length > 0 ? (
        <section className="rounded-xl border border-zinc-200/85 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="size-4 text-zinc-600" strokeWidth={1.5} />
              <h3 className="text-sm font-medium text-zinc-900">
                Tarjetas de lealtad
              </h3>
            </div>
            <span className="font-mono text-xs text-zinc-500 tabular-nums">
              {cards.length} activa{cards.length === 1 ? "" : "s"}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {cards.slice(0, 3).map((card) => {
              const pct = Math.min(
                100,
                Math.round((card.currentStamps / card.visitsRequired) * 100),
              );
              return (
                <div
                  key={card.businessUserId}
                  className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-zinc-900">
                      {card.businessName}
                    </span>
                    <span className="font-mono text-xs text-zinc-600 tabular-nums">
                      {card.currentStamps}/{card.visitsRequired} visitas
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-200">
                    <div
                      className="h-full rounded-full bg-zinc-900"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-zinc-600">
                    {card.rewardsEarned > 0
                      ? `Recompensa desbloqueada: ${card.rewardTitle}`
                      : card.rewardTitle}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {waitlist.length > 0 ? (
        <section className="rounded-xl border border-zinc-200/85 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="size-4 text-zinc-600" strokeWidth={1.5} />
              <h3 className="text-sm font-medium text-zinc-900">
                Lista de espera
              </h3>
            </div>
            <span className="font-mono text-xs text-zinc-500 tabular-nums">
              {waitlist.length}
            </span>
          </div>

          <div className="mt-4 space-y-2.5">
            {waitlist.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-900">
                    {item.service_name ?? "Servicio"} · {item.business_name ?? "Salón"}
                  </p>
                  <p className="font-mono text-xs text-zinc-500 tabular-nums">
                    {item.preferred_date} ·{" "}
                    {item.status === "notified" ? "Hueco liberado" : "En espera"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void salirListaEsperaCliente(item.id).then(() =>
                      setWaitlist((prev) => prev.filter((x) => x.id !== item.id)),
                    );
                  }}
                  className="inline-flex size-7 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-500 hover:text-zinc-900"
                  aria-label="Salir de lista de espera"
                >
                  <X className="size-3.5" strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export function PropinaCitaButton({
  appointmentId,
  baseAmount,
}: {
  appointmentId: string;
  baseAmount: number;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const presets = [10, 15, 20].map((pct) => ({
    pct,
    amount: Math.max(10, Math.round((baseAmount * pct) / 100)),
  }));

  async function sendTip(amount: number) {
    setLoading(true);
    setError(null);
    try {
      const { checkoutUrl } = await enviarPropinaCita(appointmentId, amount);
      window.location.assign(checkoutUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo procesar la propina.");
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
      >
        <HeartHandshake className="size-3.5" strokeWidth={1.5} />
        Dejar propina
      </button>
    );
  }

  return (
    <div className="mt-2 space-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-zinc-700">
          Propina digital con Stripe
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs text-zinc-500 hover:text-zinc-900"
        >
          Cerrar
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {presets.map((p) => (
          <button
            key={p.pct}
            type="button"
            disabled={loading}
            onClick={() => void sendTip(p.amount)}
            className="h-8 rounded-md border border-zinc-300 bg-white px-3 font-mono text-xs font-medium text-zinc-900 tabular-nums hover:border-zinc-900 disabled:opacity-50"
          >
            {p.pct}% (${p.amount})
          </button>
        ))}
      </div>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
