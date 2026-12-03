"use client";

import Image from "next/image";
import { useClerk } from "@clerk/nextjs";
import { useId, useState } from "react";
import { Building2, CheckCircle2, User } from "lucide-react";

import { SelectorIdioma } from "@/components/ui/estado-interfaz";
import { api } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";
import { errorTelefono, errorTexto, LIMITES, limpiarTelefono, primerError } from "@/lib/validacion";

const textos = {
  es: {
    titulo: "Completa tu registro",
    sub: "Elige el tipo de cuenta para activar tu acceso en Stylehub.",
    cliente: "Cliente",
    clienteDesc: "Explora salones verificados, guarda favoritos y agenda citas.",
    negocio: "Negocio",
    negocioDesc: "Administra sucursales, servicios, estilistas y agenda.",
    correo: "Correo verificado",
    sinVerificar: "Tu correo aún no está verificado. Vuelve a entrar y verifica tu correo.",
    nombre: "Nombre(s)",
    apellidos: "Apellido(s)",
    nombreNegocio: "Nombre del negocio",
    rfc: "RFC",
    rfcOpcional: "Opcional al registrarte (12 o 13 caracteres)",
    rfcValidar: "Validar RFC",
    rfcValidando: "Validando...",
    rfcValido: "RFC verificado ante el formato SAT.",
    rfcAviso:
      "El RFC es opcional: puedes agregarlo después en Configuración. Los cobros con tarjeta no dependen de él.",
    zonaHoraria:
      "Por ahora Stylehub opera con la hora del centro de México (Ciudad de México): tus horarios y citas se muestran en esa zona.",
    telefono: "Teléfono",
    continuar: "Continuar",
    guardando: "Guardando...",
    salir: "Usar otra cuenta",
    error: "No se pudo completar el registro.",
    errorRfc: "El RFC no cumple con el formato oficial (12 o 13 caracteres).",
  },
  en: {
    titulo: "Complete your sign-up",
    sub: "Choose your account type to activate access in Stylehub.",
    cliente: "Client",
    clienteDesc: "Browse verified salons, save favorites, and book appointments.",
    negocio: "Business",
    negocioDesc: "Manage branches, services, stylists, and schedule.",
    correo: "Verified email",
    sinVerificar: "Your email is not verified yet. Sign in again and verify your email.",
    nombre: "First name(s)",
    apellidos: "Last name(s)",
    nombreNegocio: "Business name",
    rfc: "Tax ID (RFC)",
    rfcOpcional: "Optional at sign-up (12 or 13 characters)",
    rfcValidar: "Validate RFC",
    rfcValidando: "Validating...",
    rfcValido: "RFC format verified against SAT rules.",
    rfcAviso:
      "Your RFC is optional: you can add it later in Settings. Card payments don't depend on it.",
    zonaHoraria:
      "For now Stylehub uses central Mexico time (Mexico City): your hours and appointments are shown in that timezone.",
    telefono: "Phone",
    continuar: "Continue",
    guardando: "Saving...",
    salir: "Use another account",
    error: "We could not complete your sign-up.",
    errorRfc: "The RFC does not match the official 12 or 13 character format.",
  },
};

const campo =
  "h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-colors duration-150 focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10";
const etiqueta = "mb-1.5 block text-xs font-medium text-zinc-600";

export default function CompletarRegistro({
  correo,
  nombre,
  apellido,
}: {
  correo: string | null;
  nombre: string;
  apellido: string;
}) {
  const { language } = useLanguage();
  const t = textos[language === "en" ? "en" : "es"];
  const { signOut } = useClerk();
  const id = useId();
  const [tipo, setTipo] = useState<"cliente" | "negocio" | null>(null);
  const [datos, setDatos] = useState({ firstName: nombre, lastName: apellido, businessName: "", rfc: "", phone: "" });
  const [enviando, setEnviando] = useState(false);
  const [validandoRfc, setValidandoRfc] = useState(false);
  const [rfcValidado, setRfcValidado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // El teléfono se limpia al escribir: solo dígitos, sin lada 52 al pegar, máximo 10
  const cambiar = (k: keyof typeof datos) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const valor = k === "phone" ? limpiarTelefono(e.target.value) : k === "rfc" ? e.target.value.toUpperCase().replace(/[^A-ZÑ&0-9]/g, "") : e.target.value;
    if (k === "rfc") setRfcValidado(null);
    setDatos((d) => ({ ...d, [k]: valor }));
  };

  async function validarRfcEnVivo() {
    const rfcLimpio = datos.rfc.trim().toUpperCase();
    if (!rfcLimpio) return;
    setValidandoRfc(true);
    setError(null);
    setRfcValidado(null);
    try {
      const res = await api("/api/registro/validar-rfc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rfc: rfcLimpio }),
      });
      const cuerpo = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !cuerpo.ok) {
        throw new Error(cuerpo.error ?? t.errorRfc);
      }
      setRfcValidado(t.rfcValido);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errorRfc);
    } finally {
      setValidandoRfc(false);
    }
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!tipo) return;
    const idioma = language === "en" ? "en" : "es";
    const rfcLimpio = datos.rfc.trim().toUpperCase();
    const errorRfcLocal =
      tipo === "negocio" && rfcLimpio && !/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(rfcLimpio) ? t.errorRfc : null;

    const errorDeCampos = primerError(
      errorTexto(datos.firstName, { es: "El nombre", en: "The first name" }, LIMITES.nombre, idioma, { obligatorio: tipo === "negocio" }),
      errorTexto(datos.lastName, { es: "Los apellidos", en: "The last name" }, LIMITES.nombre, idioma, { obligatorio: tipo === "negocio" }),
      tipo === "negocio" ? errorTexto(datos.businessName, { es: "El nombre del negocio", en: "The business name" }, LIMITES.nombreLegal, idioma, { obligatorio: true }) : null,
      errorRfcLocal,
      errorTelefono(datos.phone, idioma, { obligatorio: true }),
    );
    if (errorDeCampos) {
      setError(errorDeCampos);
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      const res = await api("/api/registro/completar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountType: tipo, ...datos, rfc: rfcLimpio }),
      });
      const cuerpo = (await res.json().catch(() => ({}))) as { error?: string; redirectTo?: string };
      if (!res.ok) throw new Error(cuerpo.error ?? t.error);
      window.location.replace(cuerpo.redirectTo ?? "/entrar");
    } catch (err) {
      setError(err instanceof Error ? err.message : t.error);
      setEnviando(false);
    }
  }

  return (
    <main className="flex min-h-screen w-full flex-col bg-[#f7f5f0] text-zinc-900">
      <header className="flex h-16 items-center justify-between px-4 sm:px-8">
        <div className="inline-flex items-center gap-2.5">
          <Image src="/brand/stylehub-sh.png" alt="Stylehub" width={28} height={28} className="size-7 rounded-md" />
          <span className="text-base font-medium tracking-[-0.02em] text-zinc-900">Stylehub</span>
        </div>
        <SelectorIdioma />
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-8">
        <form
          onSubmit={enviar}
          className="w-full max-w-xl rounded-2xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)] sm:p-8"
        >
          <h1 className="text-2xl font-medium tracking-[-0.02em] text-zinc-900">{t.titulo}</h1>
          <p className="mt-1 text-sm text-zinc-500">{t.sub}</p>

          <div className="mt-4 flex items-center justify-between rounded-lg border border-zinc-200/80 bg-zinc-50 px-3.5 py-2.5 text-xs">
            <span className="text-zinc-500">{t.correo}</span>
            <span className="font-medium text-zinc-900">{correo ?? "—"}</span>
          </div>

          {!correo ? (
            <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              {t.sinVerificar}
            </p>
          ) : null}

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {(["cliente", "negocio"] as const).map((op) => {
              const Icon = op === "cliente" ? User : Building2;
              const selected = tipo === op;
              return (
                <button
                  key={op}
                  type="button"
                  onClick={() => setTipo(op)}
                  aria-pressed={selected}
                  className={`rounded-xl border p-4 text-left transition-colors duration-150 ${
                    selected
                      ? "border-zinc-900 bg-zinc-900/[0.03] ring-1 ring-zinc-900"
                      : "border-zinc-200 bg-white hover:border-zinc-300"
                  }`}
                >
                  <Icon
                    className={`size-4 ${selected ? "text-[#b45309]" : "text-zinc-500"}`}
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span className="mt-2.5 block text-sm font-medium text-zinc-900">
                    {op === "cliente" ? t.cliente : t.negocio}
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-zinc-500">
                    {op === "cliente" ? t.clienteDesc : t.negocioDesc}
                  </span>
                </button>
              );
            })}
          </div>

          {tipo ? (
            <div className="mt-6 space-y-4">
              {/* Nombre(s) a la izquierda y Apellido(s) a la derecha; con label visible porque Google los precarga */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor={`${id}-nombre`} className={etiqueta}>{t.nombre}</label>
                  <input id={`${id}-nombre`} className={campo} placeholder={t.nombre} value={datos.firstName} onChange={cambiar("firstName")} required={tipo === "negocio"} maxLength={LIMITES.nombre} autoComplete="given-name" />
                </div>
                <div>
                  <label htmlFor={`${id}-apellidos`} className={etiqueta}>{t.apellidos}</label>
                  <input id={`${id}-apellidos`} className={campo} placeholder={t.apellidos} value={datos.lastName} onChange={cambiar("lastName")} required={tipo === "negocio"} maxLength={LIMITES.nombre} autoComplete="family-name" />
                </div>
              </div>

              {tipo === "negocio" ? (
                <>
                  <div>
                    <label htmlFor={`${id}-negocio`} className={etiqueta}>{t.nombreNegocio}</label>
                    <input id={`${id}-negocio`} className={campo} placeholder={t.nombreNegocio} value={datos.businessName} onChange={cambiar("businessName")} required maxLength={LIMITES.nombreLegal} autoComplete="organization" />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor={`${id}-rfc`} className={etiqueta}>{t.rfc}</label>
                      <span id={`${id}-rfc-opcional`} className="mb-1.5 text-[11px] text-zinc-400">{t.rfcOpcional}</span>
                    </div>
                    <div className="flex gap-2">
                      {/* La ayuda, el resultado de validar y el aviso se leen junto con el campo (lectores de pantalla) */}
                      <input id={`${id}-rfc`} className={campo} placeholder="ABC210514XY9" value={datos.rfc} onChange={cambiar("rfc")} maxLength={13} aria-describedby={[`${id}-rfc-opcional`, rfcValidado ? `${id}-rfc-validado` : null, `${id}-rfc-aviso`].filter(Boolean).join(" ")} />
                      <button
                        type="button"
                        disabled={!datos.rfc.trim() || validandoRfc}
                        onClick={() => void validarRfcEnVivo()}
                        className="h-10 shrink-0 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {validandoRfc ? t.rfcValidando : t.rfcValidar}
                      </button>
                    </div>
                    {rfcValidado ? (
                      <p id={`${id}-rfc-validado`} role="status" className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                        {rfcValidado}
                      </p>
                    ) : null}
                    <p id={`${id}-rfc-aviso`} className="mt-2 rounded-lg border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-xs leading-5 text-amber-900">
                      {t.rfcAviso}
                    </p>
                  </div>

                  {/* Decisión de producto (2026-11-20): una sola zona horaria por ahora */}
                  <p role="note" data-aviso-zona-horaria className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs leading-5 text-zinc-600">
                    {t.zonaHoraria}
                  </p>
                </>
              ) : null}

              <div>
                <label htmlFor={`${id}-telefono`} className={etiqueta}>{t.telefono}</label>
                <input id={`${id}-telefono`} className={campo} placeholder="5512345678" value={datos.phone} onChange={cambiar("phone")} required type="tel" inputMode="numeric" autoComplete="tel" />
              </div>
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200/80 pt-5">
            <button
              type="button"
              onClick={() => void signOut({ redirectUrl: "/iniciar-sesion" })}
              className="text-xs font-medium text-zinc-500 transition-colors duration-150 hover:text-zinc-900"
            >
              {t.salir}
            </button>
            <button
              type="submit"
              disabled={!tipo || !correo || enviando}
              className="h-10 rounded-lg bg-zinc-900 px-5 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {enviando ? t.guardando : t.continuar}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
