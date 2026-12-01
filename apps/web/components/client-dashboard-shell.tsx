"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { CalendarCheck2, LayoutDashboard, Settings2, Store, WalletCards } from "lucide-react";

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
  { href: "/dashboard/cliente", labelKey: "nav.dashboard.client", icon: LayoutDashboard },
  { href: "/dashboard/cliente/salones", labelKey: "nav.salons", icon: Store },
  { href: "/dashboard/cliente/citas", labelKey: "nav.appointments", icon: CalendarCheck2 },
  { href: "/dashboard/cliente/pagos", labelKey: "nav.payments", icon: WalletCards },
  { href: "/dashboard/cliente/configuracion", labelKey: "nav.settings", icon: Settings2 },
];

export default function ClientDashboardShell({ children }: { children: ReactNode }) {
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
      subtitleKey="app.subtitle.client"
      menuItems={MENU_ITEMS}
      tipTitleKey="tip.client.title"
      tipBodyKey="tip.client.body"
      panelName={{ es: "panel de cliente", en: "client panel" }}
    >
      {isBlocked ? (
        <AvisoModulo titulo={moduleAccess?.module?.title} razon={moduleAccess?.reason ?? null} />
      ) : (
        children
      )}
    </DashboardShell>
  );
}
