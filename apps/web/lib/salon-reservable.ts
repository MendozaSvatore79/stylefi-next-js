/** Por qué un salón del catálogo no se puede reservar, o null si sí se puede. */
export type MotivoNoReservable = "sin-horarios" | "sin-stripe";

type SalonDelCatalogo = { reservable?: boolean; acepta_tarjeta?: boolean } | null | undefined;

/**
 * Las citas se pagan solo con tarjeta en Stripe (decisión de Eric, 2026-12-12), así que un salón sin su cuenta de
 * Stripe activa (`acepta_tarjeta` de GET /businesses) se muestra con «Este salón aún no recibe reservas en línea» y
 * sin el botón de reservar. Un salón sin estilistas con horario (`reservable: false`) se muestra con «Sin horarios
 * publicados» (decisión de Eric, 2026-11-25). Si el backend no manda `reservable` (versión anterior), se asume que sí
 * tiene horarios; si no manda `acepta_tarjeta`, que no tiene Stripe.
 */
export function motivoNoReservable(salon: SalonDelCatalogo): MotivoNoReservable | null {
  if (salon?.reservable === false) return "sin-horarios";
  if (salon?.acepta_tarjeta !== true) return "sin-stripe";
  return null;
}

/** Si un salón del catálogo se puede reservar en línea. */
export function esReservable(salon: SalonDelCatalogo): boolean {
  return motivoNoReservable(salon) === null;
}
