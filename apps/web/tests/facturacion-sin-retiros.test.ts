/**
 * Facturación del negocio: sin retiros por CLABE (0ff3809 mostraba retiros «completados» sin transferencia real); solo
 * la tarjeta de cobros con Stripe Connect (que no aparece mientras estén apagados) y «Próximamente» para planes y
 * facturación. El RFC es opcional en Perfil, en ES/EN.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const fuente = readFileSync(path.resolve(import.meta.dirname, "../app/(con-sesion)/dashboard/negocio/configuracion/page.tsx"), "utf8");
const tabla = fuente.match(/const T = \{([\s\S]*?)\n\} as const;/)?.[1] ?? "";
const sinComentarios = fuente.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const codigo = fuente.replace(/const T = \{[\s\S]*?\n\} as const;/, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("Facturación sin retiros", () => {
  it("no llama a los endpoints de retiros ni pide CLABE", () => {
    expect(fuente).not.toMatch(/payouts|withdraw|clabe|SPEI/i);
  });

  it("no promete retiros ni algo «habilitado» por el RFC", () => {
    expect(sinComentarios).not.toMatch(/retir|habilitad/i);
  });

  it("Stripe solo entra por la tarjeta de cobros con tarjeta (Connect), en la sección Facturación", () => {
    const facturacion = codigo.slice(codigo.indexOf('activeSection === "billing" ?'), codigo.indexOf('activeSection === "security" ?'));
    expect(facturacion).toContain("<CobrosConTarjeta regreso={regreso} />");
    expect(facturacion).toContain("{T.proximamente[language]}");
    expect(facturacion).toContain("{T.proximamenteDesc[language]}");
    const fueraDeConnect = codigo.replace(/import \{ regresoDeStripe \} from "@\/lib\/cobros-con-tarjeta";/, "").replace(/regresoDeStripe\(parametros\.stripe\)/, "");
    expect(fueraDeConnect).not.toMatch(/Stripe/);
  });

  it("la pestaña se llama «Facturación» / «Billing»", () => {
    expect(tabla).toContain('facturacion: { es: "Facturación", en: "Billing" }');
    expect(tabla).toContain('proximamente: { es: "Próximamente", en: "Coming soon" }');
  });
});

describe("RFC opcional en Perfil", () => {
  it("campo con etiqueta, ejemplo y ayuda de la tabla ES/EN, ligada al campo", () => {
    for (const clave of ["rfc", "rfcEjemplo", "rfcAyuda", "rfcInvalido"]) expect(tabla, clave).toMatch(new RegExp(`\\b${clave}: \\{`));
    const input = [...codigo.matchAll(/<input\b[\s\S]*?\/>/g)].map((m) => m[0]).find((i) => i.includes("value={form.rfc}")) ?? "";
    expect(input).toContain("placeholder={T.rfcEjemplo[language]}");
    expect(input).toContain('aria-describedby="rfc-ayuda"');
    expect(input).toContain("maxLength={13}");
    expect(codigo).toContain("{T.rfc[language]}");
    expect(codigo).toMatch(/<span id="rfc-ayuda"[^>]*>\s*\{T\.rfcAyuda\[language\]\}/);
  });

  it("se envía en mayúsculas, vacío como null, y se valida antes de enviar", () => {
    expect(codigo).toContain("const rfc = form.rfc.trim().toUpperCase();");
    expect(codigo).toContain("rfc: rfc || null,");
    // La validación es parte del primerError que corta el envío antes de llamar al API
    const envio = codigo.slice(codigo.indexOf("const handleSubmit"), codigo.indexOf('api("/api/business/profile", {\n        method: "PUT"'));
    expect(envio).toMatch(/const errorDeCampos = primerError\([\s\S]*rfc && !RFC_VALIDO\.test\(rfc\) \? T\.rfcInvalido\[language\] : null,\s*\);/);
    expect(envio).toMatch(/if \(errorDeCampos\) \{[\s\S]*?return;\s*\}/);
  });

  it("tras guardar, el formulario muestra el RFC como se guardó", () => {
    const exito = codigo.slice(codigo.indexOf("T.noSeGuardoPerfil[language]);"), codigo.indexOf("T.perfilActualizado[language]"));
    expect(exito).toContain("setForm((current) => ({ ...current, rfc }));");
  });

  it("RFC_VALIDO acepta persona moral (12) y física (13), y rechaza lo demás", () => {
    const patron = fuente.match(/const RFC_VALIDO = \/(.+)\/;/)?.[1];
    expect(patron).toBeDefined();
    const valido = new RegExp(patron!);
    for (const rfc of ["ABC210514XY9", "LULO800101AB5", "&ÑA010101AA1"]) expect(valido.test(rfc), rfc).toBe(true);
    for (const rfc of ["AB210514XY9", "ABCDE210514XY9", "ABC21O514XY9", "ABC210514XY", "ABC210514XY90", "abc210514xy9"]) expect(valido.test(rfc), rfc).toBe(false);
  });
});

describe("Panel del negocio sin aviso de pagos bloqueados por RFC", () => {
  it("no dice que sin RFC se bloquean los pagos con Stripe ni los retiros (con pagos apagados, es falso para todos)", () => {
    const panel = readFileSync(path.resolve(import.meta.dirname, "../app/(con-sesion)/dashboard/negocio/page.tsx"), "utf8");
    expect(panel).not.toMatch(/hasRfc|data-aviso-rfc|Stripe|CLABE|retir|withdraw/i);
  });
});

describe("Ningún texto promete retiros SPEI ni liquidaciones (decisión del 2026-11-25)", () => {
  it.each([
    "app/page.tsx",
    "app/(con-sesion)/registro/completar/completar-registro.tsx",
    "lib/language-context.tsx",
    "app/(con-sesion)/dashboard/negocio/page.tsx",
  ])("%s", (ruta) => {
    const texto = readFileSync(path.resolve(import.meta.dirname, "..", ruta), "utf8");
    expect(texto).not.toMatch(/SPEI|retiros|payouts|liquidaciones|withdraw/i);
  });

  it("el registro ya no dice que sin RFC solo se paga en efectivo", () => {
    const registro = readFileSync(path.resolve(import.meta.dirname, "../app/(con-sesion)/registro/completar/completar-registro.tsx"), "utf8");
    expect(registro).toContain("El RFC es opcional: puedes agregarlo después en Configuración. Los cobros con tarjeta no dependen de él.");
    expect(registro).not.toMatch(/solo podrán pagar en efectivo|can only pay in cash/);
  });
});
