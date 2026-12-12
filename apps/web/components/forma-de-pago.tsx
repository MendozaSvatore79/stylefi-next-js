"use client";

import { CreditCard } from "lucide-react";

import { MONTO_MINIMO_TARJETA, type FormaDePago } from "@/lib/cobro-de-cita";

const TEXTOS = {
  titulo: { es: "Forma de pago", en: "Payment method" },
  tarjeta: { es: "Pago en línea con Stripe", en: "Online payment with Stripe" },
  tarjetaDetalle: {
    es: "Pagas de forma segura con tarjeta en Stripe. Apartamos tu horario 30 minutos mientras completas el pago. No se acepta pago en el salón.",
    en: "Pay securely by card with Stripe. We hold your time slot for 30 minutes while you complete checkout. In-salon cash payment is not accepted.",
  },
  politica: {
    es: "Si cancelas con 24 horas o más, te devolvemos todo. Con menos de 24 horas no hay reembolso.",
    en: "Cancel 24 hours or more ahead for a full refund. With less than 24 hours, there's no refund.",
  },
  minimo: {
    es: `El pago en línea con Stripe requiere un mínimo de $${MONTO_MINIMO_TARJETA} MXN.`,
    en: `Online payment with Stripe requires a minimum of $${MONTO_MINIMO_TARJETA} MXN.`,
  },
  sinStripe: {
    es: "Al confirmar te llevaremos al pago seguro en línea con Stripe.",
    en: "When you confirm, you'll be redirected to secure online payment with Stripe.",
  },
} as const;

/**
 * Forma de pago de la cita: únicamente pago en línea con Stripe (sin efectivo en el salón).
 */
export default function FormaDePagoCita({
  aceptaTarjeta,
  disponible,
  hayServicio,
  language,
}: {
  aceptaTarjeta: boolean;
  /** La tarjeta se puede elegir con este servicio (llega al mínimo). */
  disponible: boolean;
  /** Ya hay servicio elegido: sin él no se sabe si llega al mínimo. */
  hayServicio: boolean;
  elegida?: FormaDePago;
  onCambiar?: (forma: FormaDePago) => void;
  language: "es" | "en";
}) {
  const aviso =
    !disponible && hayServicio && aceptaTarjeta
      ? TEXTOS.minimo[language]
      : !aceptaTarjeta
        ? TEXTOS.sinStripe[language]
        : TEXTOS.politica[language];

  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-zinc-600">{TEXTOS.titulo[language]}</p>
      <div className="flex gap-2.5 rounded-lg border border-zinc-900 bg-white px-3.5 py-2.5">
        <CreditCard className="mt-0.5 size-4 shrink-0 text-zinc-700" strokeWidth={1.5} aria-hidden="true" />
        <span>
          <span className="block text-sm font-medium text-zinc-900">{TEXTOS.tarjeta[language]}</span>
          <span className="mt-0.5 block text-xs text-zinc-500">{TEXTOS.tarjetaDetalle[language]}</span>
        </span>
      </div>
      {aviso ? <p className="mt-1.5 text-xs text-zinc-500">{aviso}</p> : null}
    </div>
  );
}
