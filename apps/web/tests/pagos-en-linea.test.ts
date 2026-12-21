/** Aviso de cómo se paga: solo con tarjeta al reservar, en Stripe (decisión y texto del 2026-12-12). */
import { describe, expect, it } from "vitest";

import { AVISO_PAGOS } from "@/lib/pagos-en-linea";

describe("AVISO_PAGOS", () => {
  it("dice que se paga con tarjeta al reservar y la regla de reembolso, en los dos idiomas", () => {
    expect(AVISO_PAGOS.es).toBe(
      "Pagas con tarjeta al reservar, de forma segura con Stripe. Si cancelas con 24 horas o más, te devolvemos todo.",
    );
    expect(AVISO_PAGOS.en).toBe(
      "You pay by card when you book, securely with Stripe. Cancel 24 hours or more ahead for a full refund.",
    );
  });
});
