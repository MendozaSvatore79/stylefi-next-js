"use client";

import { AlertCircle, CreditCard } from "lucide-react";

import { MONTO_MINIMO_TARJETA, type FormaDePago } from "@/lib/cobro-de-cita";

const TEXTOS = {
  titulo: { es: "Forma de pago", en: "Payment method" },
  tarjeta: { es: "Pago en línea con Stripe", en: "Online payment with Stripe" },
  tarjetaDetalle: {
    es: "Se cobra el importe total de la cita más comisiones. No se acepta pago en el local.",
    en: "Charged online for the appointment total plus service fees. No in-person cash payment.",
  },
  noDisponibleTitulo: {
    es: "Pagos en línea aún no activos en este salón",
    en: "Online payments not active at this salon yet",
  },
  noDisponibleDetalle: {
    es: "Este negocio todavía no termina su vinculación en Stripe Connect. No es posible reservar con pago en el local.",
    en: "This business hasn't completed Stripe Connect setup yet. In-person payment is not available.",
  },
  politica: {
    es: "Si cancelas con 24 horas o más, te devolvemos todo. Con menos de 24 horas no hay reembolso.",
    en: "Cancel 24 hours or more ahead for a full refund. With less than 24 hours, there's no refund.",
  },
  minimo: {
    es: `El pago en línea requiere servicios de $${MONTO_MINIMO_TARJETA} MXN o más.`,
    en: `Online payment requires services of $${MONTO_MINIMO_TARJETA} MXN or more.`,
  },
} as const;

/**
 * Única forma de pago: pago en línea con Stripe (importe de la cita + comisiones).
 * No se ofrece pago en el local / efectivo.
 */
export default function FormaDePagoCita({
  aceptaTarjeta,
  disponible,
  hayServicio,
  language,
}: {
  aceptaTarjeta: boolean;
  disponible: boolean;
  hayServicio: boolean;
  elegida: FormaDePago;
  onCambiar: (forma: FormaDePago) => void;
  language: "es" | "en";
}) {
  if (!aceptaTarjeta) {
    return (
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-zinc-600">{TEXTOS.titulo[language]}</p>
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-amber-900"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <div>
            <p className="text-sm font-medium">{TEXTOS.noDisponibleTitulo[language]}</p>
            <p className="mt-0.5 text-xs">{TEXTOS.noDisponibleDetalle[language]}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-zinc-600">{TEXTOS.titulo[language]}</p>
      <div className="flex items-start gap-2.5 rounded-lg border border-zinc-900 bg-white px-3.5 py-2.5">
        <CreditCard className="mt-0.5 size-4 shrink-0 text-zinc-700" strokeWidth={1.5} aria-hidden="true" />
        <div>
          <p className="text-sm font-medium text-zinc-900">{TEXTOS.tarjeta[language]}</p>
          <p className="mt-0.5 text-xs text-zinc-500">{TEXTOS.tarjetaDetalle[language]}</p>
        </div>
      </div>
      <p className="text-xs text-zinc-500">
        {!disponible && hayServicio ? TEXTOS.minimo[language] : TEXTOS.politica[language]}
      </p>
    </div>
  );
}
