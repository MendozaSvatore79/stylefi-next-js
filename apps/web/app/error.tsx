"use client"; // Las pantallas de error de Next son componentes de cliente

import Image from "next/image";
import Link from "next/link";
import { captureException } from "@sentry/browser";
import { useEffect } from "react";

import { useLanguage } from "@/lib/language-context";
import { codigoDeError, TEXTO_ERROR } from "@/lib/pagina-error";

/** Error en una página (por ejemplo, el backend no respondió al armarla): mensaje en el idioma elegido y reintento. */
export default function PantallaDeError({ error, retry }: { error: unknown; retry: () => void }) {
  const codigo = codigoDeError(error);
  const texto = TEXTO_ERROR[useLanguage().language];

  useEffect(() => {
    if (!codigoDeError(error)) captureException(error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f5f0] px-4 py-10 text-center text-zinc-900">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200/85 bg-white p-8 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
        <div className="mx-auto inline-flex items-center gap-2">
          <Image src="/brand/stylehub-sh.png" alt="" width={28} height={28} className="size-7 rounded-md" />
          <span className="text-base font-medium tracking-[-0.02em]">Stylehub</span>
        </div>
        <h1 className="mt-6 text-2xl font-medium tracking-[-0.02em] text-zinc-900">{texto.titulo}</h1>
        <p role="alert" className="mt-2 text-sm leading-6 text-zinc-600">
          {texto.detalle}
        </p>
        <div className="mt-6 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
          >
            {texto.reintentar}
          </button>
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50"
          >
            {texto.inicio}
          </Link>
        </div>
        {codigo ? (
          <p className="mt-4 font-mono text-xs text-zinc-400">
            {texto.codigo}: {codigo}
          </p>
        ) : null}
      </div>
    </main>
  );
}
