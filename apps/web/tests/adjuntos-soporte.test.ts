/**
 * Adjuntos del widget de soporte, con las reglas del backend (fix/adjuntos-soporte): 25 MB por archivo y, sin
 * cuenta, solo dentro del ticket propio. No hay pruebas de componentes: guardia sobre el código.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const fuente = readFileSync(path.resolve(import.meta.dirname, "../components/oracle-support-widget.tsx"), "utf8");

describe("adjuntos del widget de soporte", () => {
  it("el tope es 25 MB, igual que el backend, y ningún texto promete 120 MB", () => {
    expect(fuente).toContain("const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;");
    expect(fuente).not.toMatch(/120\s*MB/);
    expect(fuente).toContain("supera el límite de 25 MB.");
    expect(fuente).toContain("exceeds the 25 MB limit.");
  });

  it("al subir manda el ticket y su código (sin cuenta el backend los exige)", () => {
    const subir = fuente.slice(fuente.indexOf("async function uploadSupportAttachment("));
    const cuerpo = subir.slice(0, subir.indexOf("\n}\n"));
    expect(cuerpo).toContain("ticketId: string | null");
    expect(cuerpo).toContain("const endpoint = ticketId ? `${ruta}?ticketId=${encodeURIComponent(ticketId)}` : ruta;");
    // La petición usa esa URL (con el ticket), no la ruta sin él
    expect(cuerpo).toContain('xhr.open("POST", endpoint);');
    expect(cuerpo).not.toContain('xhr.open("POST", ruta)');
    expect(cuerpo).toMatch(/for \(const \[nombre, valor\] of Object\.entries\(ticketHeaders\(\)\)\)/);
    expect(fuente).toContain("uploadSupportAttachment(file, setUploadProgress, isAuthenticated ? null : ticketId)");
  });

  it("sin cuenta y sin ticket propio no se ofrece adjuntar; se explica cómo hacerlo, en español e inglés", () => {
    expect(fuente).toContain("const puedeAdjuntar = isAuthenticated || Boolean(ticketId && llaveGuardada);");
    const boton = fuente.indexOf('<span>{en ? "Attach" : "Adjuntar"}</span>');
    const condicion = fuente.lastIndexOf("{puedeAdjuntar ? (", boton);
    expect(condicion).toBeGreaterThan(-1);
    expect(boton - condicion).toBeLessThan(1200);
    expect(fuente).toContain("Inicia sesión o envía tu primer mensaje para adjuntar archivos.");
    expect(fuente).toContain("Sign in or send your first message to attach files.");
  });
});
