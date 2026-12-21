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

describe("textos de pago: solo tarjeta al reservar, nunca pago en el salón ni saldo", () => {
  it("el resumen del cliente ya no pide métodos de pago ni muestra tarjetas o su contador", () => {
    expect(panelCliente).not.toContain("/api/client/payment-methods");
    expect(panelCliente).not.toMatch(/dashboard\.client\.(methods|activeMethod|savedMethods)/);
  });

  it("el aviso de pagos sale siempre, sin depender de pagosEnLinea", () => {
    expect(panelCliente).toContain("AVISO_PAGOS[");
    expect(panelCliente).not.toContain("pagosEnLinea");
  });

  // Textos aprobados por Eric el 2026-12-12: se paga con tarjeta al reservar; nada de pagar en el salón ni de efectivo
  it.each([
    "dashboard.client.step2",
    "onboarding.client.step2.desc",
    "onboarding.client.step3.title",
    "onboarding.client.step3.desc",
  ])("%s dice que se paga con tarjeta y no en el salón (ES y EN)", (clave) => {
    const es = valor(clave, "es");
    const en = valor(clave, "en");
    expect(es).toMatch(/tarjeta|Stripe/);
    expect(en).toMatch(/\bcard\b|Stripe/i);
    expect(es).not.toMatch(/en el salón|en el local|establecimiento|efectivo/i);
    expect(en).not.toMatch(/at the salon|\bcash\b/i);
    for (const texto of [es, en]) {
      expect(texto).not.toMatch(/método|method|wallet|saldo|monedero|balance|pronto|soon/i);
    }
  });

  it("el paso 2 del inicio y de la guía dicen que el pago es al reservar (ES y EN)", () => {
    for (const clave of ["dashboard.client.step2", "onboarding.client.step2.desc"]) {
      expect(valor(clave, "es")).toContain("al reservar");
      expect(valor(clave, "en")).toContain("when you book");
    }
  });

  it.each(["tip.client.body", "onboarding.client.step4.desc"])(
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
