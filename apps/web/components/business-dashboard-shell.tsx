"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { BarChart3, Building2, CalendarClock, Landmark, Scissors, Settings2, Users } from "lucide-react";

import AvisoModulo from "@/components/aviso-modulo";
import DashboardShell, { type ElementoMenuPanel } from "@/components/dashboard-shell";
import { api } from "@/lib/api";

type ModuleAccessResponse = {
  module: {
    key: string;
    title: string;
    isEnabled: boolean;
    isMaintenance: boolean;
  } | null;
  blocked: boolean;
  reason: "disabled" | "maintenance" | null;
};

const MENU_ITEMS: ElementoMenuPanel[] = [
  { href: "/dashboard/negocio", labelKey: "nav.dashboard.business", icon: BarChart3 },
  { href: "/dashboard/negocio/sucursales", labelKey: "nav.branches", icon: Building2 },
  { href: "/dashboard/negocio/servicios", labelKey: "nav.services", icon: Scissors },
  { href: "/dashboard/negocio/estilistas", labelKey: "nav.stylists", icon: Users },
  { href: "/dashboard/negocio/citas", labelKey: "nav.appointments", icon: CalendarClock },
  { href: "/dashboard/negocio/pagos", labelKey: "nav.payments", icon: Landmark },
  { href: "/dashboard/negocio/configuracion", labelKey: "nav.profile", icon: Settings2 },
];

export default function BusinessDashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [moduleAccess, setModuleAccess] = useState<ModuleAccessResponse | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    const loadModuleAccess = async () => {
      try {
        const response = await api(`/api/live-dashboard/module-access?pathname=${encodeURIComponent(pathname)}`, {
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) return;

        const payload = (await response.json()) as ModuleAccessResponse;
        setModuleAccess(payload);
      } catch {
        setModuleAccess(null);
      }
    };

    void loadModuleAccess();

    return () => controller.abort();
  }, [pathname]);

  const isBlocked = moduleAccess?.blocked ?? false;

  return (
    <DashboardShell
      pathname={pathname}
      subtitleKey="app.subtitle.business"
      menuItems={MENU_ITEMS}
      tipTitleKey="tip.business.title"
      tipBodyKey="tip.business.body"
      panelName={{ es: "panel de negocio", en: "business panel" }}
    >
      {isBlocked ? (
        <AvisoModulo titulo={moduleAccess?.module?.title} razon={moduleAccess?.reason ?? null} />
      ) : (
        children
      )}
    </DashboardShell>
  );
}
