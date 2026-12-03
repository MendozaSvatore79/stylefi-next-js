"use client";

import { Search, SlidersHorizontal } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, SkeletonBlock } from "@/components/ui/estado-interfaz";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export type ModuleStatus = "online" | "degraded" | "offline";

export type AdminLiveModule = {
  key: string;
  title: string;
  description: string;
  status: ModuleStatus;
  primaryStat: string;
  secondaryStat: string;
  isEnabled: boolean;
  isMaintenance: boolean;
  pathPrefix: string | null;
};

type ModulosTabProps = {
  modules: AdminLiveModule[];
  query: string;
  onQueryChange: (value: string) => void;
  loading: boolean;
  savingKey: string | null;
  idioma: "es" | "en";
  onRequestChange: (
    module: AdminLiveModule,
    updates: { isEnabled?: boolean; isMaintenance?: boolean },
    actionLabel: string,
  ) => void;
};

const statusVariantByModuleStatus: Record<ModuleStatus, "success" | "warning" | "danger"> = {
  online: "success",
  degraded: "warning",
  offline: "danger",
};

export function etiquetaEstadoModulo(status: ModuleStatus, idioma: "es" | "en"): string {
  if (status === "online") return idioma === "en" ? "Online" : "En línea";
  if (status === "degraded") return idioma === "en" ? "Degraded" : "Degradado";
  return idioma === "en" ? "Offline" : "Fuera de línea";
}

export default function ModulosTab({
  modules,
  query,
  onQueryChange,
  loading,
  savingKey,
  idioma,
  onRequestChange,
}: ModulosTabProps) {
  const en = idioma === "en";

  return (
    <Card>
      <CardHeader>
        <CardTitle>{en ? "Official module governance" : "Gobierno de módulos oficiales"}</CardTitle>
        <CardDescription>
          {en
            ? "Enable, disable, or place each system module into maintenance mode."
            : "Activa, desactiva o manda a mantenimiento cada módulo del sistema."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" strokeWidth={1.5} />
          <Input
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={
              en ? "Search module by name, route or metric" : "Buscar módulo por nombre, ruta o métrica"
            }
            className="pl-9"
          />
        </div>

        {loading && modules.length === 0 ? (
          <div className="space-y-2.5">
            <SkeletonBlock className="h-12 w-full" />
            <SkeletonBlock className="h-12 w-full" />
            <SkeletonBlock className="h-12 w-full" />
          </div>
        ) : modules.length === 0 ? (
          <EmptyState
            icon={SlidersHorizontal}
            title={en ? "No matching modules" : "Sin módulos coincidentes"}
            description={
              en
                ? "No modules match the current search filter."
                : "No hay módulos para el filtro actual."
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{en ? "Module" : "Módulo"}</TableHead>
                  <TableHead>{en ? "Route" : "Ruta"}</TableHead>
                  <TableHead>{en ? "Status" : "Estado técnico"}</TableHead>
                  <TableHead>{en ? "Activity" : "Actividad"}</TableHead>
                  <TableHead className="text-right">{en ? "Control" : "Control"}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {modules.map((mod) => (
                  <TableRow key={mod.key}>
                    <TableCell>
                      <p className="font-medium text-zinc-900">{mod.title}</p>
                      <p className="text-xs text-zinc-500">{mod.description}</p>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-zinc-600">
                      {mod.pathPrefix || (en ? "No route" : "Sin ruta")}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusVariantByModuleStatus[mod.status]}>
                        {etiquetaEstadoModulo(mod.status, idioma)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm font-medium text-zinc-900 tabular-nums">{mod.primaryStat}</p>
                      <p className="text-xs text-zinc-500 tabular-nums">{mod.secondaryStat}</p>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant={mod.isEnabled ? "destructive" : "default"}
                          disabled={savingKey === mod.key}
                          onClick={() =>
                            onRequestChange(
                              mod,
                              { isEnabled: !mod.isEnabled },
                              mod.isEnabled
                                ? en
                                  ? "disable"
                                  : "desactivar"
                                : en
                                  ? "enable"
                                  : "activar",
                            )
                          }
                        >
                          {mod.isEnabled ? (en ? "Disable" : "Desactivar") : en ? "Enable" : "Activar"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={savingKey === mod.key || !mod.isEnabled}
                          onClick={() =>
                            onRequestChange(
                              mod,
                              { isMaintenance: !mod.isMaintenance },
                              mod.isMaintenance
                                ? en
                                  ? "end maintenance on"
                                  : "quitar mantenimiento"
                                : en
                                  ? "put into maintenance"
                                  : "poner en mantenimiento",
                            )
                          }
                        >
                          {mod.isMaintenance
                            ? en
                              ? "End maintenance"
                              : "Quitar mantenimiento"
                            : en
                              ? "Maintenance"
                              : "Mantenimiento"}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
