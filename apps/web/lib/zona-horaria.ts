import { zonaDetectada, type ZonaDeMexico } from "@stylefi/shared";

import { api } from "@/lib/api";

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

/** Guarda la zona de la cuenta en el backend (PUT /cuenta/zona-horaria). true si se guardó. */
export async function guardarZonaHoraria(zona: ZonaDeMexico): Promise<boolean> {
  try {
    const respuesta = await api("/api/cuenta/zona-horaria", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timeZone: zona }),
    });
    return respuesta.ok;
  } catch {
    return false;
  }
}
