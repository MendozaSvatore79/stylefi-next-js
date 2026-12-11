"use client";

import { use } from "react";
import { CalendarClock, CheckCircle2, Info } from "lucide-react";

import StripeConnectPanel from "@/components/stripe-connect-panel";
import { PageHeader } from "@/components/ui/estado-interfaz";
import { regresoDeStripe } from "@/lib/cobros-con-tarjeta";
import { useLanguage } from "@/lib/language-context";

const T = {
  titulo: {
    es: "Pagos y dispersiones semanales",
    en: "Online payments & weekly payouts",
  },
  descripcion: {
    es: "Conecta tu cuenta en Stripe Connect para cobrar citas en línea y recibir tus ingresos automáticamente cada lunes directo a tu CLABE.",
    en: "Connect your Stripe Connect account to accept online appointment payments and receive automatic payouts every Monday.",
  },
  bannerVolvio: {
    es: "Regresaste de Stripe. En cuanto Stripe confirme tu verificación, tus cobros y dispersiones semanales quedarán activos automáticamente.",
    en: "You're back from Stripe. Once Stripe confirms your verification, online payments and weekly payouts will turn on automatically.",
  },
  bannerReintentar: {
    es: "El enlace de verificación de Stripe caducó. Haz clic en el botón de abajo para generar uno nuevo.",
    en: "Your Stripe verification link expired. Click the button below to generate a new one.",
  },
  comoFuncionaTitulo: {
    es: "¿Cómo recibes tus ingresos?",
    en: "How do you receive your earnings?",
  },
  comoFuncionaDesc: {
    es: "Ya no necesitas solicitar retiros manuales ni guardar tu CLABE en Stylehub. Cada cita pagada en línea se divide automáticamente en Stripe y el monto neto se deposita a tu cuenta bancaria cada lunes.",
    en: "You no longer need to request manual withdrawals. Each online appointment payment is split automatically in Stripe and your net earnings are deposited to your bank account every Monday.",
  },
} as const;

export default function NegocioPagosPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const parametros = use(searchParams);
  const regreso = regresoDeStripe(parametros.stripe);
  const { language } = useLanguage();

  return (
    <section className="space-y-6">
      <PageHeader title={T.titulo[language]} description={T.descripcion[language]} />

      {regreso ? (
        <div
          role="status"
          className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
            regreso === "volvio"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <p>{regreso === "volvio" ? T.bannerVolvio[language] : T.bannerReintentar[language]}</p>
        </div>
      ) : null}

      <StripeConnectPanel alwaysVisible />

      <div className="flex items-start gap-3 rounded-xl border border-zinc-200/85 bg-zinc-50/70 p-5">
        <CalendarClock className="mt-0.5 size-5 shrink-0 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
        <div className="space-y-1">
          <h3 className="flex items-center gap-1.5 text-sm font-medium text-zinc-900">
            <Info className="size-4 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
            {T.comoFuncionaTitulo[language]}
          </h3>
          <p className="text-sm leading-6 text-zinc-600">{T.comoFuncionaDesc[language]}</p>
        </div>
      </div>
    </section>
  );
}
