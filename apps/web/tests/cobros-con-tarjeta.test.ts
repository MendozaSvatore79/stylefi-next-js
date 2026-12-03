import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { enlaceDeStripe, leerCobros, regresoDeStripe } from "@/lib/cobros-con-tarjeta";

/**
 * Cobros con tarjeta del salón (Stripe Connect Express, decisión de producto del 2026-12-01). Apagados hasta que el
 * backend los encienda; el RFC ya no los condiciona porque Stripe lo pide en su alta.
 */
const leer = (archivo: string) => readFileSync(path.resolve(import.meta.dirname, "..", archivo), "utf8");

describe("leerCobros", () => {
  it("solo con disponible === true y un estado conocido los muestra", () => {
    expect(leerCobros({ disponible: true, estado: "activa" })).toEqual({ disponible: true, estado: "activa" });
    expect(leerCobros({ disponible: true, estado: "pendiente" })).toEqual({ disponible: true, estado: "pendiente" });
    expect(leerCobros({ disponible: true, estado: "sin-cuenta" })).toEqual({ disponible: true, estado: "sin-cuenta" });
  });

  it("cualquier otra forma: no disponibles", () => {
    for (const datos of [null, undefined, "x", {}, { disponible: "true", estado: "activa" }, { disponible: 1, estado: "activa" }, { disponible: true, estado: "otra" }, { disponible: false, estado: "activa" }]) {
      expect(leerCobros(datos).disponible, JSON.stringify(datos)).toBe(false);
    }
  });
});

describe("enlaceDeStripe", () => {
  it("acepta enlaces https de Stripe", () => {
    expect(enlaceDeStripe({ url: "https://connect.stripe.com/setup/e/acct_1/abc" })).toBe("https://connect.stripe.com/setup/e/acct_1/abc");
    expect(enlaceDeStripe({ url: "https://stripe.com/x" })).toBe("https://stripe.com/x");
  });

  it("rechaza otros sitios, http, dominios parecidos y formas raras", () => {
    for (const url of [
      "http://connect.stripe.com/x",
      "https://evil.com/connect.stripe.com",
      "https://stripe.com.evil.com/x",
      "https://evilstripe.com/x",
      "javascript:alert(1)",
      "/dashboard",
      "",
      42,
    ]) {
      expect(enlaceDeStripe({ url }), String(url)).toBeNull();
    }
    expect(enlaceDeStripe(null)).toBeNull();
    expect(enlaceDeStripe({})).toBeNull();
  });
});

describe("regresoDeStripe", () => {
  it("solo reconoce volvio y reintentar", () => {
    expect(regresoDeStripe("volvio")).toBe("volvio");
    expect(regresoDeStripe("reintentar")).toBe("reintentar");
    for (const v of [undefined, "", "otro", ["volvio"]]) expect(regresoDeStripe(v)).toBeNull();
  });
});

describe("tarjeta de cobros con tarjeta", () => {
  const fuente = leer("components/cobros-con-tarjeta.tsx");

  it("usa los endpoints del negocio y solo sale a enlaces validados", () => {
    expect(fuente).toContain('api("/api/business/cobros-en-linea", { cache: "no-store" })');
    expect(fuente).toContain("api(`/api/business/cobros-en-linea/${accion}`, { method: \"POST\" })");
    expect(fuente).toContain("const url = r.ok ? enlaceDeStripe(datos) : null;");
    expect(fuente.match(/window\.location\.assign\(/g)).toEqual(["window.location.assign("]);
    expect(fuente).toContain("window.location.assign(url);");
  });

  it("no se dibuja mientras carga, si está apagada o si el backend no tiene la ruta", () => {
    expect(fuente).toContain("if (cobros === undefined) return null;");
    expect(fuente).toContain("if (!cobros.disponible) return null;");
    expect(fuente).toContain('if (r.status === 404) return { disponible: false, estado: "sin-cuenta" };');
    expect(fuente).toContain("return r.ok ? leerCobros(await r.json()) : null;");
  });

  it("error de carga con reintento, error de enlace con toast y botón deshabilitado mientras abre", () => {
    expect(fuente).toContain("<ErrorState");
    expect(fuente).toMatch(/onRetry=\{\(\) => \{\s*setCobros\(undefined\);\s*setIntento\(\(n\) => n \+ 1\);/);
    // respuestas viejas descartadas
    expect(fuente).toMatch(/if \(vigente\) setCobros\(c\);[\s\S]*?vigente = false;[\s\S]*?\}, \[intento\]\);/);
    expect(fuente.match(/showToast\(/g)?.length).toBe(2);
    expect(fuente).toContain("disabled={abriendo}");
  });

  it("cuenta activa: panel de depósitos; si no, alta", () => {
    expect(fuente).toContain('void abrir(estado === "activa" ? "panel" : "alta")');
  });

  it("todos los textos en ES y EN", () => {
    const tabla = fuente.match(/const T = \{([\s\S]*?)\n\} as const;/)?.[1] ?? "";
    const entradas = [...tabla.matchAll(/^ {2}(\w+): \{/gm)].map((m) => m[1]);
    expect(entradas.length).toBeGreaterThan(10);
    for (const clave of entradas) {
      const cuerpo = tabla.slice(tabla.indexOf(`  ${clave}: {`)).split(/\n {2}\w+: \{/)[0];
      expect(cuerpo, clave).toMatch(/\bes: "/);
      expect(cuerpo, clave).toMatch(/\ben: "/);
    }
  });
});

describe("Configuración del negocio", () => {
  const fuente = leer("app/(con-sesion)/dashboard/negocio/configuracion/page.tsx");

  it("muestra la tarjeta en Facturación y abre esa pestaña al volver de Stripe o desde el inicio", () => {
    expect(fuente).toContain("<CobrosConTarjeta regreso={regreso} />");
    expect(fuente).toContain("const regreso = regresoDeStripe(parametros.stripe);");
    expect(fuente).toContain('regreso || parametros.seccion === "cobros" ? "billing" : "profile"');
  });

  it("el RFC ya no se presenta como requisito para cobrar en línea", () => {
    expect(fuente).not.toMatch(/Retiros bloqueados por falta de RFC|pueden pagar en línea|solo podrán pagar en efectivo|unlock online payments/);
  });
});

describe("Inicio del negocio", () => {
  const fuente = leer("app/(con-sesion)/dashboard/negocio/page.tsx");

  it("sin aviso de RFC y con enlace a cobros", () => {
    expect(fuente).not.toMatch(/data-aviso-rfc|hasRfc|sin RFC|missing RFC/);
    expect(fuente).toContain('href="/dashboard/negocio/configuracion?seccion=cobros"');
  });
});
