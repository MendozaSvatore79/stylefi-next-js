"use client";

import { useEffect } from "react";

import type { FormaDePago } from "@/lib/cobro-de-cita";

/**
 * Regresa la forma de pago a efectivo cuando el navegador restaura la página desde su caché (bfcache), por ejemplo al
 * volver de Stripe con «Atrás». El reinicio que se hace al reservar puede no alcanzar a aplicarse antes de salir a
 * Stripe; `pageshow` con `persisted` llega siempre al restaurar, así que no depende de eso.
 */
export function useEfectivoAlVolver(setFormaDePago: (forma: FormaDePago) => void) {
  useEffect(() => {
    const alMostrar = (evento: PageTransitionEvent) => {
      if (evento.persisted) setFormaDePago("cash");
    };
    window.addEventListener("pageshow", alMostrar);
    return () => window.removeEventListener("pageshow", alMostrar);
  }, [setFormaDePago]);
}
