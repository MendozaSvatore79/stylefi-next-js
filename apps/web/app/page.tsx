import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, BellRing, CalendarClock, Layers, ShieldCheck, Smartphone, Wrench } from "lucide-react";

import AuraSinSesion from "@/components/aura-sin-sesion";
import { LiveDashboardPanel } from "@/components/live-dashboard-panel";
import { urlDelBackend } from "@/lib/api";

/** Segundos que se reutiliza la respuesta de GET /live-dashboard entre visitas a la portada. */
const REVALIDAR_MANTENIMIENTO_S = 30;

/**
 * ¿La plataforma está en mantenimiento? Lo pregunta al backend (GET /live-dashboard, público). Es la misma respuesta
 * para todos, así que va sin token y con caché de 30 s. Si no se puede saber, se muestra la portada normal.
 */
async function enMantenimiento(): Promise<boolean> {
  const base = urlDelBackend();
  if (!base) return false;
  try {
    const r = await fetch(`${base}/live-dashboard`, { next: { revalidate: REVALIDAR_MANTENIMIENTO_S } });
    return r.ok ? Boolean(((await r.json()) as { isMaintenanceMode?: boolean }).isMaintenanceMode) : false;
  } catch {
    return false;
  }
}

const capacidades = [
  {
    titulo: "Disponibilidad sin choques",
    descripcion: "Bloques cada 15 minutos por estilista, sucursal y ausencias registradas en tiempo real.",
    etiqueta: "Agenda",
    icono: CalendarClock,
  },
  {
    titulo: "Un panel para cada rol",
    descripcion: "Cliente, negocio y administración operan con permisos y vistas dedicadas desde la misma cuenta.",
    etiqueta: "Roles",
    icono: Layers,
  },
  {
    titulo: "Sucursales verificadas",
    descripcion: "Revisión de comprobantes de domicilio y estado fiscal para publicar negocios confiables.",
    etiqueta: "Verificación",
    icono: ShieldCheck,
  },
  {
    titulo: "Acceso desde cualquier pantalla",
    descripcion: "Reserva, reprograma o cierra citas desde escritorio, tableta o teléfono sin instalaciones extra.",
    etiqueta: "Web",
    icono: Smartphone,
  },
];

// Ideas de estilo (fotos curadas guardadas en public/estilos). Sin nombres ni calificaciones ficticias.
const estilos = [
  { nombre: "Corte clásico", foto: "/estilos/corte-clasico.jpg" },
  { nombre: "Fade", foto: "/estilos/fade.jpg" },
  { nombre: "Barba", foto: "/estilos/barba.jpg" },
  { nombre: "Estilo moderno", foto: "/estilos/estilo-moderno.jpg" },
];

const rolesPlataforma = [
  { indice: "01", rol: "Cliente", resumen: "Explora salones verificados, guarda favoritos y reserva en el horario libre." },
  { indice: "02", rol: "Negocio", resumen: "Configura hasta tres sucursales, catálogo de servicios, estilistas y retiros SPEI." },
  { indice: "03", rol: "Administración", resumen: "Aprueba sucursales, audita cuentas y controla módulos en mantenimiento." },
  { indice: "04", rol: "Recordatorios", resumen: "Avisos por correo antes de cada cita confirmada para reducir inasistencias." },
];

export default async function Home() {
  await connection();

  const isMaintenanceMode = await enMantenimiento();

  return (
    <main className="min-h-screen w-full bg-[#f7f5f0] text-zinc-900">
      {isMaintenanceMode ? (
        <section className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 px-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 p-8 text-center text-white">
            <div className="mx-auto flex size-10 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-800 text-amber-400">
              <Wrench className="size-4" strokeWidth={1.5} aria-hidden="true" />
            </div>
            <p className="mt-4 text-xs font-medium text-zinc-400">Plataforma temporalmente no disponible</p>
            <h1 className="mt-1 text-2xl font-medium tracking-[-0.02em]">Estamos en mantenimiento</h1>
            <p className="mt-3 text-sm leading-6 text-zinc-300">
              Estamos ajustando módulos internos para mantener la estabilidad del servicio. Intenta de nuevo en unos minutos.
            </p>
          </div>
        </section>
      ) : null}

      <header className="sticky top-0 z-40 border-b border-zinc-900/8 bg-[#f7f5f0]/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Ir al inicio de Stylehub">
            <Image
              src="/brand/stylehub-app.png"
              alt=""
              width={32}
              height={32}
              loading="eager"
              className="size-8 rounded-lg"
            />
            <span className="text-[17px] font-medium tracking-[-0.02em] text-zinc-900">Stylehub</span>
          </Link>

          <nav className="flex items-center gap-4 sm:gap-6" aria-label="Navegación principal">
            <Link
              href="#capacidades"
              className="hidden text-sm text-zinc-600 transition-colors duration-150 hover:text-zinc-900 md:inline"
            >
              Plataforma
            </Link>
            <Link
              href="#estilos"
              className="hidden text-sm text-zinc-600 transition-colors duration-150 hover:text-zinc-900 md:inline"
            >
              Estilos
            </Link>
            <Link
              href="#negocios"
              className="hidden text-sm text-zinc-600 transition-colors duration-150 hover:text-zinc-900 md:inline"
            >
              Negocios
            </Link>
            <Link
              href="/iniciar-sesion"
              className="text-sm font-medium text-zinc-700 transition-colors duration-150 hover:text-zinc-900"
            >
              Iniciar sesión
            </Link>
            <Link
              href="/register"
              className="inline-flex h-9 items-center justify-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800 active:scale-[0.98]"
            >
              Crear cuenta
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero editorial asimétrico: texto sobre lino sereno + vista previa real del producto */}
      <section className="border-b border-zinc-900/8">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-12 lg:px-8 lg:py-24">
          <div className="enter-soft">
            <p className="inline-flex items-center gap-2 text-xs font-medium text-[#b45309]">
              <span className="size-1.5 rounded-full bg-[#b45309]" aria-hidden="true" />
              Reservas y operación para salones y barberías
            </p>

            <h1 className="mt-4 max-w-xl text-4xl font-medium leading-[1.06] tracking-[-0.03em] text-zinc-900 sm:text-5xl lg:text-[56px]">
              Agenda verificada para tu salón y tus citas en un solo lugar
            </h1>

            <p className="mt-5 max-w-lg text-base leading-7 text-zinc-600 sm:text-lg">
              Descubre sucursales aprobadas, consulta horarios reales por estilista y administra servicios, equipo y cobros sin hojas de cálculo.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/iniciar-sesion"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-zinc-900 px-5 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800 active:scale-[0.98]"
              >
                Reservar una cita
                <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
              </Link>
              <Link
                href="/register"
                className="inline-flex h-11 items-center justify-center rounded-lg border border-zinc-300 bg-white px-5 text-sm font-medium text-zinc-900 transition-colors duration-150 hover:bg-zinc-50"
              >
                Registrar mi negocio
              </Link>
            </div>
          </div>

          <div className="enter-soft">
            <LiveDashboardPanel />
          </div>
        </div>
      </section>

      {/* Capacidades concretas */}
      <section id="capacidades" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="max-w-xl">
          <p className="text-xs font-medium text-zinc-500">Operación diaria</p>
          <h2 className="mt-2 text-2xl font-medium tracking-[-0.02em] text-zinc-900 sm:text-3xl">
            Diseñado para la jornada real de un salón
          </h2>
          <p className="mt-2 text-sm leading-6 text-zinc-600">
            Cada flujo responde a las reglas de horario, verificación y seguimiento que exige un establecimiento activo.
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {capacidades.map((cap) => {
            const Icon = cap.icono;
            return (
              <article
                key={cap.titulo}
                className="rounded-xl border border-zinc-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)]"
              >
                <div className="flex items-center justify-between">
                  <span className="flex size-9 items-center justify-center rounded-lg border border-zinc-200/80 bg-zinc-50 text-zinc-700">
                    <Icon className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs text-zinc-500">{cap.etiqueta}</span>
                </div>
                <h3 className="mt-4 text-base font-medium text-zinc-900">{cap.titulo}</h3>
                <p className="mt-1.5 text-sm leading-6 text-zinc-600">{cap.descripcion}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Galería editorial curada */}
      <section id="estilos" className="mx-auto max-w-6xl px-4 py-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-zinc-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)] sm:p-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-medium text-[#b45309]">Referencias de servicio</p>
              <h2 className="mt-1 text-2xl font-medium tracking-[-0.02em] text-zinc-900 sm:text-3xl">
                Encuentra tu próximo estilo
              </h2>
            </div>
            <p className="text-sm text-zinc-500">Ideas visuales para tu siguiente cita</p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {estilos.map((item) => (
              <article
                key={item.nombre}
                className="overflow-hidden rounded-xl border border-zinc-200/80 bg-zinc-100"
              >
                <div className="relative h-56 w-full sm:h-64">
                  <Image
                    src={item.foto}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 25vw, 50vw"
                    className="object-cover"
                  />
                </div>
                <div className="border-t border-zinc-200/70 bg-white px-3.5 py-2.5">
                  <p className="text-sm font-medium text-zinc-900">{item.nombre}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Banda de arquitectura por roles */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-white sm:p-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-medium text-amber-400">Arquitectura por perfiles</p>
              <h2 className="mt-1 text-2xl font-medium tracking-[-0.02em] text-white sm:text-3xl">
                Un mismo sistema para clientes, salones y administración
              </h2>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <BellRing className="size-4 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
              <span>Recordatorios automáticos por correo</span>
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {rolesPlataforma.map((item) => (
              <div key={item.indice} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <p className="font-mono text-xs text-zinc-400 tabular-nums">{item.indice}</p>
                <p className="mt-2 text-base font-medium text-white">{item.rol}</p>
                <p className="mt-1.5 text-xs leading-5 text-zinc-300">{item.resumen}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Tarjetas para negocios */}
      <section id="negocios" className="mx-auto max-w-6xl px-4 pb-20 pt-4 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-2">
          <article className="overflow-hidden rounded-2xl border border-zinc-200/85 bg-white shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
            <div className="flex min-h-64 flex-col sm:flex-row">
              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <p className="text-xs font-medium text-[#b45309]">Para salones y barberías</p>
                  <h3 className="mt-2 text-2xl font-medium leading-tight tracking-[-0.02em] text-zinc-900">
                    Publica tus sucursales y abre tu agenda en Stylehub
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-zinc-600">
                    Registra tu horario semanal, asigna servicios por estilista y recibe reservas confirmadas.
                  </p>
                </div>
                <Link
                  href="/register"
                  className="mt-6 inline-flex h-10 w-fit items-center gap-2 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
                >
                  Conócenos
                  <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
                </Link>
              </div>
              <div className="relative h-48 w-full sm:h-auto sm:w-[42%]">
                <Image src="/estilos/negocio.jpg" alt="" fill sizes="(min-width: 640px) 40vw, 100vw" className="object-cover" />
              </div>
            </div>
          </article>

          <article className="overflow-hidden rounded-2xl border border-zinc-200/85 bg-white shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
            <div className="flex min-h-64 flex-col sm:flex-row">
              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <p className="text-xs font-medium text-zinc-500">Operación y equipo</p>
                  <h3 className="mt-2 text-2xl font-medium leading-tight tracking-[-0.02em] text-zinc-900">
                    Coordina estilistas, ausencias y cierres de cita
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-zinc-600">
                    Reprograma en segundos, consulta tus ingresos del mes y administra tus liquidaciones SPEI.
                  </p>
                </div>
                <Link
                  href="/register"
                  className="mt-6 inline-flex h-10 w-fit items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-900 transition-colors duration-150 hover:bg-zinc-50"
                >
                  Más información
                  <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
                </Link>
              </div>
              <div className="relative h-48 w-full sm:h-auto sm:w-[42%]">
                <Image src="/estilos/negocio-equipo.jpg" alt="" fill sizes="(min-width: 640px) 40vw, 100vw" className="object-cover" />
              </div>
            </div>
          </article>
        </div>
      </section>

      <footer className="border-t border-zinc-900/8 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 border-b border-zinc-200/80 pb-8 md:grid-cols-[1.4fr_0.7fr_0.9fr]">
            <div>
              <Link href="/" className="inline-flex items-center gap-2.5" aria-label="Ir al inicio de Stylehub">
                <Image src="/brand/stylehub-sh.png" alt="" width={32} height={32} className="size-8 rounded-lg" />
                <span className="text-base font-medium tracking-[-0.02em] text-zinc-900">Stylehub</span>
              </Link>
              <p className="mt-3 max-w-sm text-sm leading-6 text-zinc-500">
                Reservas en línea y gestión operativa para salones de belleza y barberías en México.
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-zinc-900">Plataforma</p>
              <nav className="mt-3 flex flex-col gap-2.5 text-sm text-zinc-600" aria-label="Navegación del pie">
                <Link href="/" className="transition-colors duration-150 hover:text-zinc-900">Inicio</Link>
                <Link href="/iniciar-sesion" className="transition-colors duration-150 hover:text-zinc-900">Iniciar sesión</Link>
                <Link href="/register" className="transition-colors duration-150 hover:text-zinc-900">Crear cuenta</Link>
                <Link href="/terms-of-service" className="transition-colors duration-150 hover:text-zinc-900">Términos de servicio</Link>
                <Link href="/privacy-policy" className="transition-colors duration-150 hover:text-zinc-900">Política de privacidad</Link>
              </nav>
            </div>

            <div>
              <p className="text-xs font-medium text-zinc-900">Empieza hoy</p>
              <p className="mt-3 text-sm leading-6 text-zinc-500">
                Crea una cuenta de cliente para agendar o registra tu negocio para administrar tus sucursales.
              </p>
              <Link
                href="/register"
                className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
              >
                Crear cuenta
                <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-6 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
            <p>&copy; {new Date().getFullYear()} Stylehub. Todos los derechos reservados.</p>
            <p className="font-mono text-zinc-400">Hora de referencia: América / Ciudad de México</p>
          </div>
        </div>
      </footer>

      <AuraSinSesion />
    </main>
  );
}
