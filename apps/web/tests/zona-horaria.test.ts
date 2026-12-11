/** Zona horaria de la cuenta (fase 1, decisión de producto del 2026-12-10): detección, guardado y pantallas. */
import { readFileSync } from "node:fs";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

const llamadas: Array<{ ruta: string; init?: RequestInit }> = [];
let respuestaOk = true;
// Lo que el backend responde que quedó guardado (con soloSiVacia puede ser otra, la que la persona ya tenía)
let guardadaEnElBackend: string | null = null;
vi.mock("@/lib/api", () => ({
  api: async (ruta: string, init?: RequestInit) => {
    llamadas.push({ ruta, init });
    const pedida = JSON.parse(String(init?.body ?? "{}")) as { timeZone?: string };
    return {
      ok: respuestaOk,
      json: async () => ({ timeZone: guardadaEnElBackend ?? pedida.timeZone }),
    } as Response;
  },
}));

const { ZONAS_DE_MEXICO, zonaDetectada } = await import("@stylefi/shared");
const { guardarZonaHoraria, zonaDelNavegador } = await import("@/lib/zona-horaria");

const leer = (ruta: string) => readFileSync(path.resolve(import.meta.dirname, "..", ruta), "utf8");

afterEach(() => {
  vi.restoreAllMocks();
  llamadas.length = 0;
  respuestaOk = true;
  guardadaEnElBackend = null;
});

const navegadorEn = (zona: string) =>
  vi
    .spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions")
    .mockReturnValue({ timeZone: zona } as Intl.ResolvedDateTimeFormatOptions);

describe("lista y detección", () => {
  it("las cinco zonas de México (la misma lista que src/reglas/zonas.ts del backend)", () => {
    expect(ZONAS_DE_MEXICO.map((z) => z.id)).toEqual([
      "America/Mexico_City",
      "America/Cancun",
      "America/Mazatlan",
      "America/Hermosillo",
      "America/Tijuana",
    ]);
    expect(zonaDetectada("America/Monterrey")).toBe("America/Mexico_City");
    // Bahía de Banderas (Nayarit) usa la hora del centro: la etiqueta del Pacífico lo aclara
    expect(zonaDetectada("America/Bahia_Banderas")).toBe("America/Mexico_City");
    const pacifico = ZONAS_DE_MEXICO.find((z) => z.id === "America/Mazatlan");
    expect(pacifico?.es).toContain("salvo Bahía de Banderas");
    expect(pacifico?.en).toContain("except Bahía de Banderas");
  });

  it("zonaDelNavegador: la de la lista o su equivalente; null para fronterizas, otros países o si falla", () => {
    navegadorEn("America/Cancun");
    expect(zonaDelNavegador()).toBe("America/Cancun");
    vi.restoreAllMocks();
    navegadorEn("America/Merida");
    expect(zonaDelNavegador()).toBe("America/Mexico_City");
    vi.restoreAllMocks();
    navegadorEn("America/Ciudad_Juarez");
    expect(zonaDelNavegador()).toBeNull();
    vi.restoreAllMocks();
    navegadorEn("Europe/Madrid");
    expect(zonaDelNavegador()).toBeNull();
    vi.restoreAllMocks();
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockImplementation(() => {
      throw new Error("sin Intl");
    });
    expect(zonaDelNavegador()).toBeNull();
  });

  it("guardarZonaHoraria: PUT /api/cuenta/zona-horaria con { timeZone } y devuelve la guardada; null si falla", async () => {
    expect(await guardarZonaHoraria("America/Tijuana")).toBe("America/Tijuana");
    expect(llamadas).toHaveLength(1);
    expect(llamadas[0].ruta).toBe("/api/cuenta/zona-horaria");
    expect(llamadas[0].init?.method).toBe("PUT");
    expect(JSON.parse(String(llamadas[0].init?.body))).toEqual({ timeZone: "America/Tijuana" });
    // Con tiempo límite: una conexión colgada no deja el selector desactivado para siempre
    expect(llamadas[0].init?.signal).toBeInstanceOf(AbortSignal);

    respuestaOk = false;
    expect(await guardarZonaHoraria("America/Cancun")).toBeNull();
  });

  it("con soloSiVacia lo manda al backend y devuelve la que quedó (la de la persona si ya tenía una)", async () => {
    guardadaEnElBackend = "America/Hermosillo";
    expect(await guardarZonaHoraria("America/Cancun", { soloSiVacia: true })).toBe("America/Hermosillo");
    expect(JSON.parse(String(llamadas[0].init?.body))).toEqual({ timeZone: "America/Cancun", soloSiVacia: true });
    // Una respuesta fuera de la lista no se acepta
    guardadaEnElBackend = "Europe/Madrid";
    expect(await guardarZonaHoraria("America/Cancun")).toBeNull();
  });
});

describe("pantallas (guardia sobre el código)", () => {
  const ajuste = leer("components/zona-horaria-ajuste.tsx");
  const cliente = leer("app/(con-sesion)/dashboard/cliente/configuracion/page.tsx");
  const negocio = leer("app/(con-sesion)/dashboard/negocio/configuracion/page.tsx");
  const sesion = leer("lib/sesion-cliente.tsx");

  it("el selector usa la lista compartida, tiene etiqueta ligada y guarda con guardarZonaHoraria", () => {
    expect(ajuste).toContain("ZONAS_DE_MEXICO.map((z) =>");
    expect(ajuste).toContain('htmlFor="ajustes-zona-horaria"');
    expect(ajuste).toContain('id="ajustes-zona-horaria"');
    expect(ajuste).toContain("await guardarZonaHoraria(nueva)");
    // Se compara con la guardada (no con la mostrada): elegir el centro en una cuenta sin zona también se guarda
    expect(ajuste).toContain("nueva === guardada) return;");
    expect(ajuste).not.toContain("nueva === zona");
    // Al guardar, la sesión se actualiza (sobrevive a navegar); si falla, el selector vuelve a la guardada y avisa
    expect(ajuste).toContain("if (resultado) cambiarZonaHoraria?.(resultado);");
    expect(ajuste).toContain("const zona: ZonaDeMexico = enCurso ?? guardada ?? ZONA_POR_OMISION;");
    expect(ajuste).toMatch(/showToast\(\{ type: "error"/);
    // Mientras carga la sesión no se muestra ni se guarda una zona que puede no ser la suya
    expect(ajuste).toContain('const cargando = status !== "authenticated";');
    // Hasta la fase 2 no se promete la hora de la sucursal
    expect(ajuste).toContain("Por ahora las citas se agendan en la hora del centro de México.");
    expect(ajuste).toContain("For now, appointments are booked in central Mexico time.");
    expect(ajuste).not.toContain("se agendan en la hora de la sucursal");
    expect(ajuste).toContain("disabled={cargando || enCurso !== null}");
    expect(ajuste).toContain("if (cargando || !zonaValida(nueva)");
  });

  it("Configuración del cliente y del negocio muestran el selector; ya no hay zona fija UTC-6", () => {
    expect(cliente).toContain("<ZonaHorariaAjuste />");
    expect(negocio).toContain("<ZonaHorariaAjuste />");
    for (const fuente of [cliente, negocio, leer("lib/language-context.tsx")]) {
      expect(fuente).not.toContain("UTC-6");
      expect(fuente).not.toContain("general.timezone.mx");
    }
  });

  it("al cargar la sesión: solo si la cuenta no tiene zona y el navegador da una de la lista, se guarda", () => {
    // null o ausente cuentan como sin zona
    expect(sesion).toContain("!pedida.data.user.timeZone ? pedida.userId : null");
    const efecto = sesion.slice(sesion.indexOf("if (!sinZona) return;"));
    expect(efecto.indexOf("const zona = zonaDelNavegador();")).toBeGreaterThan(-1);
    expect(efecto.indexOf("if (!zona) return;")).toBeLessThan(efecto.indexOf("guardarZonaHoraria(zona"));
    // La detección nunca pisa una zona elegida: va con soloSiVacia y la sesión toma la que respondió el backend
    expect(efecto).toContain("guardarZonaHoraria(zona, { soloSiVacia: true })");
    expect(efecto).toContain("if (guardada && vigente) cambiarZonaHoraria(guardada);");
    expect(sesion).toMatch(/status: "authenticated",\n\s+cambiarZonaHoraria,/);
  });
});
