import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

type LegalSection = {
  id: string;
  title: string;
  content: ReactNode;
};

type LegalPageLayoutProps = {
  eyebrow: string;
  title: string;
  description: string;
  accent: "blue" | "red";
  sections: LegalSection[];
  alternateHref: string;
  alternateLabel: string;
  /** Fecha de la última actualización de esta página (AAAA-MM-DD). */
  actualizado?: string;
};

export function LegalPageLayout({
  eyebrow,
  title,
  description,
  sections,
  alternateHref,
  alternateLabel,
  actualizado = "2026-11-18",
}: LegalPageLayoutProps) {
  return (
    <main className="min-h-screen bg-[#f7f5f0] text-zinc-900">
      <header className="sticky top-0 z-40 border-b border-zinc-900/8 bg-[#f7f5f0]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <Image src="/brand/stylehub-sh.png" alt="" width={28} height={28} className="size-7 rounded-md" />
            <span className="text-base font-medium tracking-[-0.02em] text-zinc-900">Stylehub</span>
          </Link>
          <nav className="flex items-center gap-4 text-sm" aria-label="Navegación legal">
            <Link
              href="/terms-of-service"
              className={`hidden transition-colors duration-150 sm:inline ${
                title === "Términos de servicio" ? "font-medium text-zinc-900" : "text-zinc-500 hover:text-zinc-900"
              }`}
            >
              Términos
            </Link>
            <Link
              href="/privacy-policy"
              className={`hidden transition-colors duration-150 sm:inline ${
                title === "Política de privacidad" ? "font-medium text-zinc-900" : "text-zinc-500 hover:text-zinc-900"
              }`}
            >
              Privacidad
            </Link>
            <Link
              href="/"
              className="inline-flex h-9 items-center rounded-lg border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-800 transition-colors duration-150 hover:bg-zinc-50"
            >
              Inicio
            </Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:px-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start lg:px-8 lg:py-14">
        <aside className="lg:sticky lg:top-24">
          <div className="rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
            <p className="px-2 text-xs font-medium text-zinc-500">En esta página</p>
            <nav className="mt-3 space-y-1" aria-label="Índice de secciones">
              {sections.map((section, index) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="flex items-start gap-2.5 rounded-lg px-2 py-1.5 text-xs leading-5 text-zinc-600 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900"
                >
                  <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span>{section.title}</span>
                </a>
              ))}
            </nav>
          </div>

          <Link
            href="/"
            className="mt-3 hidden items-center gap-2 rounded-xl border border-zinc-200/85 bg-white px-4 py-2.5 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50 hover:text-zinc-900 lg:inline-flex lg:w-full"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
            Volver al inicio
          </Link>
        </aside>

        <article className="overflow-hidden rounded-2xl border border-zinc-200/85 bg-white shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <div className="border-b border-zinc-200/80 px-6 py-8 sm:px-10">
            <p className="text-xs font-medium text-[#b45309]">{eyebrow}</p>
            <h1 className="mt-2 max-w-2xl text-3xl font-medium tracking-[-0.025em] text-zinc-900 sm:text-4xl">
              {title}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-zinc-600 sm:text-base">{description}</p>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-medium text-zinc-700">
                Última actualización
              </span>
              <time dateTime={actualizado} className="font-mono">
                {fechaLarga(actualizado)}
              </time>
            </div>
          </div>

          <div className="divide-y divide-zinc-200/75 px-6 sm:px-10">
            {sections.map((section, index) => (
              <section key={section.id} id={section.id} className="scroll-mt-24 py-7 sm:py-8">
                <div className="flex gap-4">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 font-mono text-xs font-medium text-zinc-600 tabular-nums">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-lg font-medium tracking-[-0.015em] text-zinc-900 sm:text-xl">{section.title}</h2>
                    <div className="mt-2.5 space-y-3.5 text-sm leading-7 text-zinc-600 sm:text-[15px]">{section.content}</div>
                  </div>
                </div>
              </section>
            ))}
          </div>

          <div className="flex flex-col gap-3 border-t border-zinc-200/80 bg-zinc-50/70 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-10">
            <p className="text-sm text-zinc-600">¿Necesitas consultar el documento complementario?</p>
            <Link
              href={alternateHref}
              className="inline-flex h-9 w-fit items-center gap-2 rounded-lg bg-zinc-900 px-4 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
            >
              {alternateLabel}
              <ArrowRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
        </article>
      </section>

      <footer className="border-t border-zinc-900/8 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>&copy; {new Date().getFullYear()} Stylehub. Todos los derechos reservados.</p>
          <p className="font-mono text-zinc-400">Documentación legal</p>
        </div>
      </footer>
    </main>
  );
}

/** "2026-11-20" → "20 de noviembre de 2026" (sin depender de la zona del servidor). */
export function fechaLarga(fecha: string) {
  return new Date(`${fecha}T12:00:00Z`).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
