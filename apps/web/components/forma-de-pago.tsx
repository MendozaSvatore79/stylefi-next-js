"use client";

import { Banknote, CreditCard } from "lucide-react";

import { formaDePagoAEnviar, MONTO_MINIMO_TARJETA, type FormaDePago } from "@/lib/cobro-de-cita";

const TEXTOS = {
  titulo: { es: "Forma de pago", en: "Payment method" },
  efectivo: { es: "En el salón", en: "At the salon" },
  efectivoDetalle: { es: "Pagas al terminar tu cita.", en: "You pay when your appointment ends." },
  tarjeta: { es: "Con tarjeta ahora", en: "By card now" },
  tarjetaDetalle: {
    es: "Pagas en Stripe. Apartamos tu horario 30 minutos mientras pagas.",
    en: "You pay on Stripe. We hold your time slot for 30 minutes while you pay.",
  },
  politica: {
    es: "Si cancelas con 24 horas o más, te devolvemos todo. Con menos de 24 horas no hay reembolso.",
    en: "Cancel 24 hours or more ahead for a full refund. With less than 24 hours, there's no refund.",
  },
  minimo: {
    es: `El pago con tarjeta es para servicios de $${MONTO_MINIMO_TARJETA} o más.`,
    en: `Card payment is available for services of $${MONTO_MINIMO_TARJETA} or more.`,
  },
} as const;

/**
 * Elegir cómo pagar la cita. El efectivo siempre está y va marcado por omisión; la tarjeta solo aparece si el salón la
 * acepta (decisión del 2026-12-02). Sin tarjeta, se muestra solo el pago en el salón, como antes.
 */
export default function FormaDePagoCita({
  aceptaTarjeta,
  disponible,
  hayServicio,
  elegida,
  onCambiar,
  bloqueada,
  language,
}: {
  aceptaTarjeta: boolean;
  /** La tarjeta se puede elegir con este servicio (llega al mínimo). */
  disponible: boolean;
  /** Ya hay servicio elegido: sin él no se sabe si llega al mínimo. */
  hayServicio: boolean;
  elegida: FormaDePago;
  onCambiar: (forma: FormaDePago) => void;
  /** Mientras se envía la reserva: la forma que sale ya quedó fijada, así que no se deja cambiar lo que se ve. */
  bloqueada: boolean;
  language: "es" | "en";
}) {
  if (!aceptaTarjeta) {
    return (
      <div>
        <p className="mb-1.5 text-xs font-medium text-zinc-600">{TEXTOS.titulo[language]}</p>
        <p className="rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm font-medium text-zinc-900">
          {TEXTOS.efectivo[language]}
        </p>
        <p className="mt-1.5 text-xs text-zinc-500">{TEXTOS.efectivoDetalle[language]}</p>
      </div>
    );
  }

  const opciones: { valor: FormaDePago; titulo: string; detalle: string; Icono: typeof Banknote; activa: boolean }[] = [
    { valor: "cash", titulo: TEXTOS.efectivo[language], detalle: TEXTOS.efectivoDetalle[language], Icono: Banknote, activa: true },
    { valor: "card", titulo: TEXTOS.tarjeta[language], detalle: TEXTOS.tarjetaDetalle[language], Icono: CreditCard, activa: disponible },
  ];

  const enviada = formaDePagoAEnviar(elegida, disponible);
  // La política de reembolsos solo aplica a lo que se cobra: con efectivo no hay pago que devolver
  const aviso = !disponible && hayServicio ? TEXTOS.minimo[language] : enviada === "card" ? TEXTOS.politica[language] : null;

  return (
    <fieldset disabled={bloqueada}>
      <legend className="mb-1.5 text-xs font-medium text-zinc-600">{TEXTOS.titulo[language]}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {opciones.map(({ valor, titulo, detalle, Icono, activa }) => {
          // Si la tarjeta deja de estar disponible (otro servicio), queda marcado el efectivo, que es lo que se manda
          const marcada = enviada === valor;
          return (
            <label
              key={valor}
              className={`flex cursor-pointer gap-2.5 rounded-lg border px-3.5 py-2.5 transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-zinc-900/20 ${
                marcada ? "border-zinc-900 bg-white" : "border-zinc-200 bg-zinc-50 hover:bg-white"
              } ${activa ? "" : "cursor-not-allowed opacity-50"}`}
            >
              <input
                type="radio"
                name="forma-de-pago"
                value={valor}
                checked={marcada}
                disabled={!activa}
                onChange={() => onCambiar(valor)}
                className="sr-only"
              />
              <Icono className="mt-0.5 size-4 shrink-0 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
              <span>
                <span className="block text-sm font-medium text-zinc-900">{titulo}</span>
                <span className="mt-0.5 block text-xs text-zinc-500">{detalle}</span>
              </span>
            </label>
          );
        })}
      </div>
      {aviso ? <p className="mt-1.5 text-xs text-zinc-500">{aviso}</p> : null}
    </fieldset>
  );
}
