"use client";

import Image from "next/image";
import Link from "next/link";
import { useAuth, useClerk } from "@clerk/nextjs";
import { useEffect, type ReactNode } from "react";

import { SelectorIdioma } from "@/components/ui/estado-interfaz";
import { useLanguage } from "@/lib/language-context";
import { debeReiniciarSesion, DESTINO_TRAS_REINICIO } from "@/lib/reinicio-sesion";

const AVISOS: Record<string, { es: string; en: string }> = {
  unauthorized: {
    es: "Inicia sesión con una cuenta que tenga acceso a esa sección.",
    en: "Sign in with an account that has access to that section.",
  },
};

/** Marco común de las pantallas de entrar y registrarse (los formularios son de Clerk). */
export default function MarcoAcceso({ aviso, children }: { aviso?: string; children: ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const { language } = useLanguage();
  const texto = aviso ? AVISOS[aviso]?.[language] : undefined;

  const cerrandoSesion = debeReiniciarSesion({ aviso, isLoaded, isSignedIn });

  useEffect(() => {
    if (!cerrandoSesion) return;
    void signOut({ redirectUrl: DESTINO_TRAS_REINICIO });
  }, [cerrandoSesion, signOut]);

  return (
    <main className="flex min-h-screen flex-col bg-[#f7f5f0] text-zinc-900">
      <header className="flex h-16 items-center justify-between px-4 sm:px-8">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <Image src="/brand/stylehub-sh.png" alt="Stylehub" width={28} height={28} className="size-7 rounded-md" />
          <span className="text-base font-medium tracking-[-0.02em] text-zinc-900">Stylehub</span>
        </Link>
        <SelectorIdioma />
      </header>

      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-8">
        {texto ? (
          <p role="alert" className="w-full max-w-md rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm text-amber-900">
            {texto}
          </p>
        ) : null}
        {cerrandoSesion ? <p className="text-sm text-zinc-500">Reiniciando sesión…</p> : children}
      </div>
    </main>
  );
}
