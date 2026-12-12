"use client";

import { useEffect } from "react";

import type { FormaDePago } from "@/lib/cobro-de-cita";

/**
 * Deja la reserva lista para empezar de nuevo cuando el navegador restaura la página desde su caché (bfcache), por
 * ejemplo al volver de Stripe con «Atrás»: la forma de pago en efectivo y el envío terminado (si no, el botón de
 * reservar seguiría desactivado). Lo que se hace al reservar puede no alcanzar a aplicarse antes de salir a Stripe;
 * `pageshow` con `persisted` llega siempre al restaurar, así que no depende de eso.
 */
export function useEfectivoAlVolver(
  setFormaDePago: (forma: FormaDePago) => void,
  setEnviando: (enviando: boolean) => void,
) {
  useEffect(() => {
    const alMostrar = (evento: PageTransitionEvent) => {
      if (!evento.persisted) return;
      setFormaDePago("cash");
      setEnviando(false);
    };
    window.addEventListener("pageshow", alMostrar);
    return () => window.removeEventListener("pageshow", alMostrar);
  }, [setFormaDePago, setEnviando]);
}
