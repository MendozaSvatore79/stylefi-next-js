/**
 * Cobros con tarjeta del salón (Stripe Connect Express). El backend decide si están disponibles
 * (STRIPE_CONNECT_ACTIVO) y en qué estado va la cuenta del salón; el front solo lo muestra.
 */

export type EstadoCobros = "sin-cuenta" | "pendiente" | "activa";
export type Cobros = { disponible: boolean; estado: EstadoCobros };

const ESTADOS: readonly EstadoCobros[] = ["sin-cuenta", "pendiente", "activa"];

/** Lee la respuesta de GET /business/cobros-en-linea. Ante cualquier forma inesperada, cobros no disponibles. */
export function leerCobros(datos: unknown): Cobros {
  const d = (datos ?? {}) as { disponible?: unknown; estado?: unknown };
  const estado = ESTADOS.find((e) => e === d.estado);
  if (d.disponible !== true || !estado) return { disponible: false, estado: estado ?? "sin-cuenta" };
  return { disponible: true, estado };
}

/**
 * Solo se manda al salón a una página https de Stripe. El enlace viene del backend, pero si algo lo alterara, el
 * navegador no debe salir a otro sitio con la sesión del salón en curso.
 */
export function enlaceDeStripe(datos: unknown): string | null {
  const url = (datos as { url?: unknown } | null)?.url;
  if (typeof url !== "string") return null;
  try {
    const u = new URL(url);
    const deStripe = u.hostname === "stripe.com" || u.hostname.endsWith(".stripe.com");
    return u.protocol === "https:" && deStripe ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Cómo regresó el salón de Stripe (?stripe=… en la URL de Configuración). */
export type RegresoDeStripe = "volvio" | "reintentar" | null;

export function regresoDeStripe(valor: string | string[] | undefined): RegresoDeStripe {
  return valor === "volvio" || valor === "reintentar" ? valor : null;
}
