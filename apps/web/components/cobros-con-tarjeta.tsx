"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, CheckCircle2, Clock, CreditCard } from "lucide-react";

import { useToast } from "@/components/toast";
import StripeConnectPanel from "@/components/stripe-connect-panel";
import { ErrorState } from "@/components/ui/estado-interfaz";
import { api } from "@/lib/api";
import { type Cobros, enlaceDeStripe, leerCobros, type RegresoDeStripe } from "@/lib/cobros-con-tarjeta";
import { useLanguage } from "@/lib/language-context";

const T = {
  titulo: { es: "Cobros con tarjeta", en: "Card payments" },
  sinCuenta: {
    es: "Conecta tu cuenta de Stripe para que tus clientes puedan pagar sus citas con tarjeta. Stripe te pide tus datos, tu RFC y tu cuenta bancaria, y deposita los pagos en tu banco.",
    en: "Connect your Stripe account so clients can pay for their appointments by card. Stripe asks for your details, tax ID (RFC) and bank account, and deposits payments to your bank.",
  },
  pendiente: {
    es: "Tu alta en Stripe está pendiente. Si ya enviaste tus datos, Stripe los está revisando; puede tardar unos minutos.",
    en: "Your Stripe setup is pending. If you already sent your details, Stripe is reviewing them; it can take a few minutes.",
  },
  volvio: {
    es: "Recibimos tu regreso de Stripe. En cuanto Stripe confirme tus datos, los cobros quedarán activos.",
    en: "You're back from Stripe. Card payments turn on as soon as Stripe confirms your details.",
  },
  reintentar: {
    es: "El enlace de Stripe caducó. Vuelve a abrirlo para continuar.",
    en: "The Stripe link expired. Open it again to continue.",
  },
  activa: {
    es: "Tu cuenta de Stripe está activa. Tus depósitos y datos bancarios se ven en tu panel de Stripe.",
    en: "Your Stripe account is active. Your deposits and bank details are in your Stripe dashboard.",
  },
  activar: { es: "Activar con Stripe", en: "Set up with Stripe" },
  continuar: { es: "Continuar el alta en Stripe", en: "Continue Stripe setup" },
  depositos: { es: "Ver mis depósitos", en: "View my deposits" },
  abriendo: { es: "Abriendo Stripe…", en: "Opening Stripe…" },
  estadoActiva: { es: "Activa", en: "Active" },
  estadoPendiente: { es: "Pendiente", en: "Pending" },
  errorCarga: { es: "No pudimos cargar tus cobros con tarjeta", en: "We couldn't load your card payments" },
  errorEnlace: { es: "No pudimos abrir Stripe", en: "We couldn't open Stripe" },
  intentaDeNuevo: { es: "Intenta de nuevo en un momento.", en: "Please try again in a moment." },
  reintentarCarga: { es: "Reintentar", en: "Retry" },
} as const;

/** Estado de los cobros del salón; null si no se pudo leer. */
async function pedirCobros(): Promise<Cobros | null> {
  try {
    const r = await api("/api/business/cobros-en-linea", { cache: "no-store" });
    // 404: el backend todavía no tiene la ruta (se despliega aparte). Para el salón es lo mismo que apagado.
    if (r.status === 404) return { disponible: false, estado: "sin-cuenta" };
    return r.ok ? leerCobros(await r.json()) : null;
  } catch {
    return null;
  }
}

/**
 * Tarjeta de cobros con tarjeta en Configuración del negocio. No se muestra mientras el backend diga que no están
 * disponibles (decisión de producto: apagados hasta que se enciendan). Se activa por el webhook, no al regresar.
 */
export default function CobrosConTarjeta({ regreso }: { regreso: RegresoDeStripe }) {
  const { language } = useLanguage();
  const { showToast } = useToast();
  // undefined = cargando; null = error al cargar
  const [cobros, setCobros] = useState<Cobros | null | undefined>(undefined);
  const [abriendo, setAbriendo] = useState(false);

  const [intento, setIntento] = useState(0);

  useEffect(() => {
    // Una respuesta que llegue después de desmontar o de reintentar se ignora
    let vigente = true;
    void pedirCobros().then((c) => {
      if (vigente) setCobros(c);
    });
    return () => {
      vigente = false;
    };
  }, [intento]);

  const abrir = async (accion: "alta" | "panel") => {
    setAbriendo(true);
    try {
      const r = await api(`/api/business/cobros-en-linea/${accion}`, { method: "POST" });
      const datos: unknown = await r.json().catch(() => null);
      const url = r.ok ? enlaceDeStripe(datos) : null;
      if (url) {
        window.location.assign(url);
        return; // el botón sigue deshabilitado mientras el navegador sale a Stripe
      }
      const mensaje = (datos as { error?: unknown } | null)?.error;
      showToast({
        type: "error",
        title: T.errorEnlace[language],
        message: typeof mensaje === "string" ? mensaje : T.intentaDeNuevo[language],
      });
    } catch {
      showToast({ type: "error", title: T.errorEnlace[language], message: T.intentaDeNuevo[language] });
    }
    setAbriendo(false);
  };

  // Mientras carga no se dibuja nada: la tarjeta solo existe si el backend la enciende, y un esqueleto anunciaría
  // algo que tal vez no aparezca.
  if (cobros === undefined) return null;
  if (cobros === null) {
    return <ErrorState title={T.errorCarga[language]} onRetry={() => {
          setCobros(undefined);
          setIntento((n) => n + 1);
        }} retryLabel={T.reintentarCarga[language]} />;
  }
  if (!cobros.disponible) return null;

  const { estado } = cobros;
  const aviso =
    estado === "activa"
      ? T.activa[language]
      : estado === "pendiente"
        ? regreso === "volvio"
          ? T.volvio[language]
          : regreso === "reintentar"
            ? T.reintentar[language]
            : T.pendiente[language]
        : regreso === "reintentar"
          ? T.reintentar[language]
          : T.sinCuenta[language];
  const boton = estado === "activa" ? T.depositos : estado === "pendiente" ? T.continuar : T.activar;

  return (
    <>
    <section
      aria-labelledby="cobros-con-tarjeta"
      className="rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]"
    >
      <div className="flex flex-wrap items-center gap-2">
        <CreditCard className="size-4 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
        <h3 id="cobros-con-tarjeta" className="text-base font-medium text-zinc-900">
          {T.titulo[language]}
        </h3>
        {estado === "activa" ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
            {T.estadoActiva[language]}
          </span>
        ) : estado === "pendiente" ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900">
            <Clock className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
            {T.estadoPendiente[language]}
          </span>
        ) : null}
      </div>
      <p role="status" className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600">
        {aviso}
      </p>
      <button
        type="button"
        onClick={() => void abrir(estado === "activa" ? "panel" : "alta")}
        disabled={abriendo}
        className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {abriendo ? T.abriendo[language] : boton[language]}
        <ArrowUpRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
      </button>
    </section>
    <StripeConnectPanel />
    </>
  );
}
