import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = { title: "Página no encontrada · Stylehub" };

/** 404 en español (en lugar de la página genérica de Next). */
export default function NoEncontrada() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f5f0] px-4 py-10 text-center text-zinc-900">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200/85 bg-white p-8 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
        <div className="mx-auto inline-flex items-center gap-2">
          <Image src="/brand/stylehub-sh.png" alt="" width={28} height={28} className="size-7 rounded-md" />
          <span className="text-base font-medium tracking-[-0.02em]">Stylehub</span>
        </div>
        <p className="mt-6 font-mono text-xs text-zinc-400">404</p>
        <h1 className="mt-1 text-2xl font-medium tracking-[-0.02em] text-zinc-900">No encontramos esta página</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-600">
          Puede que el enlace esté mal escrito o que la página ya no exista.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
        >
          Ir al inicio
        </Link>
      </div>
    </main>
  );
}
