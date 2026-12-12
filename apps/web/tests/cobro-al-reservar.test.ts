import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Cobro con tarjeta al reservar (decisiones del 2026-12-01 y 2026-12-02), leyendo el fuente de las pantallas: el
 * efectivo es la opción por omisión, la tarjeta solo se ofrece si el salón la acepta y solo se navega a Stripe.
 */
const leer = (archivo: string) => readFileSync(path.resolve(import.meta.dirname, "..", archivo), "utf8");

const PANTALLAS_QUE_RESERVAN = {
  "modal del salón": "components/salon-modal.tsx",
  "Mis citas del cliente": "app/(con-sesion)/dashboard/cliente/citas/page.tsx",
};

describe.each(Object.entries(PANTALLAS_QUE_RESERVAN))("%s", (_nombre, ruta) => {
  const fuente = leer(ruta);

  it("empieza con efectivo y ofrece tarjeta solo si el salón la acepta", () => {
    expect(fuente).toContain('useState<FormaDePago>("cash")');
    expect(fuente).toMatch(/aceptaTarjeta = \w+\?\.acepta_tarjeta === true/);
    expect(fuente).toContain("<FormaDePagoCita");
  });

  it("si la tarjeta queda fuera, la elección vuelve a efectivo (no reaparece al volver a un servicio que llega)", () => {
    // En el cuerpo del componente, justo después de calcular lo que se manda (se ejecuta en cada render, no en un
    // helper sin llamar ni en un comentario)
    expect(fuente).toMatch(
      /\n {2}const formaAEnviar = formaDePagoAEnviar\(formaDePago, conTarjeta\);\n(?: {2}\/\/[^\n]*\n)* {2}if \(!conTarjeta && formaDePago !== "cash"\) setFormaDePago\("cash"\);\n/,
    );
  });

  it("después de reservar, la siguiente reserva empieza otra vez en efectivo (también al ir a pagar a Stripe)", () => {
    // Justo después de una reserva aceptada y antes de cualquier rama: vale para Stripe, sin enlace y efectivo
    expect(fuente).toMatch(
      /const siguiente = despuesDeReservar\(formaAEnviar, payload\);\n(?:\s*\/\/[^\n]*\n)*\s*setFormaDePago\("cash"\);\n\s*if \(siguiente\.tipo === "ir-a-pagar"\) \{/,
    );
  });

  it("al restaurar la página desde la caché del navegador (volver de Stripe con «Atrás»), vuelve a efectivo", () => {
    // En el cuerpo del componente, junto al estado que reinicia (no en un helper sin llamar ni en un comentario)
    const llamada = fuente.match(
      /\n {2}const \[formaDePago, setFormaDePago\] = useState<FormaDePago>\("cash"\);\n {2}useEfectivoAlVolver\(setFormaDePago, (set\w+)\);\n/,
    );
    expect(llamada).not.toBeNull();
    // Y termina el mismo envío que bloquea el formulario: si no, el botón de reservar seguiría desactivado
    const estado = fuente.match(/<FormaDePagoCita[^>]*?\sbloqueada=\{(\w+)\}/)![1];
    expect(llamada![1]).toBe(`set${estado[0].toUpperCase()}${estado.slice(1)}`);
  });

  it("mientras se envía la reserva, la forma de pago no se puede cambiar (lo que se ve es lo que sale)", () => {
    // El selector recibe el mismo estado que se enciende justo antes de mandar la reserva
    const bloqueo = fuente.match(/<FormaDePagoCita[^>]*?\sbloqueada=\{(\w+)\}/);
    expect(bloqueo).not.toBeNull();
    const estado = bloqueo![1];
    const encender = `set${estado[0].toUpperCase()}${estado.slice(1)}(true);`;
    expect(fuente).toMatch(
      new RegExp(`${encender.replace(/[()]/g, "\\$&")}\\s*try \\{\\s*const response = await api\\("/api/client/appointments"`),
    );
  });

  it("mientras se envía la reserva, nada de lo que se mandó se puede cambiar (servicio, horario, pago)", () => {
    // Un fieldset desactivado con el mismo estado envuelve los campos, el selector de pago y el botón de enviar: si el
    // cliente cambiara de servicio, la pantalla mostraría otra forma de pago que la que salió
    const estado = fuente.match(/<FormaDePagoCita[^>]*?\sbloqueada=\{(\w+)\}/)![1];
    const inicio = fuente.indexOf(`<fieldset disabled={${estado}}`);
    expect(inicio).toBeGreaterThan(0);
    const fin = fuente.indexOf("</fieldset>", inicio);
    const dentro = fuente.slice(inicio + 1, fin);
    expect(dentro).toContain("<select");
    expect(dentro).toContain("<FormaDePagoCita");
    expect(dentro).toMatch(/type="submit"|onClick=\{\(\) => void handleSubmitBooking\(\)\}/);
    expect(dentro).not.toContain("<fieldset");
  });

  it("solo navega al enlace que pasó por urlDePagoSegura", () => {
    expect(fuente).toContain("despuesDeReservar(formaAEnviar, payload)");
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

describe("efectivo al volver a la página (useEfectivoAlVolver)", () => {
  const fuente = leer("lib/efectivo-al-volver.ts");

  it("escucha pageshow y, solo si la página viene de la caché, vuelve a efectivo y termina el envío", () => {
    expect(fuente).toContain('window.addEventListener("pageshow", alMostrar);');
    expect(fuente).toMatch(/if \(!evento\.persisted\) return;\n\s*setFormaDePago\("cash"\);\n\s*setEnviando\(false\);/);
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

describe("selector de forma de pago", () => {
  const fuente = leer("components/forma-de-pago.tsx");

  it("marca lo que de verdad se manda: si la tarjeta deja de estar disponible, queda el efectivo", () => {
    expect(fuente).toContain("const enviada = formaDePagoAEnviar(elegida, disponible);");
    expect(fuente).toContain("const marcada = enviada === valor;");
    expect(fuente).toContain("disabled={!activa}");
  });

  it("la política de reembolsos solo se muestra con la tarjeta marcada (con efectivo no hay pago que devolver)", () => {
    expect(fuente).toContain('enviada === "card" ? TEXTOS.politica[language] : null');
    expect(fuente).not.toContain(": TEXTOS.politica[language]}</p>");
  });

  it("bloqueada desactiva las dos opciones", () => {
    expect(fuente).toContain("bloqueada: boolean;");
    expect(fuente).toContain("<fieldset disabled={bloqueada}>");
  });

  it("sin tarjeta en el salón muestra solo el pago en el salón", () => {
    expect(fuente).toMatch(/if \(!aceptaTarjeta\) \{\s+return \(/);
  });
});

describe("términos (texto aprobado por Eric el 2026-12-02)", () => {
  const terminos = leer("app/terms-of-service/page.tsx");

  it("explican el apartado, la regla de 24 horas y el reembolso cuando cancela el negocio", () => {
    expect(terminos).toContain("Si pagas con tarjeta, se confirma cuando recibimos tu pago.");
    expect(terminos).toContain("apartamos tu horario 30 minutos");
    expect(terminos).toContain(
      "Si pagaste con tarjeta y cancelas con 24 horas o más de anticipación, te devolvemos el importe completo a la misma tarjeta; con menos de 24 horas no hay reembolso.",
    );
    expect(terminos).toContain("si la reagenda el negocio, se recorre al nuevo horario.");
    expect(terminos).toContain("Si el negocio cancela la cita, te devolvemos el importe completo.");
    expect(terminos).not.toContain("la cita queda confirmada de inmediato y recibes");
  });
});
