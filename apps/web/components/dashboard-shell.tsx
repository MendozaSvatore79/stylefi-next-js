"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronRight, Home, LogOut, Menu, X, type LucideIcon } from "lucide-react";

import { useCerrarSesion, useSesion } from "@/lib/sesion-cliente";
import { useLanguage } from "@/lib/language-context";
import { rutaActiva } from "@/lib/ruta-activa";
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

export type ElementoMenuPanel = {
  href: string;
  labelKey: string;
  icon: LucideIcon;
};

type PropsDashboardShell = {
  pathname: string;
  subtitleKey: string;
  menuItems: ElementoMenuPanel[];
  tipTitleKey: string;
  tipBodyKey: string;
  panelName: { es: string; en: string };
  children: ReactNode;
};

const TEXTOS_MARCO = {
  es: {
    abrirMenu: "Abrir menú",
    cerrarMenu: "Cerrar menú",
    menuUsuario: "Abrir menú de usuario",
    usuario: "Usuario",
    correoYContrasena: "Correo y contraseña",
    navegacion: "Navegación",
    cerrando: "Cerrando...",
    cerrarSesionTitulo: "¿Cerrar sesión?",
    cerrarSesionDesc: (panel: string) => `Vas a salir del ${panel}. ¿Deseas continuar?`,
    cancelar: "Cancelar",
    accionCancelada: "Acción cancelada",
    sesionActiva: "Tu sesión sigue activa.",
    cerrandoSesion: "Cerrando sesión",
    redirigiendo: "Redirigiendo al inicio de sesión...",
    confirmarCerrar: "Cerrar sesión",
  },
  en: {
    abrirMenu: "Open menu",
    cerrarMenu: "Close menu",
    menuUsuario: "Open user menu",
    usuario: "User",
    correoYContrasena: "Email and password",
    navegacion: "Navigation",
    cerrando: "Signing out...",
    cerrarSesionTitulo: "Sign out?",
    cerrarSesionDesc: (panel: string) => `You are about to leave the ${panel}. Do you want to continue?`,
    cancelar: "Cancel",
    accionCancelada: "Action cancelled",
    sesionActiva: "Your session remains active.",
    cerrandoSesion: "Signing out",
    redirigiendo: "Redirecting to sign in...",
    confirmarCerrar: "Sign out",
  },
} as const;

/**
 * Marco compartido de los paneles de Cliente y Negocio.
 * Sigue la guía Unslop: sidebar de 256px en neutro silencioso, filas de 36px, iconos Lucide 16px trazo 1.5,
 * marca oficial de Stylehub y soporte bilingüe completo.
 */
export default function DashboardShell({
  pathname,
  subtitleKey,
  menuItems,
  tipTitleKey,
  tipBodyKey,
  panelName,
  children,
}: PropsDashboardShell) {
  const { data: session } = useSesion();
  const cerrarSesion = useCerrarSesion();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  // Ruta en la que se abrió el menú del avatar: al navegar a otra queda cerrado sin efecto extra
  const [menuAbiertoEn, setMenuAbiertoEn] = useState<string | null>(null);
  const avatarMenuOpen = menuAbiertoEn === pathname;
  const avatarMenuRef = useRef<HTMLDivElement | null>(null);
  const { language, t } = useLanguage();
  const { showToast } = useToast();
  const copy = TEXTOS_MARCO[language];

  const activeItem = useMemo(
    () => menuItems.find((item) => rutaActiva(pathname, item.href, menuItems[0].href)) ?? menuItems[0],
    [menuItems, pathname],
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

  const isGoogleLogin = session?.user?.authProvider === "google";
  const avatarImage = isGoogleLogin ? session?.user?.image : null;
  const userDisplayName = session?.user?.name || session?.user?.email || copy.usuario;
  const userInitials = useMemo(() => {
    const base = session?.user?.name || session?.user?.email || "U";
    const parts = base.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return base.slice(0, 2).toUpperCase();
  }, [session?.user?.name, session?.user?.email]);

  return (
    <main className="min-h-screen bg-[#fafafa] text-zinc-900">
      <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[256px_1fr]">
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-40 w-64 border-r border-zinc-200/85 bg-[#f5f5f4] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] lg:static lg:translate-x-0",
            sidebarOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex h-full flex-col">
            <div className="flex h-14 items-center justify-between border-b border-zinc-200/80 px-4">
              <Link href="/" className="flex items-center gap-2.5 focus-visible:outline-none">
                <Image
                  src="/brand/stylehub-sh.png"
                  alt="Stylehub"
                  width={28}
                  height={28}
                  className="size-7 rounded-md"
                />
                <div className="min-w-0 leading-tight">
                  <p className="text-[15px] font-medium tracking-[-0.02em] text-zinc-900">{t("app.brand")}</p>
                  <p className="truncate text-[11px] text-zinc-500">{t(subtitleKey)}</p>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label={copy.cerrarMenu}
                className="inline-flex size-8 items-center justify-center rounded-lg text-zinc-500 transition-colors duration-150 hover:bg-zinc-200/60 hover:text-zinc-900 lg:hidden"
              >
                <X className="size-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-5">
              <p className="mb-2 px-2.5 text-xs font-medium text-zinc-500">{copy.navegacion}</p>
              <nav className="space-y-1">
                {menuItems.map((item) => {
                  const active = rutaActiva(pathname, item.href, menuItems[0].href);
                  const ItemIcon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={cn(
                        "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium transition-colors duration-150",
                        active
                          ? "bg-zinc-900 text-white"
                          : "text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900",
                      )}
                    >
                      <ItemIcon
                        className={cn("size-4 shrink-0", active ? "text-white" : "text-zinc-500")}
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <span className="truncate">{t(item.labelKey)}</span>
                      {active ? <ChevronRight className="ml-auto size-3.5 shrink-0 text-zinc-300" strokeWidth={1.5} aria-hidden="true" /> : null}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="border-t border-zinc-200/80 p-3">
              <div className="rounded-xl border border-zinc-200/80 bg-white p-3.5">
                <p className="text-xs font-medium text-zinc-900">{t(tipTitleKey)}</p>
                <p className="mt-1 text-xs leading-5 text-zinc-500">{t(tipBodyKey)}</p>
              </div>
            </div>
          </div>
        </aside>

        {sidebarOpen ? (
          <div
            className="fixed inset-0 z-30 bg-zinc-950/30 backdrop-blur-[2px] lg:hidden"
            onClick={() => setSidebarOpen(false)}
            role="presentation"
          />
        ) : null}

        <div className="flex min-w-0 min-h-screen flex-col">
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-zinc-200/80 bg-white/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen((open) => !open)}
                className="inline-flex size-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors duration-150 hover:bg-zinc-50 lg:hidden"
                aria-label={copy.abrirMenu}
              >
                <Menu className="size-4" strokeWidth={1.5} />
              </button>
              <div className="flex min-w-0 items-center gap-2 text-sm">
                <span className="hidden text-zinc-400 sm:inline">{t("nav.dashboard")}</span>
                <span className="hidden text-zinc-300 sm:inline">/</span>
                <h1 className="truncate font-medium text-zinc-900">{t(activeItem.labelKey)}</h1>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <SelectorIdioma />

              <div className="relative" ref={avatarMenuRef}>
                <button
                  type="button"
                  onClick={() => setMenuAbiertoEn((abiertoEn) => (abiertoEn === pathname ? null : pathname))}
                  className="inline-flex size-9 items-center justify-center overflow-hidden rounded-full border border-zinc-200 bg-zinc-100 text-xs font-medium text-zinc-800 transition-colors duration-150 hover:border-zinc-300"
                  aria-label={copy.menuUsuario}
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
                      <p className="text-xs text-zinc-500">{isGoogleLogin ? "Google" : copy.correoYContrasena}</p>
                    </div>

                    <Link
                      href="/"
                      onClick={() => setMenuAbiertoEn(null)}
                      className="mt-1 flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm text-zinc-700 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900"
                      role="menuitem"
                    >
                      <Home className="size-4 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
                      <span>{t("nav.home")}</span>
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
                      <span>{loggingOut ? copy.cerrando : t("nav.logout")}</span>
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </header>

          <AlertDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{copy.cerrarSesionTitulo}</AlertDialogTitle>
                <AlertDialogDescription>{copy.cerrarSesionDesc(panelName[language])}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel
                  onClick={() => {
                    showToast({
                      type: "info",
                      title: copy.accionCancelada,
                      message: copy.sesionActiva,
                    });
                  }}
                >
                  {copy.cancelar}
                </AlertDialogCancel>
                <AlertDialogAction
                  disabled={loggingOut}
                  onClick={async () => {
                    try {
                      setLoggingOut(true);
                      showToast({
                        type: "success",
                        title: copy.cerrandoSesion,
                        message: copy.redirigiendo,
                      });
                      await cerrarSesion("/iniciar-sesion");
                    } finally {
                      setLoggingOut(false);
                    }
                  }}
                >
                  {loggingOut ? copy.cerrando : copy.confirmarCerrar}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <section className="relative mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </section>
        </div>
      </div>
    </main>
  );
}
