"use client";

import { SignIn, SignUp, useAuth } from "@clerk/nextjs";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ExternalLink, Loader2 } from "lucide-react";

import MarcoAcceso from "@/components/marco-acceso";
import { api } from "@/lib/api";

function EntrarDesktopContenido() {
  const { isLoaded, isSignedIn } = useAuth();
  const searchParams = useSearchParams();
  const esRegistro = searchParams.get("modo") === "registro";

  const [deepLink, setDeepLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let activo = true;
    void api("/api/auth/desktop-token", { method: "POST", cache: "no-store" })
      .then(async (res) => {
        if (!activo) return;
        if (!res.ok) throw new Error(`Error ${res.status}`);
        const { token } = (await res.json()) as { token?: string };
        if (!token) throw new Error("Token vacío");
        const url = `stylehub-desktop://auth?token=${encodeURIComponent(token)}`;
        setDeepLink(url);
        window.location.href = url;
      })
      .catch(() => {
        if (activo) {
          setError("No pudimos generar el acceso para StyleHub Desktop. Inténtalo de nuevo.");
        }
      });
    return () => {
      activo = false;
    };
  }, [isLoaded, isSignedIn]);

  if (!isLoaded) {
    return (
      <MarcoAcceso>
        <div className="flex items-center gap-2 text-sm text-zinc-600">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          <span>Preparando acceso…</span>
        </div>
      </MarcoAcceso>
    );
  }

  if (!isSignedIn) {
    return (
      <MarcoAcceso>
        {esRegistro ? (
          <SignUp
            routing="hash"
            signInUrl="/entrar-desktop"
            forceRedirectUrl="/entrar-desktop"
            signInForceRedirectUrl="/entrar-desktop"
          />
        ) : (
          <SignIn
            routing="hash"
            signUpUrl="/entrar-desktop?modo=registro"
            forceRedirectUrl="/entrar-desktop"
            signUpForceRedirectUrl="/entrar-desktop"
          />
        )}
      </MarcoAcceso>
    );
  }

  return (
    <MarcoAcceso>
      <div className="w-full max-w-md rounded-2xl border border-zinc-200/85 bg-white p-8 text-center shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
        <h1 className="text-lg font-medium tracking-[-0.02em] text-zinc-900">
          {error ? "Error al conectar con StyleHub Desktop" : "Volviendo a StyleHub Desktop…"}
        </h1>
        <p className="mt-2 text-sm leading-6 text-zinc-600">
          {error ??
            "Tu sesión fue verificada. Si tu navegador te pregunta si deseas abrir StyleHub Desktop, haz clic en Abrir. Después puedes cerrar esta pestaña."}
        </p>

        {deepLink ? (
          <a
            href={deepLink}
            className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-zinc-900 px-5 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
          >
            <ExternalLink className="size-4" strokeWidth={1.5} aria-hidden="true" />
            Abrir StyleHub Desktop
          </a>
        ) : !error ? (
          <div className="mt-6 inline-flex items-center gap-2 text-sm text-zinc-500">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            <span>Generando acceso seguro…</span>
          </div>
        ) : null}
      </div>
    </MarcoAcceso>
  );
}

export default function EntrarDesktopPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f7f5f0]" />}>
      <EntrarDesktopContenido />
    </Suspense>
  );
}
