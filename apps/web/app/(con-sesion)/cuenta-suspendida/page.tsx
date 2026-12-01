"use client";

import Image from "next/image";
import { useClerk } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect } from "react";
import { ShieldAlert } from "lucide-react";

import { useLanguage } from "@/lib/language-context";

const TEXTOS = {
  es: {
    titulo: "Tu cuenta está suspendida",
    detalle: "Por ahora no puedes acceder a la plataforma. Si consideras que se trata de un error, escríbenos desde soporte.",
    volver: "Volver a iniciar sesión",
  },
  en: {
    titulo: "Your account is suspended",
    detalle: "You cannot access the platform right now. If you believe this is an error, please contact support.",
    volver: "Back to sign in",
  },
} as const;

export default function CuentaSuspendidaPage() {
  const { signOut } = useClerk();
  const { language } = useLanguage();
  const copy = TEXTOS[language];

  useEffect(() => {
    void signOut();
  }, [signOut]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f5f0] px-4 text-center text-zinc-900">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200/85 bg-white p-8 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
        <div className="mx-auto inline-flex items-center gap-2">
          <Image src="/brand/stylehub-sh.png" alt="Stylehub" width={28} height={28} className="size-7 rounded-md" />
          <span className="text-base font-medium tracking-[-0.02em]">Stylehub</span>
        </div>
        <div className="mx-auto mt-6 flex size-10 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700">
          <ShieldAlert className="size-4" strokeWidth={1.5} aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-xl font-medium tracking-[-0.015em] text-zinc-900">{copy.titulo}</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-600">{copy.detalle}</p>
        <Link
          href="/iniciar-sesion"
          className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
        >
          {copy.volver}
        </Link>
      </div>
    </main>
  );
}
