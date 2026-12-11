import { zonaDetectada, zonaValida, type ZonaDeMexico } from "@stylefi/shared";

import { api } from "@/lib/api";

/** Si el backend no responde en este tiempo, se da por fallido (el selector no se queda desactivado). */
export const TIEMPO_LIMITE_ZONA_MS = 15_000;

/**
 * La zona de la lista que corresponde a la del navegador, o null si no está (fronteriza u otro país) o no se puede
 * leer. No pide permiso de ubicación: solo lee la zona que el sistema ya le da al navegador.
 */
export function zonaDelNavegador(): ZonaDeMexico | null {
  try {
    return zonaDetectada(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return null;
  }
}

/**
 * Guarda la zona de la cuenta (PUT /cuenta/zona-horaria) y devuelve la que quedó guardada, o null si falló. Con
 * `soloSiVacia` (la detección automática) el backend no pisa una zona que la persona ya eligió: entonces devuelve
 * esa, no la detectada.
 */
export async function guardarZonaHoraria(
  zona: ZonaDeMexico,
  opciones: { soloSiVacia?: boolean } = {},
): Promise<ZonaDeMexico | null> {
  try {
    const respuesta = await api("/api/cuenta/zona-horaria", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(opciones.soloSiVacia ? { timeZone: zona, soloSiVacia: true } : { timeZone: zona }),
      signal: AbortSignal.timeout(TIEMPO_LIMITE_ZONA_MS),
    });
    if (!respuesta.ok) return null;
    const datos = (await respuesta.json()) as { timeZone?: unknown };
    return zonaValida(datos.timeZone) ? datos.timeZone : null;
  } catch {
    return null;
  }
}
