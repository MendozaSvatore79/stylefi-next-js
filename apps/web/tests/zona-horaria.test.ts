/** Zona horaria de la cuenta (fase 1, decisión de producto del 2026-12-10): detección, guardado y pantallas. */
import { readFileSync } from "node:fs";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

const llamadas: Array<{ ruta: string; init?: RequestInit }> = [];
let respuestaOk = true;
vi.mock("@/lib/api", () => ({
  api: async (ruta: string, init?: RequestInit) => {
    llamadas.push({ ruta, init });
    return { ok: respuestaOk } as Response;
  },
}));

const { ZONAS_DE_MEXICO, zonaDetectada } = await import("@stylefi/shared");
const { guardarZonaHoraria, zonaDelNavegador } = await import("@/lib/zona-horaria");

const leer = (ruta: string) => readFileSync(path.resolve(import.meta.dirname, "..", ruta), "utf8");

afterEach(() => {
  vi.restoreAllMocks();
  llamadas.length = 0;
  respuestaOk = true;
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

  it("guardarZonaHoraria: PUT /api/cuenta/zona-horaria con { timeZone }; false si el backend falla", async () => {
    expect(await guardarZonaHoraria("America/Tijuana")).toBe(true);
    expect(llamadas).toHaveLength(1);
    expect(llamadas[0].ruta).toBe("/api/cuenta/zona-horaria");
    expect(llamadas[0].init?.method).toBe("PUT");
    expect(JSON.parse(String(llamadas[0].init?.body))).toEqual({ timeZone: "America/Tijuana" });

    respuestaOk = false;
    expect(await guardarZonaHoraria("America/Cancun")).toBe(false);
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
    // Si falla, vuelve a la anterior y avisa
    expect(ajuste).toContain("setElegida(anterior)");
    expect(ajuste).toMatch(/showToast\(\{ type: "error"/);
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
    expect(sesion).toContain("pedida.data.user.timeZone === null ? pedida.userId : null");
    const efecto = sesion.slice(sesion.indexOf("if (!sinZona) return;"));
    expect(efecto.indexOf("const zona = zonaDelNavegador();")).toBeGreaterThan(-1);
    expect(efecto.indexOf("if (!zona) return;")).toBeLessThan(efecto.indexOf("guardarZonaHoraria(zona)"));
  });
});
