import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Cobro al reservar, solo con tarjeta (decisión de Eric, 2026-12-12), leyendo el fuente de las pantallas: siempre se
 * manda la tarjeta, solo se reserva en salones con Stripe y servicios que se pueden cobrar, y solo se navega a Stripe.
 */
const leer = (archivo: string) => readFileSync(path.resolve(import.meta.dirname, "..", archivo), "utf8");

/** Cada pantalla que reserva y el estado que se enciende mientras se envía la reserva. */
const PANTALLAS_QUE_RESERVAN = {
  "modal del salón": { ruta: "components/salon-modal.tsx", enviando: "isBooking" },
  "Mis citas del cliente": { ruta: "app/(con-sesion)/dashboard/cliente/citas/page.tsx", enviando: "isSubmitting" },
};

describe.each(Object.entries(PANTALLAS_QUE_RESERVAN))("%s", (_nombre, { ruta, enviando }) => {
  const fuente = leer(ruta);
  const setEnviando = `set${enviando[0].toUpperCase()}${enviando.slice(1)}`;

  it("no hay efectivo que elegir: siempre se manda la tarjeta", () => {
    expect(fuente).not.toMatch(/useState<FormaDePago>|formaDePagoAEnviar|setFormaDePago/);
    expect(fuente).toContain("paymentProvider: PAGO_AL_RESERVAR,");
    expect(fuente).toMatch(/aceptaTarjeta = \w+\?\.acepta_tarjeta === true/);
  });

  it("calcula en cada render cómo se cobra el servicio y si se puede reservar", () => {
    expect(fuente).toMatch(/\n {2}const cobro = cobroDelServicio\([^\n]+\);\n {2}const reservaPosible = sePuedeReservar\(aceptaTarjeta, cobro\);\n/);
    expect(fuente).toContain("<FormaDePagoCita");
    expect(fuente).toMatch(/<FormaDePagoCita\s+aceptaTarjeta=\{aceptaTarjeta\}\s+cobro=\{cobro\}/);
  });

  it("sin Stripe en el salón o con un servicio bajo el mínimo, no se puede mandar la reserva", () => {
    expect(fuente).toContain(`disabled={${enviando} || !reservaPosible}`);
    // Y aunque se llegara al envío, se corta antes de llamar al API
    expect(fuente).toMatch(
      new RegExp(`if \\(!reservaPosible\\) return;\\s*${setEnviando}\\(true\\);\\s*try \\{\\s*const response = await api\\("/api/client/appointments"`),
    );
  });

  it("el botón dice «Continuar al pago» solo si se cobra con tarjeta (sin costo, reserva directa)", () => {
    expect(fuente).toMatch(/: cobro === "tarjeta"\s*\?/);
  });

  it("al restaurar la página desde la caché del navegador (volver de Stripe con «Atrás»), termina el envío", () => {
    expect(fuente).toContain(`\n  useTerminarEnvioAlVolver(${setEnviando});\n`);
  });

  it("mientras se envía la reserva, nada de lo que se mandó se puede cambiar (servicio, horario)", () => {
    // Un fieldset desactivado con el estado del envío envuelve los campos, el bloque de pago y el botón de enviar
    const inicio = fuente.indexOf(`<fieldset disabled={${enviando}}`);
    expect(inicio).toBeGreaterThan(0);
    const fin = fuente.indexOf("</fieldset>", inicio);
    const dentro = fuente.slice(inicio + 1, fin);
    expect(dentro).toContain("<select");
    // La fecha y el horario también: son lo que se reserva
    expect(dentro).toContain('type="date"');
    expect(dentro).toContain("<TimeSlotPicker");
    expect(dentro).toContain("<FormaDePagoCita");
    expect(dentro).toMatch(/type="submit"|onClick=\{\(\) => void handleSubmitBooking\(\)\}/);
    expect(dentro).not.toContain("<fieldset");
  });

  it("solo navega al enlace que pasó por urlDePagoSegura", () => {
    expect(fuente).toContain("despuesDeReservar(payload)");
    expect(fuente).toContain("appointment?: { payment_status?: unknown } | null;");
    expect(fuente.match(/window\.location\.assign\(([^)]*)\)/g)?.every((l) => /siguiente\.url|\(url\)/.test(l))).toBe(true);
    expect(fuente).not.toMatch(/router\.(push|replace)\([^)]*checkoutUrl/);
  });
});

describe("Mis citas", () => {
  const fuente = leer("app/(con-sesion)/dashboard/cliente/citas/page.tsx");

  it("«Completar pago» pide el enlace al backend y solo usa uno de Stripe", () => {
    expect(fuente).toContain('api("/api/client/appointments/pago"');
    expect(fuente).toContain("urlDePagoSegura(payload.checkoutUrl)");
  });

  it("un apartado sin pagar no ofrece reagendar", () => {
    expect(fuente).toContain('appointment.payment_status !== "por-pagar" ? (');
  });

  it("si el salón cambió el estilista, avisa hasta cuándo puede cancelar", () => {
    expect(fuente).toContain("avisoDeCambioDeEstilista(appointment, LANG)");
    expect(fuente).toContain('puedeModificarCliente(appointment) === "fuera-de-plazo" && !appointment.stylist_changed_at');
  });

  it("explica el reembolso antes y después de cancelar, sin hablar del monedero", () => {
    expect(fuente).toContain("avisoAntesDeCancelar(citaPorCancelar, LANG)");
    expect(fuente).toContain("avisoTrasCancelar(payload, LANG)");
    expect(fuente).not.toMatch(/monedero|wallet/i);
  });

  it("al volver de Stripe avisa una vez y limpia la URL", () => {
    expect(fuente).toContain('regresoDeStripe(searchParams.get("pago"))');
    expect(fuente).toContain('router.replace("/dashboard/cliente/citas", { scroll: false })');
  });

  it("muestra el estado del pago de cada cita", () => {
    expect(fuente).toContain("etiquetaDelPago(appointment, LANG)");
  });
});

describe("al volver de Stripe con «Atrás» (useTerminarEnvioAlVolver)", () => {
  const fuente = leer("lib/al-volver-de-stripe.ts");

  it("escucha pageshow y, solo si la página viene de la caché, termina el envío", () => {
    expect(fuente).toContain('window.addEventListener("pageshow", alMostrar);');
    expect(fuente).toMatch(/if \(!evento\.persisted\) return;\n\s*setEnviando\(false\);/);
    expect(fuente).toContain('return () => window.removeEventListener("pageshow", alMostrar);');
  });
});

describe("modal del salón: «Volver» mientras se envía la reserva", () => {
  const fuente = leer("components/salon-modal.tsx");

  it("todo botón «Volver» de la reserva queda desactivado (dentro del fieldset o con disabled={isBooking})", () => {
    const inicio = fuente.indexOf("<fieldset disabled={isBooking}");
    const fin = fuente.indexOf("</fieldset>", inicio);
    const posiciones = [...fuente.matchAll(/onClick=\{handleBackToProfile\}/g)].map((m) => m.index!);
    expect(posiciones.length).toBeGreaterThan(0);
    for (const p of posiciones) {
      const dentroDelFieldset = p > inicio && p < fin;
      const conDisabled = /^onClick=\{handleBackToProfile\}\s*disabled=\{isBooking\}/.test(fuente.slice(p));
      expect(dentroDelFieldset || conDisabled).toBe(true);
    }
  });
});

describe("bloque de forma de pago (solo tarjeta)", () => {
  const fuente = leer("components/forma-de-pago.tsx");

  it("no ofrece efectivo ni nada que elegir", () => {
    expect(fuente).not.toMatch(/cash|efectivo|En el salón|At the salon|type="radio"/);
  });

  it("sin Stripe en el salón o bajo el mínimo explica por qué no se puede reservar; en $0 dice «Sin costo»", () => {
    expect(fuente).toContain(
      'const aviso = !aceptaTarjeta ? TEXTOS.sinStripe[language] : cobro === "bajo-el-minimo" ? TEXTOS.bajoElMinimo[language] : null;',
    );
    expect(fuente).toMatch(/: cobro === "sin-costo" \? \(\s*<p[^>]*>\s*\{TEXTOS\.sinCosto\[language\]\}/);
  });

  it("con tarjeta muestra el pago en Stripe, el apartado y la política de reembolsos", () => {
    expect(fuente).toContain("{TEXTOS.tarjeta[language]}");
    expect(fuente).toContain("{TEXTOS.tarjetaDetalle[language]}");
    expect(fuente).toContain("{TEXTOS.politica[language]}");
  });
});

describe("términos (pagos: texto aprobado por Eric el 2026-12-12; reembolsos: el del 2026-12-02)", () => {
  const terminos = leer("app/terms-of-service/page.tsx");

  it("solo tarjeta: la cita se confirma al recibir el pago, que pasa por STYLEHUB al negocio; sin pago en el establecimiento", () => {
    expect(terminos).toContain("La cita se confirma cuando recibimos tu pago con tarjeta.");
    expect(terminos).toContain(
      "Las citas se pagan con tarjeta al reservar. El pago lo procesa Stripe a través de STYLEHUB, que lo transfiere al negocio.",
    );
    expect(terminos).not.toMatch(/en el establecimiento|llega directo al negocio|En ambos casos/);
  });

  it("explican el apartado, la regla de 24 horas y el reembolso cuando cancela el negocio", () => {
    expect(terminos).toContain("apartamos tu horario 30 minutos");
    expect(terminos).toContain(
      "Si pagaste con tarjeta y cancelas con 24 horas o más de anticipación, te devolvemos el importe completo a la misma tarjeta; con menos de 24 horas no hay reembolso.",
    );
    expect(terminos).toContain("si la reagenda el negocio, se recorre al nuevo horario.");
    expect(terminos).toContain("Si el negocio cancela la cita, te devolvemos el importe completo.");
    expect(terminos).not.toContain("la cita queda confirmada de inmediato y recibes");
  });
});
