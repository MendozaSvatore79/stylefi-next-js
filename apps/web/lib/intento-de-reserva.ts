/**
 * Intento de reserva (decisión de Eric, 2026-12-14; lo pidió Sourcery en el #104): cada intento lleva un id que el
 * backend usa para no apartar dos veces. Si la respuesta no llegó o no se pudo leer, el siguiente envío repite el mismo
 * id y el backend responde la cita que ya creó (o 409 si cambió el horario). En cuanto el backend contesta, el
 * siguiente envío es un intento nuevo.
 */
import { useState } from "react";

type Idioma = "es" | "en";

/** El id del intento en curso: se crea al primer envío y se conserva hasta que el backend conteste. */
export class IntentoDeReserva {
  private id: string | null = null;

  constructor(private readonly generar: () => string = () => crypto.randomUUID()) {}

  /** El id a mandar en este envío. */
  actual(): string {
    this.id ??= this.generar();
    return this.id;
  }

  /** El backend contestó (bien o con error): el siguiente envío es un intento nuevo. */
  terminar(): void {
    this.id = null;
  }
}

/** Un intento por pantalla, que dura lo que la pantalla esté abierta. */
export function useIntentoDeReserva(): IntentoDeReserva {
  const [intento] = useState(() => new IntentoDeReserva());
  return intento;
}

/** Los dos 409 del backend para un intento repetido, con su versión en inglés (el backend responde en español). */
const MENSAJES_DEL_INTENTO: Record<string, string> = {
  "Ya tienes una reserva en proceso. Revísala en Mis citas.":
    "You already have a booking in progress. Check it in My appointments.",
  "Ese intento de reserva ya terminó. Vuelve a reservar.": "That booking attempt has ended. Please book again.",
};

/** El mensaje de error de reservar en el idioma de la persona: los del intento se traducen; los demás, tal cual. */
export function mensajeDeErrorAlReservar(error: string, idioma: Idioma): string {
  return idioma === "en" ? (MENSAJES_DEL_INTENTO[error] ?? error) : error;
}
