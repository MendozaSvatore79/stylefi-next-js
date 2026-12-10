"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Building2,
  CalendarClock,
  ChevronRight,
  ClipboardList,
  Home,
  Landmark,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Settings2,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";

import { useCerrarSesion, useSesion } from "@/lib/sesion-cliente";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { SelectorIdioma } from "@/components/ui/estado-interfaz";
import { useToast } from "@/components/toast";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/language-context";
import { pestanaAdmin, rutaDePestana, type PestanaAdmin } from "@/lib/pestanas-admin";
import { rutaActiva } from "@/lib/ruta-activa";

type AdminDashboardShellProps = {
  children: ReactNode;
};

type Texto = { es: string; en: string };

type NavItem = {
  href: string;
  label: Texto;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  /** Pestaña de la página principal que abre; sin ella, el elemento es una ruta propia (Negocios, Citas, Soporte). */
  pestana?: PestanaAdmin;
};

const deLaPestana = (pestana: PestanaAdmin, label: Texto, icon: NavItem["icon"]): NavItem => ({
  href: rutaDePestana(pestana),
  label,
  icon,
  pestana,
});

const navItems: NavItem[] = [
  deLaPestana("resumen", { es: "Resumen", en: "Overview" }, LayoutDashboard),
  deLaPestana("verificaciones", { es: "Verificaciones", en: "Verifications" }, ShieldCheck),
  { href: "/dashboard/admin/negocios", label: { es: "Negocios", en: "Businesses" }, icon: Building2 },
  { href: "/dashboard/admin/citas", label: { es: "Citas", en: "Appointments" }, icon: CalendarClock },
  { href: "/dashboard/admin/finanzas", label: { es: "Finanzas", en: "Finance" }, icon: Landmark },
  deLaPestana("modulos", { es: "Módulos", en: "Modules" }, Settings2),
  deLaPestana("usuarios", { es: "Usuarios", en: "Users" }, Users),
  deLaPestana("auditoria", { es: "Auditoría", en: "Audit log" }, ClipboardList),
  { href: "/dashboard/admin/soporte", label: { es: "Soporte AURA", en: "AURA support" }, icon: LifeBuoy },
];

const TEXTOS = {
  centro: { es: "Administración", en: "Administration" },
  navegacion: { es: "Navegación", en: "Navigation" },
  cerrarMenu: { es: "Cerrar menú", en: "Close menu" },
  abrirMenu: { es: "Abrir menú", en: "Open menu" },
  modoAdmin: { es: "Acceso restringido", en: "Restricted access" },
  controlTotal: {
    es: "Gestión de verificaciones, módulos, usuarios y soporte.",
    en: "Verifications, modules, users, and support operations.",
  },
  administracion: { es: "Administración", en: "Administration" },
  menuUsuario: { es: "Abrir menú de usuario", en: "Open user menu" },
  administrador: { es: "Administrador", en: "Administrator" },
  correoYContrasena: { es: "Correo y contraseña", en: "Email and password" },
  irAlSitio: { es: "Ir al sitio", en: "Back to site" },
  cerrando: { es: "Cerrando...", en: "Signing out..." },
  cerrarSesion: { es: "Cerrar sesión", en: "Sign out" },
  preguntaCerrar: { es: "¿Cerrar sesión?", en: "Sign out?" },
  avisoCerrar: {
    es: "Vas a salir del panel administrativo. ¿Deseas continuar?",
    en: "You are about to leave the admin panel. Do you want to continue?",
  },
  cancelar: { es: "Cancelar", en: "Cancel" },
  accionCancelada: { es: "Acción cancelada", en: "Action cancelled" },
  seguisteConSesion: { es: "Tu sesión sigue activa.", en: "Your session remains active." },
  cerrandoSesion: { es: "Cerrando sesión", en: "Signing out" },
  redirigiendo: { es: "Redirigiendo al inicio de sesión...", en: "Redirecting to sign in..." },
  siCerrar: { es: "Cerrar sesión", en: "Sign out" },
} satisfies Record<string, Texto>;

export default function AdminDashboardShell({ children }: AdminDashboardShellProps) {
  const pathname = usePathname();
  const pestanaActual = pestanaAdmin(useSearchParams().get("pestana"));
  const { language } = useLanguage();
  const { data: session } = useSesion();
  const cerrarSesion = useCerrarSesion();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [menuAbiertoEn, setMenuAbiertoEn] = useState<string | null>(null);
  const avatarMenuOpen = menuAbiertoEn === pathname;
  const avatarMenuRef = useRef<HTMLDivElement | null>(null);
  const { showToast } = useToast();

  const activePath = useMemo(() => pathname, [pathname]);
  const authProvider = session?.user?.authProvider;
  const isGoogleLogin = authProvider === "google";
  const avatarImage = isGoogleLogin ? session?.user?.image : null;
  const userDisplayName = session?.user?.name || session?.user?.email || TEXTOS.administrador[language];
  const userInitials = useMemo(() => {
    const base = session?.user?.name || session?.user?.email || "A";
    const parts = base.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return base.slice(0, 2).toUpperCase();
  }, [session?.user?.name, session?.user?.email]);

  const activeNav = useMemo(
    () =>
      navItems.find((item) =>
        item.pestana
          ? activePath === "/dashboard/admin" && pestanaActual === item.pestana
          : rutaActiva(activePath, item.href, "/dashboard/admin"),
      ) ?? navItems[0],
    [activePath, pestanaActual],
  );

  useEffect(() => {
    if (!avatarMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (avatarMenuRef.current && !avatarMenuRef.current.contains(event.target as Node)) {
        setMenuAbiertoEn(null);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuAbiertoEn(null);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [avatarMenuOpen]);

  return (
    <main className="min-h-screen bg-[#fafafa] text-zinc-900">
      <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[256px_1fr]">
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-50 w-64 border-r border-zinc-200/85 bg-[#f5f5f4] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] lg:static lg:z-auto lg:translate-x-0",
            sidebarOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex h-full flex-col">
            <div className="flex h-14 items-center justify-between border-b border-zinc-200/80 px-4">
              <Link href="/dashboard/admin" className="inline-flex items-center gap-2.5">
                <Image
                  src="/brand/stylehub-sh.png"
                  alt="Stylehub"
                  width={28}
                  height={28}
                  className="size-7 rounded-md"
                />
                <div className="leading-tight">
                  <p className="text-[15px] font-medium tracking-[-0.02em] text-zinc-900">Stylehub</p>
                  <p className="text-[11px] text-zinc-500">{TEXTOS.centro[language]}</p>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="inline-flex size-8 items-center justify-center rounded-lg text-zinc-500 transition-colors duration-150 hover:bg-zinc-200/60 hover:text-zinc-900 lg:hidden"
                aria-label={TEXTOS.cerrarMenu[language]}
              >
                <X className="size-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-5">
              <p className="mb-2 px-2.5 text-xs font-medium text-zinc-500">{TEXTOS.navegacion[language]}</p>
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.pestana
                    ? activePath === "/dashboard/admin" && pestanaActual === item.pestana
                    : rutaActiva(activePath, item.href, "/dashboard/admin");

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={cn(
                        "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium transition-colors duration-150",
                        isActive ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900",
                      )}
                    >
                      <Icon className={cn("size-4 shrink-0", isActive ? "text-white" : "text-zinc-500")} strokeWidth={1.5} />
                      <span className="truncate">{item.label[language]}</span>
                      {isActive ? <ChevronRight className="ml-auto size-4 text-white" /> : null}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="border-t border-zinc-200/80 p-3">
              <div className="rounded-xl border border-zinc-200/80 bg-white p-3.5">
                <p className="text-xs font-medium text-zinc-900">{TEXTOS.modoAdmin[language]}</p>
                <p className="mt-1 text-xs leading-5 text-zinc-500">{TEXTOS.controlTotal[language]}</p>
              </div>
            </div>
          </div>
        </aside>

        {sidebarOpen ? (
          <div
            role="presentation"
            className="fixed inset-0 z-40 bg-zinc-950/30 backdrop-blur-[2px] lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        ) : null}

        <section className="flex min-w-0 min-h-screen flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-zinc-200/80 bg-white/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                className="inline-flex size-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors duration-150 hover:bg-zinc-50 lg:hidden"
                onClick={() => setSidebarOpen(true)} aria-label={TEXTOS.abrirMenu[language]}>
                <Menu className="size-4" strokeWidth={1.5} />
              </button>
              <div className="flex min-w-0 items-center gap-2 text-sm">
                <span className="hidden text-zinc-400 sm:inline">{TEXTOS.administracion[language]}</span>
                <span className="hidden text-zinc-300 sm:inline">/</span>
                <span className="truncate font-medium text-zinc-900">{activeNav.label[language]}</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <SelectorIdioma />

              <div className="relative" ref={avatarMenuRef}>
                <button
                  type="button"
                  onClick={() => setMenuAbiertoEn((abiertoEn) => (abiertoEn === pathname ? null : pathname))}
                  className="inline-flex size-9 items-center justify-center overflow-hidden rounded-full border border-zinc-200 bg-zinc-100 text-xs font-medium text-zinc-800 transition-colors duration-150 hover:border-zinc-300"
                  aria-label={TEXTOS.menuUsuario[language]}
                  aria-haspopup="menu"
                  aria-expanded={avatarMenuOpen}
                >
                  {avatarImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={avatarImage} alt={userDisplayName} className="size-full object-cover" />
                  ) : (
                    <span>{userInitials}</span>
                  )}
                </button>

                {avatarMenuOpen ? (
                  <div
                    className="enter-soft absolute right-0 top-11 z-50 w-56 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-[0_8px_24px_rgba(24,24,27,0.08)]"
                    role="menu"
                  >
                    <div className="border-b border-zinc-200/80 px-2.5 py-2">
                      <p className="truncate text-sm font-medium text-zinc-900">{userDisplayName}</p>
                      <p className="text-xs text-zinc-500">{isGoogleLogin ? "Google" : TEXTOS.correoYContrasena[language]}</p>
                    </div>

                    <Link
                      href="/"
                      onClick={() => setMenuAbiertoEn(null)}
                      className="mt-1 flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm text-zinc-700 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900"
                      role="menuitem"
                    >
                      <Home className="size-4 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
                      <span>{TEXTOS.irAlSitio[language]}</span>
                    </Link>
                    <button
                      type="button"
                      disabled={loggingOut}
                      onClick={() => {
                        setMenuAbiertoEn(null);
                        setLogoutDialogOpen(true);
                      }}
                      className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm text-red-700 transition-colors duration-150 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                      role="menuitem"
                    >
                      <LogOut className="size-4 text-red-600" strokeWidth={1.5} aria-hidden="true" />
                      <span>{loggingOut ? TEXTOS.cerrando[language] : TEXTOS.cerrarSesion[language]}</span>
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </header>

          <AlertDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{TEXTOS.preguntaCerrar[language]}</AlertDialogTitle>
                <AlertDialogDescription>{TEXTOS.avisoCerrar[language]}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel
                  onClick={() => {
                    showToast({
                      type: "info",
                      title: TEXTOS.accionCancelada[language],
                      message: TEXTOS.seguisteConSesion[language],
                    });
                  }}
                >
                  {TEXTOS.cancelar[language]}
                </AlertDialogCancel>
                <AlertDialogAction
                  disabled={loggingOut}
                  onClick={async () => {
                    try {
                      setLoggingOut(true);
                      showToast({
                        type: "success",
                        title: TEXTOS.cerrandoSesion[language],
                        message: TEXTOS.redirigiendo[language],
                      });
                      await cerrarSesion("/iniciar-sesion");
                    } finally {
                      setLoggingOut(false);
                    }
                  }}
                >
                  {loggingOut ? TEXTOS.cerrando[language] : TEXTOS.siCerrar[language]}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</div>
        </section>
      </div>
    </main>
  );
}
