import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { avisoDeCitasAfectadas, resumenDelCambio } from "@/lib/ausencias";

/** Citas de un estilista que se ausenta (decisión del 2026-12-02): aviso en el panel y cambio de estilista. */
const leer = (archivo: string) => readFileSync(path.resolve(import.meta.dirname, "..", archivo), "utf8");

describe("avisoDeCitasAfectadas", () => {
  it("sin citas no hay aviso", () => {
    expect(avisoDeCitasAfectadas(0, "es")).toBeNull();
  });
  it("singular y plural, en ES y EN", () => {
    expect(avisoDeCitasAfectadas(1, "es")).toBe("Este estilista tiene 1 cita en esas fechas:");
    expect(avisoDeCitasAfectadas(3, "es")).toBe("Este estilista tiene 3 citas en esas fechas:");
    expect(avisoDeCitasAfectadas(1, "en")).toBe("This stylist has 1 appointment during this time off:");
    expect(avisoDeCitasAfectadas(2, "en")).toBe("This stylist has 2 appointments during this time off:");
  });
});

describe("resumenDelCambio", () => {
  it("dice cuántas se movieron y qué hacer con las demás", () => {
    expect(resumenDelCambio(2, 0, "es")).toBe(
      "Se movieron 2 citas a otro estilista a la misma hora. Avisamos a los clientes por correo.",
    );
    expect(resumenDelCambio(1, 1, "es")).toBe(
      "Se movió 1 cita a otro estilista a la misma hora. Avisamos a los clientes por correo. 1 no tiene estilista libre: reagéndala o cancélala desde Citas.",
    );
    expect(resumenDelCambio(0, 3, "es")).toBe("3 no tienen estilista libre: reagéndalas o cancélalas desde Citas.");
    expect(resumenDelCambio(0, 0, "es")).toBe("No había citas por mover.");
    expect(resumenDelCambio(1, 2, "en")).toBe(
      "1 appointment was moved to another stylist at the same time. We emailed the clients. 2 have no stylist available: reschedule or cancel them from Appointments.",
    );
  });
});

describe("panel del estilista", () => {
  const fuente = leer("components/stylist-agenda-panel.tsx");

  it("muestra las citas de cada ausencia y las mueve con el endpoint del backend", () => {
    expect(fuente).toContain("avisoDeCitasAfectadas(");
    expect(fuente).toContain('"/api/business/appointments/cambiar-estilista"');
    expect(fuente).toContain("JSON.stringify({ absenceId: ");
  });

  it("después de mover se queda con lo que respondió el backend y lo resume", () => {
    expect(fuente).toContain("affectedAppointments: d.remaining");
    expect(fuente).toContain("resumenDelCambio(d.moved, d.remaining.length, LANG)");
  });

  it("enlaza a Citas para reagendar o cancelar las que quedan", () => {
    expect(fuente).toContain('href="/dashboard/negocio/citas"');
  });
});
