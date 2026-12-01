"use client";

import { useEffect, useMemo, useState } from "react";
import { Activity, CheckCircle2, Clock, Wrench } from "lucide-react";

import { api } from "@/lib/api";

type ModuleStatus = "online" | "degraded" | "offline";

type LiveDashboardModule = {
  key: string;
  title: string;
  description: string;
  isMaintenance: boolean;
  status: ModuleStatus;
};

/**
 * Versión pública del panel (decisión de producto): solo si cada módulo está en línea o en mantenimiento, sin
 * cifras del negocio ni actividad semanal. Las cifras quedan para el panel del admin.
 */
type LiveDashboardPayload = {
  overallStatus: ModuleStatus;
  isMaintenanceMode: boolean;
  modules: LiveDashboardModule[];
};

const fallbackDashboard: LiveDashboardPayload = {
  overallStatus: "offline",
  isMaintenanceMode: false,
  modules: [],
};

const etiquetaDeModulo = (module: LiveDashboardModule) =>
  module.isMaintenance
    ? { texto: "Mantenimiento", clase: "border-amber-200 bg-amber-50 text-amber-800", dot: "bg-amber-600" }
    : { texto: "En línea", clase: "border-emerald-200 bg-emerald-50 text-emerald-800", dot: "bg-emerald-600" };

const statusStyles: Record<ModuleStatus, { label: string; badge: string; dot: string }> = {
  online: {
    label: "Operativo",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-800",
    dot: "bg-emerald-600",
  },
  degraded: {
    label: "Parcial",
    badge: "border-amber-200 bg-amber-50 text-amber-800",
    dot: "bg-amber-600",
  },
  offline: {
    label: "Sin conexión",
    badge: "border-zinc-200 bg-zinc-100 text-zinc-700",
    dot: "bg-zinc-400",
  },
};

/**
 * Los 4 módulos que caben en la portada. Decisión de producto: los que están en mantenimiento van primero, para que
 * siempre se vean (antes quedaban al final y fuera de los 4; solo los contaba el contador). El resto conserva su orden.
 */
export function modulosDeLaPortada<T extends { isMaintenance: boolean }>(modulos: T[]): T[] {
  return [...modulos].sort((a, b) => Number(b.isMaintenance) - Number(a.isMaintenance)).slice(0, 4);
}

const BLOQUES_HORARIO_DEMO = [
  { hora: "10:00", servicio: "Corte clásico · 45 min", estado: "reservado" as const },
  { hora: "11:00", servicio: "Barba y perfilado · 30 min", estado: "activo" as const },
  { hora: "11:45", servicio: "Disponible", estado: "libre" as const },
  { hora: "12:30", servicio: "Fade y lavado · 45 min", estado: "reservado" as const },
];

export function LiveDashboardPanel() {
  const [dashboard, setDashboard] = useState<LiveDashboardPayload>(fallbackDashboard);

  useEffect(() => {
    const controller = new AbortController();

    const loadDashboard = async () => {
      try {
        const response = await api("/api/live-dashboard", {
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) return;

        const payload = (await response.json()) as LiveDashboardPayload;
        setDashboard(payload);
      } catch {
        setDashboard(fallbackDashboard);
      }
    };

    void loadDashboard();
    return () => controller.abort();
  }, []);

  const activeStatus = useMemo(() => statusStyles[dashboard.overallStatus], [dashboard.overallStatus]);
  const statusText = dashboard.isMaintenanceMode ? "En mantenimiento" : activeStatus.label;
  const statusBadgeClassName = dashboard.isMaintenanceMode
    ? "border-amber-200 bg-amber-50 text-amber-800"
    : activeStatus.badge;
  const statusDotClassName = dashboard.isMaintenanceMode ? "bg-amber-600" : activeStatus.dot;
  const activeModulesCount = dashboard.modules.length;
  const maintenanceModulesCount = dashboard.modules.filter((item) => item.isMaintenance).length;
  const onlineModulesCount = dashboard.modules.filter((item) => !item.isMaintenance && item.status === "online").length;
  const statsModules = modulosDeLaPortada(dashboard.modules);

  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-[0_8px_28px_rgba(24,24,27,0.06)]">
      {/* Vista previa de agenda con el detalle firma: bloques horarios en Geist Mono */}
      <div className="border-b border-zinc-200/80 bg-[#fafaf9] px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="size-4 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
            <p className="text-sm font-medium text-zinc-900">Agenda del día · Hora de México</p>
          </div>
          <span className="font-mono text-xs text-zinc-500 tabular-nums">15 min / bloque</span>
        </div>

        <div className="mt-3 divide-y divide-zinc-200/70 rounded-xl border border-zinc-200/80 bg-white">
          {BLOQUES_HORARIO_DEMO.map((bloque) => (
            <div
              key={bloque.hora}
              className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm ${
                bloque.estado === "activo" ? "border-l-2 border-l-[#b45309] bg-amber-50/40" : ""
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-12 shrink-0 font-mono text-xs font-medium text-zinc-900 tabular-nums">
                  {bloque.hora}
                </span>
                <span className={`truncate text-xs sm:text-sm ${bloque.estado === "libre" ? "text-zinc-400" : "text-zinc-800"}`}>
                  {bloque.servicio}
                </span>
              </div>
              <span
                className={`shrink-0 rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${
                  bloque.estado === "activo"
                    ? "border-amber-200 bg-amber-50 text-[#92400e]"
                    : bloque.estado === "libre"
                      ? "border-zinc-200 bg-zinc-50 text-zinc-600"
                      : "border-emerald-200/80 bg-emerald-50 text-emerald-800"
                }`}
              >
                {bloque.estado === "activo" ? "Siguiente" : bloque.estado === "libre" ? "Libre" : "Confirmada"}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Estado real en vivo de los módulos de la plataforma */}
      <div className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="size-4 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
            <p className="text-sm font-medium text-zinc-900">Estado de la plataforma</p>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${statusBadgeClassName}`}>
            <span className={`size-1.5 rounded-full ${statusDotClassName}`} aria-hidden="true" />
            {statusText}
          </span>
        </div>

        <p className="mt-1 font-mono text-xs text-zinc-500 tabular-nums">
          {onlineModulesCount}/{activeModulesCount} en línea · {maintenanceModulesCount} en mantenimiento
        </p>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {statsModules.map((item) => {
            const estado = etiquetaDeModulo(item);
            return (
              <article
                key={`${item.key}-stat`}
                className="rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-zinc-900">{item.title}</p>
                  <span className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${estado.clase}`}>
                    {item.isMaintenance ? (
                      <Wrench className="size-3" strokeWidth={1.5} aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="size-3" strokeWidth={1.5} aria-hidden="true" />
                    )}
                    {estado.texto}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-5 text-zinc-500">{item.description}</p>
              </article>
            );
          })}

          {statsModules.length === 0 ? (
            <article className="rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4 sm:col-span-2">
              <p className="text-sm font-medium text-zinc-900">
                {dashboard.isMaintenanceMode ? "Modo mantenimiento activo" : "Estado disponible al conectar"}
              </p>
              <p className="mt-1 text-xs leading-5 text-zinc-500">
                {dashboard.isMaintenanceMode
                  ? "Los módulos públicos están temporalmente en mantenimiento desde administración."
                  : "Los módulos activos de Stylehub aparecerán aquí en tiempo real."}
              </p>
            </article>
          ) : null}
        </div>
      </div>
    </div>
  );
}
