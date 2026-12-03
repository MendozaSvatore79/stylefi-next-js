/** Cobro de citas con tarjeta: qué se ofrece, a dónde se manda al cliente y qué se le explica del reembolso. */
import { describe, expect, it } from "vitest";

import {
  avisoAntesDeCancelar,
  avisoDeCambioDeEstilista,
  avisoTrasCancelar,
  despuesDeReservar,
  etiquetaDelPago,
  formaDePagoAEnviar,
  reembolsoAlCancelar,
  regresoDeStripe,
  tarjetaDisponible,
  urlDePagoSegura,
} from "@/lib/cobro-de-cita";

const AHORA = new Date("2026-12-10T12:00:00Z");
const enHoras = (h: number) => new Date(AHORA.getTime() + h * 3600_000).toISOString();
const pagada = (horasALaCita: number, plazoEnHoras = horasALaCita - 24) => ({
  status: "confirmed",
  scheduled_at: enHoras(horasALaCita),
  total_amount: "250.00",
  payment_status: "pagada",
  refund_deadline: enHoras(plazoEnHoras),
});

describe("tarjetaDisponible", () => {
  it("solo si el salón la acepta y el servicio cuesta al menos $10", () => {
    expect(tarjetaDisponible(true, "250.00")).toBe(true);
    expect(tarjetaDisponible(true, 10)).toBe(true);
    expect(tarjetaDisponible(true, 9.99)).toBe(false);
    expect(tarjetaDisponible(false, 250)).toBe(false);
    expect(tarjetaDisponible(undefined, 250)).toBe(false);
    expect(tarjetaDisponible(true, null)).toBe(false);
  });
});

describe("formaDePagoAEnviar", () => {
  it("efectivo salvo que se elija tarjeta y siga disponible", () => {
    expect(formaDePagoAEnviar("card", true)).toBe("card");
    expect(formaDePagoAEnviar("card", false)).toBe("cash");
    expect(formaDePagoAEnviar("cash", true)).toBe("cash");
  });
});

describe("urlDePagoSegura", () => {
  it("acepta solo Stripe Checkout por https", () => {
    expect(urlDePagoSegura("https://checkout.stripe.com/c/pay/cs_test_1")).toBe(
      "https://checkout.stripe.com/c/pay/cs_test_1",
    );
    expect(urlDePagoSegura("http://checkout.stripe.com/c/pay/cs_1")).toBeNull();
    expect(urlDePagoSegura("https://checkout.stripe.com.evil.example/x")).toBeNull();
    expect(urlDePagoSegura("https://evilcheckout.stripe.com/x")).toBeNull();
    expect(urlDePagoSegura("https://evil.example/?checkout.stripe.com")).toBeNull();
    expect(urlDePagoSegura("javascript:alert(1)")).toBeNull();
    expect(urlDePagoSegura("no es url")).toBeNull();
    expect(urlDePagoSegura(undefined)).toBeNull();
  });
});

describe("etiquetaDelPago", () => {
  const base = { status: "pending", scheduled_at: enHoras(72), total_amount: "250.00" };
  it("sin pago con tarjeta no hay etiqueta", () => {
    expect(etiquetaDelPago({ ...base, payment_status: null }, "es")).toBeNull();
  });
  it("cada estado tiene su texto en ES y EN", () => {
    expect(etiquetaDelPago({ ...base, payment_status: "por-pagar" }, "es")).toBe("Pago pendiente");
    expect(
      etiquetaDelPago({ ...base, payment_status: "por-pagar", payment_expires_at: enHoras(0.5) }, "es"),
    ).toMatch(/^Pago pendiente · apartada hasta /);
    expect(etiquetaDelPago({ ...base, payment_status: "pagada" }, "es")).toBe("Pagada con tarjeta");
    expect(etiquetaDelPago({ ...base, payment_status: "pagada" }, "en")).toBe("Paid by card");
    expect(etiquetaDelPago({ ...base, status: "cancelled", payment_status: "pagada" }, "es")).toBe(
      "Pagada con tarjeta · sin reembolso",
    );
    expect(etiquetaDelPago({ ...base, status: "cancelled", payment_status: "pagada" }, "en")).toBe(
      "Paid by card · no refund",
    );
    expect(etiquetaDelPago({ ...base, payment_status: "vencida" }, "es")).toBe("Pago no completado");
    expect(etiquetaDelPago({ ...base, payment_status: "reembolso-pendiente" }, "es")).toBe("Reembolso en proceso");
    expect(etiquetaDelPago({ ...base, payment_status: "reembolsada", refunded_amount: "250.00" }, "es")).toBe(
      "Reembolsada $250.00 MXN",
    );
  });
});

describe("reembolsoAlCancelar (la regla del backend)", () => {
  it("con 24 horas o más y dentro del plazo: reembolso total", () => {
    expect(reembolsoAlCancelar(pagada(48), AHORA)).toBe("total");
    expect(reembolsoAlCancelar(pagada(24), AHORA)).toBe("total");
  });
  it("con menos de 24 horas: sin reembolso", () => {
    expect(reembolsoAlCancelar(pagada(23.9), AHORA)).toBe("sin-reembolso");
  });
  it("si el plazo fijado al pagar ya pasó (reagendó a más tarde), sin reembolso aunque falten días", () => {
    expect(reembolsoAlCancelar(pagada(72, -1), AHORA)).toBe("sin-reembolso");
  });
  it("sin plazo guardado no se promete reembolso", () => {
    expect(reembolsoAlCancelar({ ...pagada(72), refund_deadline: null }, AHORA)).toBe("sin-reembolso");
  });
  it("apartado sin pagar y efectivo", () => {
    expect(reembolsoAlCancelar({ ...pagada(72), payment_status: "por-pagar" }, AHORA)).toBe("apartado");
    expect(reembolsoAlCancelar({ ...pagada(72), payment_status: null }, AHORA)).toBeNull();
    expect(reembolsoAlCancelar({ ...pagada(72), payment_status: "reembolsada" }, AHORA)).toBeNull();
  });
});

describe("avisoAntesDeCancelar", () => {
  it("dice qué pasa con el dinero", () => {
    expect(avisoAntesDeCancelar(pagada(48), "es", AHORA)).toBe("Te devolvemos $250.00 MXN completos a tu tarjeta.");
    expect(avisoAntesDeCancelar(pagada(10), "es", AHORA)).toMatch(/no se reembolsa/);
    expect(avisoAntesDeCancelar({ ...pagada(48), payment_status: "por-pagar" }, "es", AHORA)).toMatch(
      /no se te cobra nada/,
    );
    expect(avisoAntesDeCancelar({ ...pagada(48), payment_status: null }, "es", AHORA)).toBe(
      "Tu reserva pasará a estado cancelado.",
    );
    expect(avisoAntesDeCancelar(pagada(48), "en", AHORA)).toMatch(/full refund of \$250\.00 MXN/);
  });
});

describe("avisoTrasCancelar", () => {
  it("según lo que respondió el backend", () => {
    expect(avisoTrasCancelar({ refund: 250, refundStatus: "reembolsada" }, "es")).toMatch(
      /^Te devolvimos \$250\.00 MXN a tu tarjeta/,
    );
    expect(avisoTrasCancelar({ refund: 250, refundStatus: "reembolso-pendiente" }, "es")).toMatch(/en proceso/);
    expect(avisoTrasCancelar({ refund: 0, refundStatus: "sin-reembolso" }, "es")).toMatch(/sin reembolso/);
    expect(avisoTrasCancelar({ refund: 0 }, "es")).toBe("La cita se marcó como cancelada.");
    expect(avisoTrasCancelar({ refund: 250, refundStatus: "reembolsada" }, "en")).toMatch(/refunded \$250\.00 MXN/);
  });
  it("ya no menciona el monedero", () => {
    for (const refundStatus of ["reembolsada", "reembolso-pendiente", "sin-reembolso", undefined]) {
      expect(avisoTrasCancelar({ refund: 250, refundStatus }, "es")).not.toMatch(/monedero/);
    }
  });
});

describe("regresoDeStripe", () => {
  it("solo los dos valores que pone el backend", () => {
    expect(regresoDeStripe("listo")).toBe("listo");
    expect(regresoDeStripe("cancelado")).toBe("cancelado");
    expect(regresoDeStripe("otro")).toBeNull();
    expect(regresoDeStripe(null)).toBeNull();
  });
});

describe("despuesDeReservar", () => {
  it("con tarjeta y enlace de Stripe: a pagar", () => {
    expect(despuesDeReservar("card", { checkoutUrl: "https://checkout.stripe.com/c/pay/cs_1" })).toEqual({
      tipo: "ir-a-pagar",
      url: "https://checkout.stripe.com/c/pay/cs_1",
    });
  });
  it("con tarjeta y sin enlace válido: no se navega", () => {
    expect(despuesDeReservar("card", {})).toEqual({ tipo: "pago-sin-enlace" });
    expect(despuesDeReservar("card", { checkoutUrl: "https://evil.example" })).toEqual({ tipo: "pago-sin-enlace" });
  });
  it("en efectivo: la cita ya quedó, aunque venga un enlace", () => {
    expect(despuesDeReservar("cash", { checkoutUrl: "https://checkout.stripe.com/c/pay/cs_1" })).toEqual({
      tipo: "reservada",
    });
  });
});

describe("cambio de estilista por ausencia", () => {
  const cambiada = { stylist_changed_at: AHORA.toISOString() };
  it("pagada con tarjeta: reembolso completo aunque falten menos de 24 h o haya vencido el plazo", () => {
    expect(reembolsoAlCancelar({ ...pagada(3), ...cambiada }, AHORA)).toBe("total");
    expect(reembolsoAlCancelar({ ...pagada(72, -1), ...cambiada }, AHORA)).toBe("total");
    expect(avisoAntesDeCancelar({ ...pagada(3), ...cambiada }, "es", AHORA)).toBe(
      "Te devolvemos $250.00 MXN completos a tu tarjeta.",
    );
  });
  it("un apartado o una cita en efectivo no cambian", () => {
    expect(reembolsoAlCancelar({ ...pagada(3), ...cambiada, payment_status: "por-pagar" }, AHORA)).toBe("apartado");
    expect(reembolsoAlCancelar({ ...pagada(3), ...cambiada, payment_status: null }, AHORA)).toBeNull();
  });
  it("la nota dice hasta cuándo puede cancelar y si hay reembolso", () => {
    expect(avisoDeCambioDeEstilista({ ...pagada(3), ...cambiada }, "es")).toBe(
      "El salón cambió tu estilista. Si no te conviene, puedes cancelar hasta la hora de la cita con reembolso completo.",
    );
    expect(avisoDeCambioDeEstilista({ ...pagada(3), ...cambiada, payment_status: null }, "es")).toBe(
      "El salón cambió tu estilista. Si no te conviene, puedes cancelar hasta la hora de la cita.",
    );
    expect(avisoDeCambioDeEstilista({ ...pagada(3), ...cambiada }, "en")).toMatch(/with a full refund\.$/);
    expect(avisoDeCambioDeEstilista(pagada(3), "es")).toBeNull();
    expect(avisoDeCambioDeEstilista({ ...pagada(3), ...cambiada, status: "cancelled" }, "es")).toBeNull();
  });
});
