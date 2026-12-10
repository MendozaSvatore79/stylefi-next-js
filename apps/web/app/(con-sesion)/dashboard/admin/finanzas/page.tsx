"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

import { ErrorState, PageHeader, SkeletonBlock } from "@/components/ui/estado-interfaz";
import { useLanguage } from "@/lib/language-context";
import {
  type AdminFinanceOverview,
  formatearMxnCentavos,
  obtenerResumenFinanzasAdmin,
} from "@/lib/stripe-connect";

const T = {
  seccion: { es: "Finanzas", en: "Finance" },
  titulo: { es: "Cobros por cita y dispersiones semanales", en: "Appointment payments & weekly payouts" },
  descripcion: {
    es: "Métricas de Destination Charges en Stripe Connect, comisiones retenidas por la plataforma e historial de dispersiones semanales por negocio.",
    en: "Stripe Connect Destination Charge metrics, platform fees retained, and weekly payout history by business.",
  },
  actualizar: { es: "Actualizar", en: "Refresh" },
  errorCarga: { es: "No pudimos cargar las métricas financieras", en: "Could not load finance metrics" },
  reintentar: { es: "Reintentar", en: "Retry" },
  bruto: { es: "Volumen bruto cobrado", en: "Gross volume charged" },
  comision: { es: "Comisiones retenidas", en: "Platform fees retained" },
  neto: { es: "Neto a negocios", en: "Net to businesses" },
  dispersado: { es: "Dispersado a CLABE", en: "Paid out to bank" },
  citasPagadas: { es: "citas pagadas", en: "paid appointments" },
  payoutsPagados: { es: "dispersiones pagadas", en: "paid payouts" },
  cobrosRecientes: { es: "Cobros recientes por cita", en: "Recent appointment payments" },
  dispersionesRecientes: { es: "Historial de dispersiones semanales", en: "Weekly payout history" },
  sinCobros: { es: "Todavía no hay cobros registrados.", en: "No payments recorded yet." },
  sinDispersiones: { es: "Todavía no hay dispersiones registradas.", en: "No payouts recorded yet." },
} as const;

export default function AdminFinanzasPage() {
  const { language } = useLanguage();
  const [data, setData] = useState<AdminFinanceOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    obtenerResumenFinanzasAdmin(50)
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : T.errorCarga[language]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey, language]);

  return (
    <section className="space-y-6">
      <PageHeader
        title={T.titulo[language]}
        description={T.descripcion[language]}
        actions={
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setReloadKey((k) => k + 1);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
          >
            <RefreshCw className="size-4 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
            {T.actualizar[language]}
          </button>
        }
      />

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
        </div>
      ) : error || !data ? (
        <ErrorState
          title={error ?? T.errorCarga[language]}
          retryLabel={T.reintentar[language]}
          onRetry={() => {
            setLoading(true);
            setReloadKey((k) => k + 1);
          }}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              label={T.bruto[language]}
              value={formatearMxnCentavos(data.summary.grossVolumeCents)}
              sublabel={`${data.summary.totalSucceededPayments} ${T.citasPagadas[language]}`}
            />
            <MetricCard
              label={T.comision[language]}
              value={formatearMxnCentavos(data.summary.platformFeesCents)}
              sublabel="application_fee_amount"
            />
            <MetricCard
              label={T.neto[language]}
              value={formatearMxnCentavos(data.summary.netToBusinessesCents)}
              sublabel="Stripe Connect"
            />
            <MetricCard
              label={T.dispersado[language]}
              value={formatearMxnCentavos(data.summary.totalPaidOutCents)}
              sublabel={`${data.summary.totalPaidOutCount} ${T.payoutsPagados[language]}`}
            />
          </div>

          <div className="rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
            <h2 className="mb-4 text-base font-medium text-zinc-900">
              {T.cobrosRecientes[language]}
            </h2>
            {data.recentPayments.length === 0 ? (
              <p className="text-sm text-zinc-500">{T.sinCobros[language]}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-200 text-xs text-zinc-500">
                    <tr>
                      <th className="py-2 font-medium">Negocio</th>
                      <th className="py-2 font-medium">Servicio</th>
                      <th className="py-2 font-medium">Bruto</th>
                      <th className="py-2 font-medium">Comisión</th>
                      <th className="py-2 font-medium">Neto</th>
                      <th className="py-2 font-medium">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {data.recentPayments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 font-medium text-zinc-900">{p.business.name}</td>
                        <td className="py-2.5 text-zinc-700">{p.booking.serviceName}</td>
                        <td className="py-2.5">{formatearMxnCentavos(p.grossAmountCents)}</td>
                        <td className="py-2.5 text-emerald-700">
                          {formatearMxnCentavos(p.platformFeeCents)}
                        </td>
                        <td className="py-2.5">{formatearMxnCentavos(p.netBusinessCents)}</td>
                        <td className="py-2.5 text-xs font-medium text-zinc-700">{p.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
            <h2 className="mb-4 text-base font-medium text-zinc-900">
              {T.dispersionesRecientes[language]}
            </h2>
            {data.recentPayouts.length === 0 ? (
              <p className="text-sm text-zinc-500">{T.sinDispersiones[language]}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-200 text-xs text-zinc-500">
                    <tr>
                      <th className="py-2 font-medium">Negocio</th>
                      <th className="py-2 font-medium">Cuenta Stripe</th>
                      <th className="py-2 font-medium">Monto</th>
                      <th className="py-2 font-medium">Llegada</th>
                      <th className="py-2 font-medium">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {data.recentPayouts.map((payout) => (
                      <tr key={payout.id}>
                        <td className="py-2.5 font-medium text-zinc-900">{payout.business.name}</td>
                        <td className="py-2.5 font-mono text-xs text-zinc-500">
                          {payout.stripeAccountId}
                        </td>
                        <td className="py-2.5">{formatearMxnCentavos(payout.amountCents)}</td>
                        <td className="py-2.5 text-zinc-700">
                          {new Date(payout.arrivalDate).toLocaleDateString("es-MX")}
                        </td>
                        <td className="py-2.5 text-xs font-medium text-zinc-700">
                          {payout.status}
                          {payout.failureMessage ? ` (${payout.failureMessage})` : ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function MetricCard({
  label,
  value,
  sublabel,
}: {
  label: string;
  value: string;
  sublabel: string;
}) {
  return (
    <div className="rounded-xl border border-zinc-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
      <p className="text-xs font-medium text-zinc-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900">{value}</p>
      <p className="mt-1 text-xs text-zinc-500">{sublabel}</p>
    </div>
  );
}
