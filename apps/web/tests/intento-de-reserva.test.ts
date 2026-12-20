import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { IntentoDeReserva, mensajeDeErrorAlReservar, seTerminaElIntento } from "@/lib/intento-de-reserva";

/**
 * Intento de reserva (decisión de Eric, 2026-12-14): el mismo id se repite hasta que el backend contesta, para que un
 * reintento tras perder la respuesta no aparte otro horario.
 */
const leer = (archivo: string) => readFileSync(path.resolve(import.meta.dirname, "..", archivo), "utf8");

describe("IntentoDeReserva", () => {
  const contador = () => {
    let n = 0;
    return () => `intento-${++n}`;
  };

  it("repite el mismo id mientras el backend no conteste", () => {
    const intento = new IntentoDeReserva(contador());
    expect(intento.actual()).toBe("intento-1");
    expect(intento.actual()).toBe("intento-1");
  });

  it("después de que el backend contesta, el siguiente envío es un intento nuevo", () => {
    const intento = new IntentoDeReserva(contador());
    intento.actual();
    intento.terminar();
    expect(intento.actual()).toBe("intento-2");
    expect(intento.actual()).toBe("intento-2");
  });

  it("por omisión genera un UUID, distinto en cada intento", () => {
    const intento = new IntentoDeReserva();
    const primero = intento.actual();
    expect(primero).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    intento.terminar();
    expect(intento.actual()).not.toBe(primero);
  });
});

describe("seTerminaElIntento", () => {
  it.each([200, 201, 400, 401, 404, 409, 422])("%i resuelve el intento: el siguiente envío es uno nuevo", (status) => {
    expect(seTerminaElIntento(status)).toBe(true);
  });
  it.each([500, 502, 503, 504])("%i no: la cita pudo guardarse antes del error y el reintento repite el id", (status) => {
    expect(seTerminaElIntento(status)).toBe(false);
  });
});

describe("useIntentoDeReserva", () => {
  const lib = leer("lib/intento-de-reserva.ts");
  it("es el mismo objeto en cada render: se crea una sola vez con el inicializador de useState", () => {
    expect(lib).toMatch(
      /export function useIntentoDeReserva\(\): IntentoDeReserva \{\n {2}const \[intento\] = useState\(\(\) => new IntentoDeReserva\(\)\);\n {2}return intento;\n\}/,
    );
    // Ni la librería ni las pantallas crean otro fuera del hook
    expect(lib.match(/new IntentoDeReserva\(/g)).toHaveLength(1);
  });
});

describe("mensajeDeErrorAlReservar", () => {
  // Los mismos textos que RESERVA_EN_PROCESO e INTENTO_TERMINADO del backend (citas-cliente.controller.ts)
  const EN_PROCESO = "Ya tienes una reserva en proceso. Revísala en Mis citas.";
  const TERMINADO = "Ese intento de reserva ya terminó. Vuelve a reservar.";

  it("en español, el mensaje del backend tal cual", () => {
    expect(mensajeDeErrorAlReservar(EN_PROCESO, "es")).toBe(EN_PROCESO);
    expect(mensajeDeErrorAlReservar(TERMINADO, "es")).toBe(TERMINADO);
  });

  it("en inglés, los dos del intento traducidos", () => {
    expect(mensajeDeErrorAlReservar(EN_PROCESO, "en")).toBe(
      "You already have a booking in progress. Check it in My appointments.",
    );
    expect(mensajeDeErrorAlReservar(TERMINADO, "en")).toBe("That booking attempt has ended. Please book again.");
  });

  it("en inglés, otro mensaje del backend tal cual", () => {
    expect(mensajeDeErrorAlReservar("Este horario ya no está disponible.", "en")).toBe(
      "Este horario ya no está disponible.",
    );
  });
});

describe.each([
  ["modal del salón", "components/salon-modal.tsx"],
  ["Mis citas del cliente", "app/(con-sesion)/dashboard/cliente/citas/page.tsx"],
])("%s", (_nombre, ruta) => {
  const fuente = leer(ruta);
  // La llamada que reserva (POST); en Citas hay otras a la misma ruta para reagendar, cancelar y borrar
  const inicio = fuente.search(/await api\("\/api\/client\/appointments", \{\s*method: "POST"/);
  const envio = fuente.slice(inicio, fuente.indexOf("} catch", inicio));

  it("un intento por pantalla, y su id va en la reserva", () => {
    expect(inicio).toBeGreaterThan(0);
    expect(fuente).toContain("\n  const intento = useIntentoDeReserva();\n");
    expect(envio).toMatch(/body: JSON\.stringify\(\{[\s\S]*?\n\s+intentoId: intento\.actual\(\),\n\s+\}\),/);
  });

  it("no crea su propio intento: usa el del hook", () => {
    expect(fuente).not.toContain("new IntentoDeReserva(");
  });

  it("el intento termina solo cuando la respuesta se pudo leer y la resuelve, antes de revisar si fue un error", () => {
    const leida = envio.indexOf("await response.json()");
    const termina = envio.indexOf("if (seTerminaElIntento(response.status)) intento.terminar();");
    const revisa = envio.indexOf("if (!response.ok)");
    expect(leida).toBeGreaterThan(0);
    expect(termina).toBeGreaterThan(leida);
    expect(revisa).toBeGreaterThan(termina);
    // Sin respuesta (error de red o JSON ilegible) se conserva: nada lo termina en el catch ni en el finally
    expect(fuente.match(/intento\.terminar\(\)/g)).toHaveLength(1);
  });

  it("el error que se muestra es el traducido, no el del backend tal cual", () => {
    // El Error que llega al toast se construye con lo que devuelve la traducción
    expect(envio).toMatch(
      /if \(!response\.ok\)\s*throw new Error\(\s*payload\.error\s*\?\s*mensajeDeErrorAlReservar\(payload\.error, language\)\s*:/,
    );
    expect(envio).not.toMatch(/new Error\(payload\.error \?\?/);
  });
});
