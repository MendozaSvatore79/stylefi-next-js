"use client";

import { CreditCard } from "lucide-react";

import { MONTO_MINIMO_TARJETA, type CobroDelServicio } from "@/lib/cobro-de-cita";

const TEXTOS = {
  titulo: { es: "Forma de pago", en: "Payment method" },
  tarjeta: { es: "Pago con tarjeta", en: "Card payment" },
  tarjetaDetalle: {
    es: "Pagas en Stripe. Apartamos tu horario 30 minutos mientras pagas.",
    en: "You pay on Stripe. We hold your time slot for 30 minutes while you pay.",
  },
  politica: {
    es: "Si cancelas con 24 horas o más, te devolvemos todo. Con menos de 24 horas no hay reembolso.",
    en: "Cancel 24 hours or more ahead for a full refund. With less than 24 hours, there's no refund.",
  },
  sinCosto: { es: "Sin costo", en: "No charge" },
  bajoElMinimo: {
    es: `Este servicio no se puede reservar en línea (el pago mínimo es de $${MONTO_MINIMO_TARJETA}).`,
    en: `This service can't be booked online (minimum payment is $${MONTO_MINIMO_TARJETA}).`,
  },
  sinStripe: {
    es: "Este salón aún no recibe reservas en línea.",
    en: "This salon doesn't take online bookings yet.",
  },
} as const;

/**
 * Cómo se paga la cita: solo con tarjeta en Stripe (decisión de Eric, 2026-12-12). No hay nada que elegir: se explica
 * el pago, o por qué no se puede reservar en línea (salón sin Stripe, servicio bajo el mínimo). Un servicio de $0 dice
 * «Sin costo».
 */
export default function FormaDePagoCita({
  aceptaTarjeta,
  cobro,
  language,
}: {
  aceptaTarjeta: boolean;
  /** Cómo se cobra el servicio elegido; null si aún no hay servicio. */
  cobro: CobroDelServicio | null;
  language: "es" | "en";
}) {
  const aviso = !aceptaTarjeta ? TEXTOS.sinStripe[language] : cobro === "bajo-el-minimo" ? TEXTOS.bajoElMinimo[language] : null;

  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-zinc-600">{TEXTOS.titulo[language]}</p>
      {aviso ? (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm font-medium text-amber-900">
          {aviso}
        </p>
      ) : cobro === "sin-costo" ? (
        <p className="rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm font-medium text-zinc-900">
          {TEXTOS.sinCosto[language]}
        </p>
      ) : (
        <>
          <div className="flex gap-2.5 rounded-lg border border-zinc-900 bg-white px-3.5 py-2.5">
            <CreditCard className="mt-0.5 size-4 shrink-0 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
            <span>
              <span className="block text-sm font-medium text-zinc-900">{TEXTOS.tarjeta[language]}</span>
              <span className="mt-0.5 block text-xs text-zinc-500">{TEXTOS.tarjetaDetalle[language]}</span>
            </span>
          </div>
          <p className="mt-1.5 text-xs text-zinc-500">{TEXTOS.politica[language]}</p>
        </>
      )}
    </div>
  );
}
