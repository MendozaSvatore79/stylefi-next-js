import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const leer = (archivo: string) => readFileSync(path.resolve(import.meta.dirname, "..", archivo), "utf8");
const panelCliente = leer("app/(con-sesion)/dashboard/cliente/page.tsx");
const idioma = leer("lib/language-context.tsx");
const valor = (clave: string, bloque: "es" | "en") => {
  const inicio = idioma.indexOf(`  ${bloque}: {`);
  const fin = idioma.indexOf("\n  },", inicio);
  return idioma.slice(inicio, fin).match(new RegExp(`"${clave.replace(/\./g, "\\.")}": "([^"]*)"`))?.[1] ?? "";
};

describe("nada que prometa pagar con tarjeta ni con saldo: las citas se pagan en el salón", () => {
  it("el resumen del cliente ya no pide métodos de pago ni muestra tarjetas o su contador", () => {
    expect(panelCliente).not.toContain("/api/client/payment-methods");
    expect(panelCliente).not.toMatch(/dashboard\.client\.(methods|activeMethod|savedMethods)/);
  });

  it("el aviso de pago en el salón sale siempre, sin depender de pagosEnLinea", () => {
    expect(panelCliente).toContain("AVISO_PAGOS[");
    expect(panelCliente).not.toContain("pagosEnLinea");
  });

  it.each([
    "tip.client.body",
    "dashboard.client.step2",
    "onboarding.client.step2.desc",
    "onboarding.client.step3.title",
    "onboarding.client.step3.desc",
    "onboarding.client.step4.desc",
  ])(
    "%s no habla de tarjetas, Stripe, métodos guardados ni saldo (ES y EN)",
    (clave) => {
      for (const bloque of ["es", "en"] as const) {
        const texto = valor(clave, bloque);
        expect(texto.length).toBeGreaterThan(5);
        expect(texto).not.toMatch(/tarjeta|Stripe|\bcard\b|método|method|wallet|saldo|monedero|balance/i);
      }
    },
  );
});
