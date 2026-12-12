import { MONTO_MINIMO_TARJETA } from "@/lib/cobro-de-cita";

/**
 * Aviso de cómo se paga: en el salón por omisión y con tarjeta al reservar solo si el salón la acepta (decisiones del
 * 2026-12-01 y 2026-12-02; texto aprobado por Eric el 2026-12-12). No hay monedero ni tarjetas guardadas. Dice «si el
 * salón acepta tarjeta» para seguir siendo cierto con el cobro con tarjeta encendido o apagado, y da el mínimo que
 * pide `tarjetaDisponible`.
 */
export const AVISO_PAGOS = {
  es: `Pagas en el salón al terminar tu cita. Si el salón acepta tarjeta, también puedes pagar al reservar (servicios de $${MONTO_MINIMO_TARJETA} o más).`,
  en: `You pay at the salon when your appointment ends. If the salon accepts card, you can also pay when you book (services of $${MONTO_MINIMO_TARJETA} or more).`,
};
