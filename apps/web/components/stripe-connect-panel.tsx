"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, CheckCircle2, Clock, CreditCard, Landmark } from "lucide-react";

import { useToast } from "@/components/toast";
import { useLanguage } from "@/lib/language-context";
import { useSesion } from "@/lib/sesion-cliente";
import {
  type BusinessStripeStatus,
  crearEnlaceDashboardStripe,
  formatearMxnCentavos,
  iniciarOnboardingStripeConnect,
  obtenerEstadoStripeConnect,
} from "@/lib/stripe-connect";

const T = {
  titulo: { es: "Pagos directos y dispersiones semanales", en: "Direct payments & weekly payouts" },
  subtitulo: {
    es: "Vincula tu cuenta en Stripe Connect para cobrar citas en línea y recibir dispersiones automáticas cada lunes directo a tu CLABE.",
    en: "Link your Stripe Connect account to accept online appointment payments with automatic weekly payouts every Monday.",
  },
  activo: { es: "Pagos y dispersiones activos", en: "Payments & payouts active" },
  pendiente: { es: "Verificación pendiente", en: "Verification pending" },
  sinVincular: { es: "Sin vincular", en: "Not connected" },
  activar: { es: "Activar pagos en línea", en: "Enable online payments" },
  continuar: { es: "Continuar verificación en Stripe", en: "Continue Stripe verification" },
  verPanel: { es: "Ver depósitos y CLABE en Stripe", en: "View payouts & bank details" },
  abriendo: { es: "Conectando con Stripe...", en: "Connecting to Stripe..." },
  rfcLabel: { es: "RFC del negocio (opcional)", en: "Business Tax ID / RFC (optional)" },
  notaFiscal: {
    es: "Nota fiscal (SAT): los recibos de Stripe Invoices no sustituyen el timbrado CFDI 4.0 ante el SAT.",
    en: "Tax note (SAT): Stripe Invoices do not replace Mexican CFDI 4.0 electronic invoicing.",
  },
  historial: { es: "Historial de dispersiones semanales (lunes)", en: "Weekly payout history (Mondays)" },
  sinPayouts: {
    es: "Aún no se han registrado dispersiones bancarias.",
    en: "No bank payouts have been recorded yet.",
  },
  fecha: { es: "Llegada estimada", en: "Estimated arrival" },
  monto: { es: "Monto", en: "Amount" },
  estado: { es: "Estado", en: "Status" },
  referencia: { es: "Referencia", en: "Reference" },
  errorTitulo: { es: "Error en Stripe Connect", en: "Stripe Connect error" },
} as const;

export default function StripeConnectPanel({ alwaysVisible = false }: { alwaysVisible?: boolean }) {
  const { language } = useLanguage();
  const { showToast } = useToast();
  const { data: session } = useSesion();
  const businessId = session?.user?.id ?? null;

  const [status, setStatus] = useState<BusinessStripeStatus | null>(null);
  const [rfc, setRfc] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!businessId) return;
    let active = true;
    obtenerEstadoStripeConnect(businessId)
      .then((data) => {
        if (!active) return;
        setStatus(data);
        setRfc(data.rfc ?? "");
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setStatus(null);
        setLoadError(
          err instanceof Error
            ? err.message
            : "No se pudo consultar el estado de Stripe Connect.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [businessId]);

  if (!businessId) return null;
  if (loading) {
    if (!alwaysVisible) return null;
    return (
      <section className="rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
        <p className="text-sm text-zinc-500">{T.abriendo[language]}</p>
      </section>
    );
  }
  if (!status && !alwaysVisible) return null;

  const isActive = Boolean(status?.stripeOnboardingCompleted && status?.stripePayoutsEnabled);

  async function handleStartOnboarding() {
    if (!businessId) return;
    setSubmitting(true);
    try {
      const res = await iniciarOnboardingStripeConnect(businessId, {
        rfc: rfc.trim() || undefined,
      });
      window.location.assign(res.onboardingUrl);
    } catch (error: unknown) {
      showToast({
        type: "error",
        title: T.errorTitulo[language],
        message: error instanceof Error ? error.message : T.errorTitulo[language],
      });
      setSubmitting(false);
    }
  }

  async function handleOpenDashboard() {
    if (!businessId) return;
    setSubmitting(true);
    try {
      const { url } = await crearEnlaceDashboardStripe(businessId);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (error: unknown) {
      showToast({
        type: "error",
        title: T.errorTitulo[language],
        message: error instanceof Error ? error.message : T.errorTitulo[language],
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-5 rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CreditCard className="size-4 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
            <h3 className="text-base font-medium text-zinc-900">{T.titulo[language]}</h3>
          </div>
          <p className="max-w-2xl text-sm text-zinc-600">{T.subtitulo[language]}</p>
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
            isActive
              ? "bg-emerald-50 text-emerald-800"
              : status?.stripeAccountId
                ? "bg-amber-50 text-amber-900"
                : "bg-zinc-100 text-zinc-700"
          }`}
        >
          {isActive ? (
            <CheckCircle2 className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <Clock className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
          )}
          {isActive
            ? T.activo[language]
            : status?.stripeAccountId
              ? T.pendiente[language]
              : T.sinVincular[language]}
        </span>
      </div>

      {loadError ? (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
        >
          {loadError}
        </div>
      ) : null}

      <div className="max-w-sm space-y-1.5">
        <label htmlFor="connect-rfc" className="block text-xs font-medium text-zinc-700">
          {T.rfcLabel[language]}
        </label>
        <input
          id="connect-rfc"
          type="text"
          maxLength={13}
          value={rfc}
          onChange={(e) => setRfc(e.target.value.toUpperCase())}
          placeholder="XAXX010101000"
          className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono text-sm uppercase text-zinc-900 outline-none focus:border-zinc-900"
        />
        <p className="text-xs text-zinc-500">{T.notaFiscal[language]}</p>
      </div>

      <div className="flex flex-wrap gap-3">
        {!isActive ? (
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleStartOnboarding()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-60"
          >
            {submitting
              ? T.abriendo[language]
              : status?.stripeAccountId
                ? T.continuar[language]
                : T.activar[language]}
            <ArrowUpRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleOpenDashboard()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-50 disabled:opacity-60"
          >
            <Landmark className="size-4 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
            {submitting ? T.abriendo[language] : T.verPanel[language]}
          </button>
        )}
      </div>

      <div className="space-y-3 border-t border-zinc-200/80 pt-4">
        <h4 className="text-sm font-medium text-zinc-900">{T.historial[language]}</h4>
        {!status?.recentPayouts.length ? (
          <p className="text-sm text-zinc-500">{T.sinPayouts[language]}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-xs text-zinc-500">
                <tr>
                  <th className="py-2 font-medium">{T.fecha[language]}</th>
                  <th className="py-2 font-medium">{T.monto[language]}</th>
                  <th className="py-2 font-medium">{T.estado[language]}</th>
                  <th className="py-2 font-medium">{T.referencia[language]}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {status.recentPayouts.map((payout) => (
                  <tr key={payout.id}>
                    <td className="py-2.5 text-zinc-700">
                      {new Date(payout.arrivalDate).toLocaleDateString("es-MX")}
                    </td>
                    <td className="py-2.5 font-medium text-zinc-900">
                      {formatearMxnCentavos(payout.amountCents)}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          payout.status === "paid"
                            ? "bg-emerald-50 text-emerald-800"
                            : payout.status === "failed"
                              ? "bg-red-50 text-red-700"
                              : "bg-zinc-100 text-zinc-700"
                        }`}
                      >
                        {payout.status}
                      </span>
                      {payout.failureMessage ? (
                        <p className="mt-1 text-xs text-red-600">{payout.failureMessage}</p>
                      ) : null}
                    </td>
                    <td className="py-2.5 font-mono text-xs text-zinc-500">
                      {payout.stripePayoutId}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
