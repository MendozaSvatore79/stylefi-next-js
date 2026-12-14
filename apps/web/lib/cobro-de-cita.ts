/**
 * Cobro de citas al reservar: solo con tarjeta en Stripe Checkout (decisión de Eric, 2026-12-12; ya no hay pago en el
 * salón). Solo se reserva en salones con su cuenta de Stripe activa. El backend decide y vuelve a revisar todo; aquí
 * solo se explica al cliente lo que va a pasar.
 */
import { fechaHoraCita } from "@stylefi/shared";

export type EstadoDelPago = "por-pagar" | "vencida" | "pagada" | "reembolso-pendiente" | "reembolsada";
type Idioma = "es" | "en";

/** Mínimo de Stripe en pesos; el backend aplica el mismo. */
export const MONTO_MINIMO_TARJETA = 10;
/** Horas antes de la cita hasta las que el cliente que cancela recibe su dinero de vuelta. */
export const REEMBOLSO_CLIENTE_HORAS = 24;

/** Lo que se manda como `paymentProvider` al reservar: siempre la tarjeta (un servicio de $0 el backend lo deja sin cobro). */
export const PAGO_AL_RESERVAR = "card";

/**
 * Cómo se cobra un servicio al reservar: con tarjeta; sin costo si vale $0 (el backend lo confirma sin cobro); o
 * «bajo el mínimo» si vale menos que el mínimo de Stripe y no se puede reservar en línea. null si no hay servicio o su
 * precio no es válido.
 */
export type CobroDelServicio = "tarjeta" | "sin-costo" | "bajo-el-minimo";

/** Cómo se cobra un servicio de este precio al reservar (ver `CobroDelServicio`); null si el precio falta o no es válido. */
export function cobroDelServicio(precio: number | string | null | undefined): CobroDelServicio | null {
  if (precio === null || precio === undefined || precio === "") return null;
  const monto = Number(precio);
  if (!Number.isFinite(monto) || monto < 0) return null;
  if (monto === 0) return "sin-costo";
  return monto < MONTO_MINIMO_TARJETA ? "bajo-el-minimo" : "tarjeta";
}

/** Si se puede mandar la reserva: el salón tiene Stripe y el servicio se cobra con tarjeta o no tiene costo. */
export function sePuedeReservar(aceptaTarjeta: boolean | undefined, cobro: CobroDelServicio | null): boolean {
  return aceptaTarjeta === true && (cobro === "tarjeta" || cobro === "sin-costo");
}

/**
 * La URL a la que se manda al cliente para pagar, solo si es de Stripe Checkout (https://checkout.stripe.com).
 * Cualquier otra cosa se descarta: nunca se navega a una URL que no se reconoce.
 */
export function urlDePagoSegura(url: unknown): string | null {
  if (typeof url !== "string") return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname === "checkout.stripe.com" ? u.toString() : null;
  } catch {
    return null;
  }
}

type CitaConPago = {
  status: string;
  scheduled_at: string;
  total_amount: string | number;
  payment_status?: string | null;
  payment_expires_at?: string | null;
  refund_deadline?: string | null;
  refunded_amount?: string | number | null;
  /** El negocio le cambió el estilista por una ausencia: si cancela, reembolso completo. */
  stylist_changed_at?: string | null;
};

const pesos = (monto: string | number | null | undefined) => `$${Number(monto ?? 0).toFixed(2)} MXN`;

/** Etiqueta del pago con tarjeta de una cita; null si no tiene pago con tarjeta (sin costo, o de cuando se pagaba en el salón). */
export function etiquetaDelPago(cita: CitaConPago, idioma: Idioma): string | null {
  const en = idioma === "en";
  switch (cita.payment_status) {
    case "por-pagar":
      return cita.payment_expires_at
        ? en
          ? `Payment pending · held until ${fechaHoraCita(cita.payment_expires_at, idioma)}`
          : `Pago pendiente · apartada hasta ${fechaHoraCita(cita.payment_expires_at, idioma)}`
        : en
          ? "Payment pending"
          : "Pago pendiente";
    case "vencida":
      return en ? "Payment not completed" : "Pago no completado";
    case "pagada":
      // Cancelada y todavía «pagada»: se canceló fuera del plazo y no hubo reembolso
      if (cita.status === "cancelled") return en ? "Paid by card · no refund" : "Pagada con tarjeta · sin reembolso";
      return en ? "Paid by card" : "Pagada con tarjeta";
    case "reembolso-pendiente":
      return en ? "Refund in progress" : "Reembolso en proceso";
    case "reembolsada":
      return en ? `Refunded ${pesos(cita.refunded_amount)}` : `Reembolsada ${pesos(cita.refunded_amount)}`;
    default:
      return null;
  }
}

/**
 * Qué pasa con el dinero si el cliente cancela ahora (la misma regla que el backend):
 * - "apartado": aún no paga; se libera el horario y no hay cobro;
 * - "total": pagó y faltan 24 horas o más, dentro del plazo fijado al pagar, o el negocio le cambió el estilista
 *   (decisión del 2026-12-02);
 * - "sin-reembolso": pagó y ya pasó el plazo;
 * - null: se paga en el salón.
 */
export function reembolsoAlCancelar(
  cita: CitaConPago,
  ahora: Date = new Date(),
): "apartado" | "total" | "sin-reembolso" | null {
  if (cita.payment_status === "por-pagar") return "apartado";
  if (cita.payment_status !== "pagada") return null;
  if (cita.stylist_changed_at) return "total";
  const enPlazo =
    !!cita.refund_deadline &&
    ahora.getTime() <= new Date(cita.refund_deadline).getTime() &&
    new Date(cita.scheduled_at).getTime() >= ahora.getTime() + REEMBOLSO_CLIENTE_HORAS * 3600_000;
  return enPlazo ? "total" : "sin-reembolso";
}

/** Texto del diálogo de cancelar según lo que pasa con el dinero. */
export function avisoAntesDeCancelar(cita: CitaConPago, idioma: Idioma, ahora: Date = new Date()): string {
  const en = idioma === "en";
  switch (reembolsoAlCancelar(cita, ahora)) {
    case "apartado":
      return en
        ? "You haven't paid yet. The time slot will be released and nothing will be charged."
        : "Aún no pagas. El horario se libera y no se te cobra nada.";
    case "total":
      return en
        ? `You'll get a full refund of ${pesos(cita.total_amount)} to your card.`
        : `Te devolvemos ${pesos(cita.total_amount)} completos a tu tarjeta.`;
    case "sin-reembolso":
      return en
        ? "Less than 24 hours remain, so this payment is not refunded."
        : "Faltan menos de 24 horas, así que este pago no se reembolsa.";
    default:
      return en ? "Your reservation will be cancelled." : "Tu reserva pasará a estado cancelado.";
  }
}

/** Mensaje después de cancelar, con lo que respondió el backend. */
export function avisoTrasCancelar(
  respuesta: { refund?: number | string; refundStatus?: string },
  idioma: Idioma,
): string {
  const en = idioma === "en";
  const monto = pesos(respuesta.refund);
  switch (respuesta.refundStatus) {
    case "reembolsada":
      return en
        ? `We refunded ${monto} to your card. It may take 5 to 10 business days to show.`
        : `Te devolvimos ${monto} a tu tarjeta. Puede tardar de 5 a 10 días hábiles en verse.`;
    case "reembolso-pendiente":
      return en
        ? `Your refund of ${monto} is being processed and will reach your card in the next few days.`
        : `Tu reembolso de ${monto} está en proceso y llegará a tu tarjeta en los próximos días.`;
    case "sin-reembolso":
      return en
        ? "The appointment was cancelled without a refund (less than 24 hours remained)."
        : "La cita se canceló sin reembolso (faltaban menos de 24 horas).";
    default:
      return en ? "The appointment was marked as cancelled." : "La cita se marcó como cancelada.";
  }
}

/** Al volver de Stripe: "listo" si pagó, "cancelado" si salió sin pagar; null si no viene de Stripe. */
export function regresoDeStripe(pago: string | null): "listo" | "cancelado" | null {
  return pago === "listo" || pago === "cancelado" ? pago : null;
}

/**
 * Qué hacer con la respuesta de reservar. Decide lo que respondió el backend, no el precio que mostraba la pantalla (pudo
 * cambiar mientras el cliente reservaba): con enlace de Stripe válido se va a pagar; si la cita quedó «por pagar» sin
 * enlace válido, el apartado quedó en Mis citas para «Completar pago»; si la cita quedó sin pago pendiente (sin costo),
 * ya está reservada. Una respuesta sin cita se trata como apartado sin enlace: se manda a Mis citas a revisar.
 */
export function despuesDeReservar(respuesta: {
  appointment?: { payment_status?: unknown } | null;
  checkoutUrl?: unknown;
}): { tipo: "ir-a-pagar"; url: string } | { tipo: "pago-sin-enlace" } | { tipo: "reservada" } {
  const url = urlDePagoSegura(respuesta.checkoutUrl);
  if (url) return { tipo: "ir-a-pagar", url };
  const cita = respuesta.appointment;
  if (!cita || typeof cita !== "object" || cita.payment_status === "por-pagar") return { tipo: "pago-sin-enlace" };
  return { tipo: "reservada" };
}

/**
 * Nota de una cita activa que el negocio movió a otro estilista: puede cancelar hasta la hora de la cita y, si pagó con
 * tarjeta, con reembolso completo. null si no hubo cambio.
 */
export function avisoDeCambioDeEstilista(cita: CitaConPago, idioma: Idioma): string | null {
  if (!cita.stylist_changed_at || (cita.status !== "pending" && cita.status !== "confirmed")) return null;
  const en = idioma === "en";
  const conReembolso = cita.payment_status === "pagada";
  return en
    ? `The salon changed your stylist. If it doesn't suit you, you can cancel up to the appointment time${conReembolso ? " with a full refund" : ""}.`
    : `El salón cambió tu estilista. Si no te conviene, puedes cancelar hasta la hora de la cita${conReembolso ? " con reembolso completo" : ""}.`;
}
