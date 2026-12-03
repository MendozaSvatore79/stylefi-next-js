/** Aviso de cómo se paga mientras no haya cobro en línea. */
import { describe, expect, it } from "vitest";

import { AVISO_PAGOS } from "@/lib/pagos-en-linea";

describe("AVISO_PAGOS", () => {
  it("dice que se paga en el salón, en los dos idiomas", () => {
    expect(AVISO_PAGOS.es).toBe("Los pagos en línea llegarán pronto. Por ahora pagas en el salón.");
    expect(AVISO_PAGOS.en).toContain("pay at the salon");
  });
});
