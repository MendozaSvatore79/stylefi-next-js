/** Pagos apagados hasta tener clientes reales: solo el backend los enciende y no hay llaves de Stripe en el código. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { pagosEnLineaDe } from "@/lib/pagos-en-linea";

const raiz = path.resolve(import.meta.dirname, "..");

/** Archivos .ts/.tsx de una carpeta, sin dependencias ni compilados. */
function fuentes(carpeta: string): string[] {
  return readdirSync(carpeta).flatMap((nombre) => {
    const ruta = path.join(carpeta, nombre);
    if (statSync(ruta).isDirectory()) return nombre === "node_modules" || nombre === ".next" ? [] : fuentes(ruta);
    return /\.tsx?$/.test(nombre) ? [ruta] : [];
  });
}

describe("pagos en línea apagados", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("con la llave pública en el entorno, si el backend dice que no, siguen apagados", () => {
    vi.stubEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "pk_test_cualquiera");
    expect(pagosEnLineaDe({ pagosEnLinea: false })).toBe(false);
  });

  it("no hay llaves de Stripe escritas en app/, lib/ ni components/", () => {
    const conLlave = ["app", "lib", "components"]
      .flatMap((carpeta) => fuentes(path.join(raiz, carpeta)))
      .filter((ruta) => /\b(pk|sk|rk)_(test|live)_[A-Za-z0-9]{10,}/.test(readFileSync(ruta, "utf8")))
      .map((ruta) => path.relative(raiz, ruta));
    expect(conLlave).toEqual([]);
  });
});
