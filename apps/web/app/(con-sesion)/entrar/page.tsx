"use client";

import Image from "next/image";
import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import { api } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";
import { interpretarRespuestaEntrar } from "@/lib/respuesta-entrar";

/** Si Clerk terminó de cargar y la sesión no aparece en este tiempo, se va a iniciar sesión. */
export const ESPERA_SESION_MS = 5000;

const TEXTOS = {
  es: {
    limite: "Estamos recibiendo demasiadas solicitudes. Espera un momento antes de continuar.",
    temporal: "No pudimos validar tu sesión. Inténtalo de nuevo.",
    espera: (s: number) => `Podrás reintentar en ${s} s.`,
    reintentar: "Reintentar",
    entrando: "Validando sesión...",
  },
  en: {
    limite: "Too many requests right now. Please wait a moment before continuing.",
    temporal: "We could not validate your session. Please try again.",
    espera: (s: number) => `You can retry in ${s} s.`,
    reintentar: "Retry",
    entrando: "Validating session...",
  },
} as const;

export default function EntrarPage() {
  const { isLoaded, isSignedIn } = useAuth();
  const { language } = useLanguage();
  const copy = TEXTOS[language];
  const [fallo, setFallo] = useState<"limite" | "temporal" | null>(null);
  const [espera, setEspera] = useState(0);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!isLoaded || isSignedIn) return;
    const timer = window.setTimeout(() => window.location.replace("/iniciar-sesion"), ESPERA_SESION_MS);
    return () => window.clearTimeout(timer);
  }, [isLoaded, isSignedIn]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let vigente = true;
    void api("/api/entrar", { cache: "no-store" })
      .then(interpretarRespuestaEntrar)
      .then((resultado) => {
        if (!vigente) return;
        if (resultado.tipo === "destino") {
          window.location.replace(resultado.destino);
          return;
        }
        setFallo(resultado.tipo === "espera" ? "limite" : "temporal");
        setEspera(resultado.tipo === "espera" ? resultado.segundos : 0);
      })
      .catch(() => {
        if (vigente) {
          setFallo("temporal");
          setEspera(0);
        }
      });
    return () => {
      vigente = false;
    };
  }, [isLoaded, isSignedIn, intento]);

  useEffect(() => {
    if (espera <= 0) return;
    const timer = window.setTimeout(() => setEspera((actual) => Math.max(0, actual - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [espera]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f5f0] px-4 text-zinc-900">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200/85 bg-white p-8 text-center shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
        <div className="mx-auto inline-flex items-center gap-2">
          <Image src="/brand/stylehub-sh.png" alt="Stylehub" width={28} height={28} className="size-7 rounded-md" />
          <span className="text-base font-medium tracking-[-0.02em] text-zinc-900">Stylehub</span>
        </div>

        {fallo ? (
          <section className="mt-6 space-y-3">
            <p role="alert" className="text-sm leading-6 text-zinc-700">
              {fallo === "limite" ? copy.limite : copy.temporal}
            </p>
            {fallo === "limite" && espera > 0 ? (
              <p className="font-mono text-xs text-zinc-500 tabular-nums">{copy.espera(espera)}</p>
            ) : null}
            <button
              type="button"
              className="mt-2 inline-flex h-10 items-center justify-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={espera > 0}
              onClick={() => {
                setFallo(null);
                setIntento((actual) => actual + 1);
              }}
            >
              {copy.reintentar}
            </button>
          </section>
        ) : (
          <div className="mt-6 flex items-center justify-center gap-2 text-sm text-zinc-500">
            <Loader2 className="size-4 animate-spin text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
            <span>{copy.entrando}</span>
          </div>
        )}
      </div>
    </main>
  );
}
