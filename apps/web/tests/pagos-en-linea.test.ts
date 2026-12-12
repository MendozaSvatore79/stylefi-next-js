/** Aviso de cómo se paga: en el salón por omisión y con tarjeta solo si el salón la acepta (texto del 2026-12-12). */
import { describe, expect, it } from "vitest";

import { AVISO_PAGOS } from "@/lib/pagos-en-linea";

describe("AVISO_PAGOS", () => {
  it("dice que se paga en el salón y que la tarjeta depende del salón y del mínimo, en los dos idiomas", () => {
    expect(AVISO_PAGOS.es).toBe(
      "Pagas en el salón al terminar tu cita. Si el salón acepta tarjeta, también puedes pagar al reservar (servicios de $10 o más).",
    );
    expect(AVISO_PAGOS.en).toBe(
      "You pay at the salon when your appointment ends. If the salon accepts card, you can also pay when you book (services of $10 or more).",
    );
  });
});
