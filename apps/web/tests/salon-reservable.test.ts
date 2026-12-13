import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { esReservable, motivoNoReservable } from "@/lib/salon-reservable";

const leer = (archivo: string) => readFileSync(path.resolve(import.meta.dirname, "..", archivo), "utf8");
const salones = leer("app/(con-sesion)/dashboard/cliente/salones/page.tsx");
const modal = leer("components/salon-modal.tsx");
const citas = leer("app/(con-sesion)/dashboard/cliente/citas/page.tsx");

describe("salón que no se puede reservar: sin horarios o sin Stripe (solo se paga con tarjeta)", () => {
  it("sin horarios manda sobre sin Stripe; sin acepta_tarjeta: true no se puede reservar", () => {
    expect(motivoNoReservable({ reservable: false, acepta_tarjeta: true })).toBe("sin-horarios");
    expect(motivoNoReservable({ reservable: false })).toBe("sin-horarios");
    expect(motivoNoReservable({ reservable: true, acepta_tarjeta: false })).toBe("sin-stripe");
    expect(motivoNoReservable({ reservable: true })).toBe("sin-stripe");
    expect(motivoNoReservable(undefined)).toBe("sin-stripe");
    expect(motivoNoReservable({ reservable: true, acepta_tarjeta: true })).toBeNull();
    expect(motivoNoReservable({ acepta_tarjeta: true })).toBeNull();
    expect(esReservable({ reservable: true, acepta_tarjeta: true })).toBe(true);
    expect(esReservable({ reservable: true, acepta_tarjeta: false })).toBe(false);
    expect(esReservable({ reservable: false, acepta_tarjeta: true })).toBe(false);
  });

  it("Salones: la tarjeta dice por qué no se puede reservar y el modal recibe el motivo", () => {
    expect(salones).toContain("acepta_tarjeta?: boolean;");
    expect(salones).toMatch(
      /\{motivoNoReservable\(business\) \? \([\s\S]{0,300}motivoNoReservable\(business\) === "sin-stripe" \? t\("salons\.noOnlineBooking"\) : t\("salons\.noSchedule"\)/,
    );
    expect(salones).toContain("noReservable={motivoNoReservable(businesses.find((b) => b.id === selectedBusiness))}");
    expect(salones).toContain('filterMode === "bookable" && !esReservable(business)');
  });

  it("el modal no ofrece «Agendar cita» si no se puede reservar, y explica por qué", () => {
    expect(modal).toMatch(/\{noReservable === null \? \(\s*<button\s+onClick=\{handleAgendar\}/);
    expect(modal).toContain('noReservable === "sin-stripe" ? t("salons.noOnlineBooking") : t("salons.noScheduleDesc")');
  });

  it("Mis citas solo ofrece salones que se pueden reservar", () => {
    expect(citas).toContain("{businesses.filter(esReservable).map((business) => (");
  });
});
