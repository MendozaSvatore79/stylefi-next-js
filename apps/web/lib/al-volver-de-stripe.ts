"use client";

import { useEffect } from "react";

/**
 * Da por terminado el envío de la reserva cuando el navegador restaura la página desde su caché (bfcache), por ejemplo
 * al volver de Stripe con «Atrás»: si no, el botón de reservar seguiría desactivado. Lo que se hace al terminar de
 * reservar puede no alcanzar a aplicarse antes de salir a Stripe; `pageshow` con `persisted` llega siempre al
 * restaurar, así que no depende de eso.
 */
export function useTerminarEnvioAlVolver(setEnviando: (enviando: boolean) => void) {
  useEffect(() => {
    const alMostrar = (evento: PageTransitionEvent) => {
      if (!evento.persisted) return;
      setEnviando(false);
    };
    window.addEventListener("pageshow", alMostrar);
    return () => window.removeEventListener("pageshow", alMostrar);
  }, [setEnviando]);
}
