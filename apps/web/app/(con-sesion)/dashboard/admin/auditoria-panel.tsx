"use client";

import { useEffect, useState } from "react";
import { ClipboardList, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, SkeletonBlock } from "@/components/ui/estado-interfaz";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";

type RegistroAuditoria = {
  id: string;
  admin_email: string;
  action: "delete" | "ban" | "unban";
  target_user_id: string;
  target_email_masked: string;
  target_account_type: string;
  result: "ok" | "bloqueado" | "error";
  detail: Record<string, unknown> | null;
  created_at: string;
};

type PaginaAuditoria = {
  records: RegistroAuditoria[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

const ETIQUETAS_DETALLE: Record<string, { es: string; en: string }> = {
  motivo: { es: "Motivo", en: "Reason" },
  historial: { es: "Historial", en: "History" },
  origen: { es: "Origen", en: "Origin" },
  citas: { es: "Citas", en: "Appointments" },
  desglose: { es: "Detalle", en: "Detail" },
  bloqueo: { es: "Bloqueo", en: "Block" },
};

function mostrarDetalle(detalle: RegistroAuditoria["detail"], idioma: "es" | "en"): string {
  if (!detalle || Object.keys(detalle).length === 0) return "—";
  return Object.entries(detalle)
    .map(([clave, valor]) => {
      const texto = typeof valor === "string" ? valor : JSON.stringify(valor);
      const etiqueta = ETIQUETAS_DETALLE[clave]?.[idioma] ?? clave;
      return `${etiqueta}: ${texto}`;
    })
    .join(" · ");
}

function varianteResultado(resultado: RegistroAuditoria["result"]): "success" | "warning" | "danger" {
  if (resultado === "ok") return "success";
  if (resultado === "bloqueado") return "warning";
  return "danger";
}

export default function AuditoriaAdminPanel() {
  const { language } = useLanguage();
  const en = language === "en";
  const [accion, setAccion] = useState("");
  const [resultado, setResultado] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [busquedaAplicada, setBusquedaAplicada] = useState("");
  const [pagina, setPagina] = useState<PaginaAuditoria>({
    records: [],
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
  });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const prepararCarga = () => {
    setCargando(true);
    setError(null);
  };

  useEffect(() => {
    const temporizador = window.setTimeout(() => setBusquedaAplicada(busqueda.trim()), 250);
    return () => window.clearTimeout(temporizador);
  }, [busqueda]);

  useEffect(() => {
    let vigente = true;
    const params = new URLSearchParams({
      page: String(pagina.page),
      limit: String(pagina.limit),
    });
    if (accion) params.set("accion", accion);
    if (resultado) params.set("resultado", resultado);
    if (busquedaAplicada) params.set("busqueda", busquedaAplicada);

    void api(`/api/admin/audit?${params.toString()}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(String(response.status));
        }
        return (await response.json()) as PaginaAuditoria;
      })
      .then((datos) => {
        if (vigente) setPagina(datos);
      })
      .catch((fallo: unknown) => {
        if (!vigente) return;
        const codigo = fallo instanceof Error ? fallo.message : "";
        setError(
          en
            ? `Could not load the audit log${codigo ? ` (HTTP ${codigo})` : ""}. Check your connection and try again.`
            : `No se pudo cargar la auditoría${codigo ? ` (HTTP ${codigo})` : ""}. Revisa tu conexión e intenta de nuevo.`,
        );
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });

    return () => {
      vigente = false;
    };
  }, [accion, busquedaAplicada, en, pagina.limit, pagina.page, resultado]);

  const cambiarAccion = (valor: string) => {
    prepararCarga();
    setPagina((actual) => ({ ...actual, page: 1 }));
    setAccion(valor);
  };
  const cambiarResultado = (valor: string) => {
    prepararCarga();
    setPagina((actual) => ({ ...actual, page: 1 }));
    setResultado(valor);
  };

  const selectClass =
    "h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10";

  return (
    <Card>
      <CardHeader>
        <CardTitle>{en ? "Administrative audit" : "Auditoría administrativa"}</CardTitle>
        <CardDescription>
          {en
            ? "History of administrative actions; affected email addresses are masked."
            : "Historial de acciones administrativas; los correos afectados se muestran enmascarados."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 md:grid-cols-3">
          <label className="space-y-1.5 text-sm font-medium text-zinc-700">
            <span>{en ? "Action" : "Acción"}</span>
            <select
              aria-label={en ? "Filter by action" : "Filtrar por acción"}
              value={accion}
              onChange={(event) => cambiarAccion(event.target.value)}
              className={selectClass}
            >
              <option value="">{en ? "All actions" : "Todas las acciones"}</option>
              <option value="delete">delete</option>
              <option value="ban">ban</option>
              <option value="unban">unban</option>
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-medium text-zinc-700">
            <span>{en ? "Result" : "Resultado"}</span>
            <select
              aria-label={en ? "Filter by result" : "Filtrar por resultado"}
              value={resultado}
              onChange={(event) => cambiarResultado(event.target.value)}
              className={selectClass}
            >
              <option value="">{en ? "All results" : "Todos los resultados"}</option>
              <option value="ok">ok</option>
              <option value="bloqueado">bloqueado</option>
              <option value="error">error</option>
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-medium text-zinc-700">
            <span>{en ? "Search by email" : "Buscar por correo"}</span>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400"
                strokeWidth={1.5}
              />
              <Input
                value={busqueda}
                onChange={(event) => {
                  prepararCarga();
                  setPagina((actual) => ({ ...actual, page: 1 }));
                  setBusqueda(event.target.value);
                }}
                placeholder={en ? "Admin or affected user" : "Administrador o usuario afectado"}
                className="pl-9"
              />
            </div>
          </label>
        </div>

        {error ? (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        {cargando && pagina.records.length === 0 ? (
          <div className="space-y-2.5">
            <SkeletonBlock className="h-12 w-full" />
            <SkeletonBlock className="h-12 w-full" />
            <SkeletonBlock className="h-12 w-full" />
          </div>
        ) : !cargando && !error && pagina.records.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title={en ? "No audit entries" : "Sin registros"}
            description={
              en
                ? "No audit records match the current filters."
                : "No hay registros para los filtros actuales."
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{en ? "Date and time" : "Fecha y hora"}</TableHead>
                  <TableHead>{en ? "Administrator" : "Administrador"}</TableHead>
                  <TableHead>{en ? "Action" : "Acción"}</TableHead>
                  <TableHead>{en ? "Affected user" : "Usuario afectado"}</TableHead>
                  <TableHead>{en ? "Result" : "Resultado"}</TableHead>
                  <TableHead>{en ? "Reason / detail" : "Motivo / detalle"}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagina.records.map((registro) => (
                  <TableRow key={registro.id}>
                    <TableCell className="font-mono text-xs whitespace-nowrap text-zinc-600 tabular-nums">
                      {new Date(registro.created_at).toLocaleString(en ? "en-US" : "es-MX", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </TableCell>
                    <TableCell className="text-zinc-700">{registro.admin_email}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{registro.action}</Badge>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-zinc-900">{registro.target_email_masked}</p>
                      <p className="text-xs text-zinc-500">{registro.target_account_type}</p>
                    </TableCell>
                    <TableCell>
                      <Badge variant={varianteResultado(registro.result)}>{registro.result}</Badge>
                    </TableCell>
                    <TableCell className="max-w-sm whitespace-normal text-zinc-600">
                      {mostrarDetalle(registro.detail, language)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-zinc-500 tabular-nums">
            {pagina.total} {en ? "records" : "registros"} · {en ? "Page" : "Página"} {pagina.page} {en ? "of" : "de"}{" "}
            {pagina.totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={cargando || pagina.page <= 1}
              onClick={() => {
                prepararCarga();
                setPagina((actual) => ({ ...actual, page: actual.page - 1 }));
              }}
            >
              {en ? "Previous" : "Anterior"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={cargando || pagina.page >= pagina.totalPages}
              onClick={() => {
                prepararCarga();
                setPagina((actual) => ({ ...actual, page: actual.page + 1 }));
              }}
            >
              {en ? "Next" : "Siguiente"}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
