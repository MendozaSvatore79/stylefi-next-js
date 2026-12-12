import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { MONTO_MINIMO_TARJETA } from "@/lib/cobro-de-cita";

const leer = (archivo: string) => readFileSync(path.resolve(import.meta.dirname, "..", archivo), "utf8");
const panelCliente = leer("app/(con-sesion)/dashboard/cliente/page.tsx");
const idioma = leer("lib/language-context.tsx");
const valor = (clave: string, bloque: "es" | "en") => {
  const inicio = idioma.indexOf(`  ${bloque}: {`);
  const fin = idioma.indexOf("\n  },", inicio);
  return idioma.slice(inicio, fin).match(new RegExp(`"${clave.replace(/\./g, "\\.")}": "([^"]*)"`))?.[1] ?? "";
};

describe("textos de pago: en el salón por omisión, tarjeta solo si el salón la acepta, nunca saldo", () => {
  it("el resumen del cliente ya no pide métodos de pago ni muestra tarjetas o su contador", () => {
    expect(panelCliente).not.toContain("/api/client/payment-methods");
    expect(panelCliente).not.toMatch(/dashboard\.client\.(methods|activeMethod|savedMethods)/);
  });

  it("el aviso de pago en el salón sale siempre, sin depender de pagosEnLinea", () => {
    expect(panelCliente).toContain("AVISO_PAGOS[");
    expect(panelCliente).not.toContain("pagosEnLinea");
  });

  // Textos de cómo se paga (aprobados por Eric el 2026-12-12): dicen que se paga en el salón y mencionan la tarjeta
  // solo condicionada a que el salón la acepte, para seguir siendo ciertos con el cobro con tarjeta encendido o apagado
  it.each([
    "dashboard.client.step2",
    "onboarding.client.step2.desc",
    "onboarding.client.step3.desc",
  ])("%s dice que se paga en el salón y la tarjeta solo si el salón la acepta (ES y EN)", (clave) => {
    const es = valor(clave, "es");
    const en = valor(clave, "en");
    expect(es).toMatch(/en el salón/);
    expect(es).toMatch(/si el salón (la )?acepta|Si el salón acepta tarjeta/);
    expect(en).toMatch(/at the salon/);
    expect(en).toMatch(/if the salon accepts/i);
    // Lo que depende del salón es la tarjeta: tiene que nombrarla, y el efectivo no se ofrece «al reservar»
    expect(es).toContain("tarjeta");
    expect(en).toMatch(/\bcard\b/);
    expect(es).not.toMatch(/efectivo/i);
    expect(en).not.toMatch(/\bcash\b/i);
    for (const texto of [es, en]) {
      expect(texto).not.toMatch(/Stripe|método|method|wallet|saldo|monedero|balance|pronto|soon/i);
    }
  });

  it("el paso 3 de la guía da el mínimo para pagar con tarjeta, el mismo que usa la reserva (ES y EN)", () => {
    expect(valor("onboarding.client.step3.desc", "es")).toContain(`(servicios de $${MONTO_MINIMO_TARJETA} o más)`);
    expect(valor("onboarding.client.step3.desc", "en")).toContain(`(services of $${MONTO_MINIMO_TARJETA} or more)`);
  });

  it.each(["tip.client.body", "onboarding.client.step3.title", "onboarding.client.step4.desc"])(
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
