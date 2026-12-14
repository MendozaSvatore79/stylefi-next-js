/** Validación de formularios y ruta activa del menú (escritas sin correr, regla de ahorro de Eric). */
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { rutaActiva } from "@/lib/ruta-activa";
import {
  errorCodigoPostal,
  errorCorreo,
  errorPrecioDeServicio,
  errorRango,
  errorTelefono,
  errorTexto,
  errorUrl,
  limpiarCodigoPostal,
  limpiarTelefono,
  primerError,
} from "@/lib/validacion";

const campo = { es: "El nombre", en: "The name" };

describe("teléfono y código postal", () => {
  it("limpia al escribir: solo dígitos, quita la lada 52 al pegar 12 dígitos y nunca pasa de 10", () => {
    expect(limpiarTelefono("55 1234-5678")).toBe("5512345678");
    expect(limpiarTelefono("+52 55 1234 5678")).toBe("5512345678");
    expect(limpiarTelefono("551234567890")).toBe("5512345678");
    expect(limpiarTelefono("abc")).toBe("");
    expect(limpiarCodigoPostal("06 600-1")).toBe("06600");
  });

  it("10 dígitos; vacío solo si es opcional", () => {
    expect(errorTelefono("5512345678", "es")).toBeNull();
    expect(errorTelefono("551234567", "es")).toBe("El teléfono debe tener 10 dígitos.");
    expect(errorTelefono("", "es")).toBeNull();
    expect(errorTelefono("", "es", { obligatorio: true })).toBe("El teléfono es obligatorio.");
    expect(errorCodigoPostal("06600", "es")).toBeNull();
    expect(errorCodigoPostal("", "es")).toBeNull();
    expect(errorCodigoPostal("6600", "es")).toBe("El código postal debe tener 5 dígitos.");
  });
});

describe("textos, URL, correo y números", () => {
  it("texto: obligatorio, solo espacios, largo y caracteres de control", () => {
    expect(errorTexto("  ", campo, 60, "es", { obligatorio: true })).toBe("El nombre es obligatorio.");
    expect(errorTexto("x".repeat(61), campo, 60, "es")).toBe("El nombre admite máximo 60 caracteres.");
    expect(errorTexto("a\u0000b", campo, 60, "es")).toBe("El nombre tiene caracteres no permitidos.");
    expect(errorTexto("a\nb", campo, 500, "es", { multilinea: true })).toBeNull();
    expect(errorTexto("Ana", campo, 60, "en")).toBeNull();
  });

  it("URL, correo y rangos", () => {
    expect(errorUrl("salon.mx", { es: "El sitio web", en: "The website" }, "es")).toBe("El sitio web debe empezar con http:// o https://");
    expect(errorUrl("http://a.mx/i.png", { es: "La imagen", en: "The image" }, "es", { soloHttps: true })).toBe("La imagen debe empezar con https://");
    expect(errorCorreo("ana@salon", "es")).toBe("El correo no es válido.");
    expect(errorCorreo("", "es")).toBeNull();
    expect(errorRango("0", { es: "El precio", en: "The price" }, 0, 100000, "es", { minimoExclusivo: true })).toBe("El precio debe ser mayor a 0 y de máximo 100000.");
    expect(errorRango("481", { es: "La duración", en: "The duration" }, 5, 480, "es", { entero: true })).toBe("La duración debe estar entre 5 y 480.");
    expect(errorRango("2.5", { es: "Los años", en: "Years" }, 0, 60, "es", { entero: true })).toBe("Los años no es un número válido.");
    expect(errorRango("", { es: "La duración", en: "The duration" }, 5, 480, "es")).toBeNull();
    expect(primerError(null, "uno", "dos")).toBe("uno");
  });
});

describe("ruta activa del menú", () => {
  it("la raíz solo con la ruta exacta; las demás con su ruta o sus subrutas", () => {
    expect(rutaActiva("/dashboard/negocio", "/dashboard/negocio", "/dashboard/negocio")).toBe(true);
    expect(rutaActiva("/dashboard/negocio/estilistas", "/dashboard/negocio", "/dashboard/negocio")).toBe(false);
    expect(rutaActiva("/dashboard/negocio/estilistas", "/dashboard/negocio/estilistas", "/dashboard/negocio")).toBe(true);
    expect(rutaActiva("/dashboard/admin/soporte/1", "/dashboard/admin/soporte", "/dashboard/admin")).toBe(true);
    expect(rutaActiva("/dashboard/admin/soporte-x", "/dashboard/admin/soporte", "/dashboard/admin")).toBe(false);
  });
});

describe("precio de un servicio: mínimo $10, el de cobrar con tarjeta (solo Stripe, 2026-12-12)", () => {
  it("pide al menos $10 con el texto aprobado; vacío, inválido o sobre el máximo, como antes", () => {
    expect(errorPrecioDeServicio("10", "es")).toBeNull();
    expect(errorPrecioDeServicio("250.00", "en")).toBeNull();
    expect(errorPrecioDeServicio("9.99", "es")).toBe("El precio debe ser de $10 o más: es el mínimo para cobrar con tarjeta.");
    expect(errorPrecioDeServicio("0.5", "en")).toBe("The price must be $10 or more: it's the minimum for card payments.");
    expect(errorPrecioDeServicio("", "es")).toBe("El precio es obligatorio.");
    expect(errorPrecioDeServicio("0", "es")).toBe("El precio debe ser mayor a 0 y de máximo 100000.");
    expect(errorPrecioDeServicio("100001", "es")).toBe("El precio debe ser mayor a 0 y de máximo 100000.");
  });

  it.each(["app/(con-sesion)/dashboard/negocio/servicios/page.tsx", "components/editar-servicio.tsx"])(
    "%s valida con errorPrecioDeServicio y el campo no baja de $10",
    (ruta) => {
      const fuente = readFileSync(path.resolve(import.meta.dirname, "..", ruta), "utf8");
      expect(fuente).toMatch(/errorPrecioDeServicio\(form\.price, \w+\)/);
      expect(fuente).not.toMatch(/errorRango\(form\.price/);
      expect(fuente).toMatch(/type="number"\s+min=\{MONTO_MINIMO_TARJETA\}\s+max=\{PRECIO_MAXIMO\}/);
      // Con un error, el guardado se corta antes de llamar al API (el botón de editar no es submit: no lo frena el navegador)
      expect(fuente).toMatch(/if \(errorDeCampos\) \{\s*(setError|showToast)\([^;]*\);\s*return;\s*\}[\s\S]*?await api\("\/api\/business\/services"/);
      const corte = fuente.search(/if \(errorDeCampos\) \{\s*(setError|showToast)\([^;]*\);\s*return;\s*\}/);
      const calculo = fuente.indexOf("const errorDeCampos = primerError(");
      const llamada = fuente.indexOf("await api(\"/api/business/services\", {", calculo);
      expect(calculo).toBeGreaterThan(0);
      expect(corte).toBeGreaterThan(calculo);
      expect(corte).toBeLessThan(llamada);
    },
  );

  it("al editar, el precio se valida siempre, aunque no haya cambiado (un servicio viejo bajo $10 no se guarda)", () => {
    const fuente = readFileSync(path.resolve(import.meta.dirname, "..", "components/editar-servicio.tsx"), "utf8");
    expect(fuente).toMatch(/primerError\([\s\S]*?\n\s*errorPrecioDeServicio\(form\.price, idioma\),/);
    expect(fuente).not.toMatch(/Number\(form\.price\) === Number\(servicio\.price\)/);
  });

  it("asignar la sucursal tampoco guarda un servicio de menos de $10", () => {
    const fuente = readFileSync(path.resolve(import.meta.dirname, "..", "app/(con-sesion)/dashboard/negocio/servicios/page.tsx"), "utf8");
    const inicio = fuente.indexOf("const asignarSucursal = async");
    const cuerpo = fuente.slice(inicio, fuente.indexOf("const handleDelete", inicio));
    expect(cuerpo).toMatch(/const errorDePrecio = errorPrecioDeServicio\(String\(service\.price\), language\);\s*if \(errorDePrecio\) \{[\s\S]*?return;\s*\}\s*try \{\s*const response = await api\(/);
  });
});
