import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Decisión de producto (2026-12-01): solo se cobra con Stripe y en efectivo; el monedero se retira. Las citas nuevas
 * se pagan en el salón o, si el salón la acepta, con tarjeta en Stripe Checkout (tests/cobro-al-reservar.test.ts). El backend también rechaza el saldo; aquí se revisa
 * que el front no lo ofrezca, no lo mande y no deje la pantalla de recargas a la vista.
 */
const leer = (archivo: string) => readFileSync(path.resolve(import.meta.dirname, "..", archivo), "utf8");

const PANTALLAS_QUE_RESERVAN = {
  "modal del salón": "components/salon-modal.tsx",
  "Mis citas del cliente": "app/(con-sesion)/dashboard/cliente/citas/page.tsx",
};

describe.each(Object.entries(PANTALLAS_QUE_RESERVAN))("%s", (_nombre, ruta) => {
  const fuente = leer(ruta);

  it("manda efectivo o tarjeta, nunca el monedero (formaDePagoAEnviar)", () => {
    expect(fuente.match(/paymentProvider:/g)).toEqual(["paymentProvider:"]);
    expect(fuente).toContain("paymentProvider: formaAEnviar,");
    expect(fuente).toContain("formaDePagoAEnviar(formaDePago, conTarjeta)");
  });

  it("no ofrece ni consulta el saldo", () => {
    expect(fuente).not.toMatch(/"wallet"|walletBalance|setWallet|insufficientBalance/);
    expect(fuente).not.toContain("/api/client/payment-methods");
    expect(fuente).not.toContain("pagosEnLinea");
  });
});

describe("pantalla de Pagos", () => {
  const fuente = leer("app/(con-sesion)/dashboard/cliente/pagos/page.tsx");

  it("solo redirige al inicio del panel (los enlaces viejos no terminan en 404)", () => {
    expect(fuente).toContain('import { redirect } from "next/navigation";');
    expect(fuente).toContain('redirect("/dashboard/cliente");');
    expect(fuente).not.toMatch(/"use client"|\/api\/client\/wallet|recharge|StripeCardSetupForm/);
  });

  it("ya no está en el menú del cliente", () => {
    expect(leer("components/client-dashboard-shell.tsx")).not.toContain("/dashboard/cliente/pagos");
  });
});

describe("textos", () => {
  it("ninguna pantalla del cliente pide recargar", () => {
    for (const ruta of [...Object.values(PANTALLAS_QUE_RESERVAN), "app/(con-sesion)/dashboard/cliente/page.tsx"]) {
      expect(leer(ruta)).not.toMatch(/recarg|top.?up/i);
    }
  });

  it("los términos solo hablan del monedero para citas pagadas antes con él", () => {
    const terminos = leer("app/terms-of-service/page.tsx");
    expect(terminos).toContain("Puedes pagar tu cita en el establecimiento o, si el negocio lo ofrece, con tarjeta al reservar.");
    expect(terminos).toContain("Si se cancela una cita que pagaste antes con tu monedero");
    expect(terminos).not.toContain("Si pagaste con tu monedero y la cita se cancela");
  });
});
