import Link from "next/link";

export default async function SalonDeepLinkPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const appUrl = `stylehub://salon/${encodeURIComponent(slug)}`;

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-center">
        <p className="text-xs font-medium text-zinc-500">StyleHub</p>
        <h1 className="mt-1 text-xl font-medium text-zinc-900">
          Abrir salón en StyleHub
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          Consulta servicios, horarios en vivo y agenda tu cita con pago seguro en línea.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <a
            href={appUrl}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Abrir en la app móvil
          </a>
          <Link
            href={`/dashboard/cliente/salones?salon=${encodeURIComponent(slug)}`}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-900 hover:bg-zinc-50"
          >
            Continuar en la web
          </Link>
        </div>
      </div>
    </main>
  );
}
