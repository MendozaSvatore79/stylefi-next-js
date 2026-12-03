"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Ban,
  ClipboardList,
  Clock3,
  LayoutGrid,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useSearchParams } from "next/navigation";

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
import { useToast } from "@/components/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader, SkeletonBlock, StatCard } from "@/components/ui/estado-interfaz";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api";
import {
  correoCoincide,
  describirHistorial,
  mensajeDeError,
  type RevisionDeBorrado,
  rutaDeBorrado,
  rutaDeRevision,
} from "@/lib/borrado-usuario";
import { useLanguage } from "@/lib/language-context";
import { pestanaAdmin, rutaDePestana } from "@/lib/pestanas-admin";
import AuditoriaAdminPanel from "./auditoria-panel";
import ModulosTab, { type AdminLiveModule, etiquetaEstadoModulo, type ModuleStatus } from "./modulos-tab";
import ResumenGrafica, { type WeeklyActivity } from "./resumen-grafica";
import VerificacionesTab, { type BranchVerification } from "./verificaciones-tab";

type BranchActionDialogState = {
  branchId: string;
  status: "approved" | "rejected";
  branchName: string;
} | null;

type ModuleActionDialogState = {
  moduleKey: string;
  moduleTitle: string;
  updates: { isEnabled?: boolean; isMaintenance?: boolean };
  actionLabel: string;
} | null;

type AdminUser = {
  id: string;
  account_type: "cliente" | "negocio";
  first_name: string | null;
  last_name: string | null;
  business_name: string | null;
  phone: string | null;
  email: string;
  email_verified: boolean;
  is_banned: boolean;
  banned_at: string | null;
  ban_reason: string | null;
  created_at: string;
  updated_at: string;
};

type UsersSummary = {
  total: number;
  clients: number;
  businesses: number;
  verified: number;
  banned: number;
};

type UsersPagination = {
  page: number;
  pageSize: number;
  totalFiltered: number;
  totalPages: number;
};

type UserActionDialogState = {
  userId: string;
  userName: string;
  action: "ban" | "unban";
} | null;

/** Diálogo de borrado: la revisión previa del backend decide si se puede borrar o se sugiere suspender. */
type DeleteDialogState = {
  userId: string;
  userName: string;
  isBanned: boolean;
  revision: RevisionDeBorrado;
} | null;

type EditUserFormState = {
  id: string;
  firstName: string;
  lastName: string;
  businessName: string;
  phone: string;
  email: string;
};

const selectClass =
  "h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10";

async function leerErrorDeRespuesta(response: Response, respaldo: string): Promise<string> {
  try {
    const cuerpo = (await response.json()) as { error?: unknown; message?: unknown };
    if (typeof cuerpo.error === "string" && cuerpo.error.trim()) {
      return cuerpo.error.trim();
    }
    if (typeof cuerpo.message === "string" && cuerpo.message.trim()) {
      return cuerpo.message.trim();
    }
  } catch {
    // Si el cuerpo no es JSON legible, se usa el mensaje de respaldo
  }
  return `${respaldo} (error ${response.status}).`;
}

export default function AdminDashboardPage() {
  const { language } = useLanguage();
  const en = language === "en";
  const { showToast } = useToast();
  // La pestaña sale de la URL para que el menú lateral (enlaces a ?pestana=) la cambie; al hacer clic en una pestaña
  // se reescribe la URL con history, que Next sincroniza con useSearchParams sin pedir nada al servidor.
  const parametros = useSearchParams();
  const pestana = pestanaAdmin(parametros.get("pestana"));
  // "Ver en Usuarios" (desde Negocios) llega con ?buscar=correo: es la búsqueda inicial de la pestaña Usuarios
  const busquedaInicial = (parametros.get("buscar") ?? "").trim();

  const [branches, setBranches] = useState<BranchVerification[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [usersSummary, setUsersSummary] = useState<UsersSummary>({
    total: 0,
    clients: 0,
    businesses: 0,
    verified: 0,
    banned: 0,
  });
  const [usersPagination, setUsersPagination] = useState<UsersPagination>({
    page: 1,
    pageSize: 10,
    totalFiltered: 0,
    totalPages: 1,
  });
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [liveModules, setLiveModules] = useState<AdminLiveModule[]>([]);
  const [weeklyActivity, setWeeklyActivity] = useState<WeeklyActivity | null>(null);
  const [liveDashboardStatus, setLiveDashboardStatus] = useState<ModuleStatus>("offline");
  const [liveLoading, setLiveLoading] = useState<boolean>(true);
  const [liveSavingKey, setLiveSavingKey] = useState<string | null>(null);
  const [usersLoading, setUsersLoading] = useState<boolean>(true);
  const [userSavingId, setUserSavingId] = useState<string | null>(null);
  const [branchQuery, setBranchQuery] = useState("");
  const [moduleQuery, setModuleQuery] = useState("");
  const [userQuery, setUserQuery] = useState(busquedaInicial);
  const [debouncedUserQuery, setDebouncedUserQuery] = useState(busquedaInicial);
  const [userRoleFilter, setUserRoleFilter] = useState<"all" | "cliente" | "negocio">("all");
  const [userBannedFilter, setUserBannedFilter] = useState<"all" | "yes" | "no">("all");
  const [userSortBy, setUserSortBy] = useState<"created_at" | "updated_at" | "email" | "account_type" | "name">(
    "created_at",
  );
  const [userSortDir, setUserSortDir] = useState<"asc" | "desc">("desc");
  const [refreshing, setRefreshing] = useState(false);
  const [branchActionDialog, setBranchActionDialog] = useState<BranchActionDialogState>(null);
  const [moduleActionDialog, setModuleActionDialog] = useState<ModuleActionDialogState>(null);
  const [userActionDialog, setUserActionDialog] = useState<UserActionDialogState>(null);
  const [deleteDialog, setDeleteDialog] = useState<DeleteDialogState>(null);
  const [deleteConfirmEmail, setDeleteConfirmEmail] = useState("");
  const [userActionError, setUserActionError] = useState<string | null>(null);
  const [editUserForm, setEditUserForm] = useState<EditUserFormState | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedUserQuery(userQuery.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [userQuery]);

  const loadBranches = useCallback(async () => {
    try {
      const response = await api("/api/admin/branch-verifications?status=pending", { cache: "no-store" });
      if (!response.ok) {
        const message = await leerErrorDeRespuesta(response, "No se pudieron cargar las sucursales pendientes");
        showToast({ type: "error", title: "Error al cargar verificaciones", message });
        return;
      }

      const payload = (await response.json()) as { branches: BranchVerification[] };
      setBranches(payload.branches ?? []);
    } catch {
      showToast({
        type: "error",
        title: "Error de conexión",
        message: "No se pudo contactar al servidor al cargar verificaciones.",
      });
    }
  }, [showToast]);

  const loadLiveDashboard = useCallback(async () => {
    try {
      const response = await api("/api/admin/live-dashboard", { cache: "no-store" });

      if (!response.ok) {
        const message = await leerErrorDeRespuesta(response, "No se pudo cargar el estado de los módulos");
        showToast({ type: "error", title: "Error al cargar módulos", message });
        return;
      }

      const payload = (await response.json()) as {
        overallStatus: ModuleStatus;
        modules: AdminLiveModule[];
        weeklyActivity?: WeeklyActivity;
      };

      setLiveModules(payload.modules ?? []);
      setLiveDashboardStatus(payload.overallStatus ?? "offline");
      if (payload.weeklyActivity) {
        setWeeklyActivity(payload.weeklyActivity);
      }
    } catch {
      showToast({
        type: "error",
        title: "Error de conexión",
        message: "No se pudo contactar al servidor al cargar el live dashboard.",
      });
    } finally {
      setLiveLoading(false);
    }
  }, [showToast]);

  // Con filtros o páginas que cambian rápido, solo cuenta el último pedido (una respuesta lenta pisaba la lista nueva)
  const pedidoDeUsuariosRef = useRef(0);
  const loadUsers = useCallback(
    async (overrides?: Partial<{ page: number; pageSize: number }>) => {
      const pedido = ++pedidoDeUsuariosRef.current;
      const vigente = () => pedido === pedidoDeUsuariosRef.current;

      try {
        const page = overrides?.page ?? usersPagination.page;
        const pageSize = overrides?.pageSize ?? usersPagination.pageSize;

        const params = new URLSearchParams({
          search: debouncedUserQuery,
          role: userRoleFilter,
          banned: userBannedFilter,
          sortBy: userSortBy,
          sortDir: userSortDir,
          page: String(page),
          pageSize: String(pageSize),
        });

        const response = await api(`/api/admin/users?${params.toString()}`, { cache: "no-store" });
        if (!vigente()) {
          return;
        }
        if (!response.ok) {
          const message = await leerErrorDeRespuesta(response, "No se pudo cargar la lista de usuarios");
          setUserActionError(message);
          showToast({ type: "error", title: "Error al cargar usuarios", message });
          return;
        }

        const payload = (await response.json()) as {
          users: AdminUser[];
          summary: UsersSummary;
          pagination?: UsersPagination;
        };
        if (!vigente()) {
          return;
        }
        setUsers(payload.users ?? []);
        setUsersSummary(payload.summary ?? { total: 0, clients: 0, businesses: 0, verified: 0, banned: 0 });
        setUsersPagination(payload.pagination ?? { page: 1, pageSize, totalFiltered: 0, totalPages: 1 });
      } catch {
        if (!vigente()) {
          return;
        }
        const message = "No se pudo contactar al servidor al cargar usuarios.";
        setUserActionError(message);
        showToast({ type: "error", title: "Error de conexión", message });
      } finally {
        if (vigente()) {
          setUsersLoading(false);
        }
      }
    },
    [
      debouncedUserQuery,
      showToast,
      userBannedFilter,
      userRoleFilter,
      userSortBy,
      userSortDir,
      usersPagination.page,
      usersPagination.pageSize,
    ],
  );

  useEffect(() => {
    void Promise.resolve().then(() => Promise.all([loadBranches(), loadLiveDashboard()]));
  }, [loadBranches, loadLiveDashboard]);

  useEffect(() => {
    void Promise.resolve().then(() => loadUsers());
  }, [loadUsers]);

  const refreshDashboard = async () => {
    try {
      setRefreshing(true);
      setLiveLoading(true);
      setUsersLoading(true);
      await Promise.all([loadBranches(), loadLiveDashboard(), loadUsers()]);
    } finally {
      setRefreshing(false);
    }
  };

  const pendingCount = useMemo(() => branches.length, [branches.length]);

  const liveSummary = useMemo(() => {
    const total = liveModules.length;
    const enabled = liveModules.filter((mod) => mod.isEnabled).length;
    const maintenance = liveModules.filter((mod) => mod.isEnabled && mod.isMaintenance).length;
    const disabled = liveModules.filter((mod) => !mod.isEnabled).length;
    return { total, enabled, maintenance, disabled };
  }, [liveModules]);

  const filteredBranches = useMemo(() => {
    const query = branchQuery.trim().toLowerCase();
    if (!query) {
      return branches;
    }

    return branches.filter((branch) => {
      const owner = branch.business_name || `${branch.first_name ?? ""} ${branch.last_name ?? ""}`.trim();
      const location = [branch.city, branch.state].filter(Boolean).join(" ");
      return [branch.branch_name, owner, branch.email, branch.address, location]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [branches, branchQuery]);

  const filteredModules = useMemo(() => {
    const query = moduleQuery.trim().toLowerCase();
    if (!query) {
      return liveModules;
    }

    return liveModules.filter((mod) =>
      [mod.title, mod.description, mod.pathPrefix, mod.primaryStat, mod.secondaryStat]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [liveModules, moduleQuery]);

  const filteredUsers = users;

  const reviewBranch = async (branchId: string, status: "approved" | "rejected") => {
    try {
      setLoadingId(branchId);
      const response = await api("/api/admin/branch-verifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          status,
          notes:
            status === "approved"
              ? "Información verificada por administración."
              : "Rechazada por revisión administrativa.",
        }),
      });

      if (!response.ok) {
        const message = await leerErrorDeRespuesta(response, "No se pudo actualizar la validación de la sucursal");
        showToast({ type: "error", title: en ? "Verification error" : "Error en verificación", message });
        return;
      }

      setBranches((current) => current.filter((branch) => branch.id !== branchId));
      showToast({
        type: "success",
        title:
          status === "approved"
            ? en
              ? "Branch approved"
              : "Sucursal aprobada"
            : en
              ? "Branch rejected"
              : "Sucursal rechazada",
        message: en
          ? "Verification status was updated."
          : "El estado de verificación se actualizó correctamente.",
      });
    } catch {
      showToast({
        type: "error",
        title: en ? "Connection error" : "Error de conexión",
        message: en
          ? "Could not reach the server while reviewing the branch."
          : "No se pudo contactar al servidor al revisar la sucursal.",
      });
    } finally {
      setLoadingId(null);
    }
  };

  const updateLiveModule = async (moduleKey: string, updates: { isEnabled?: boolean; isMaintenance?: boolean }) => {
    try {
      setLiveSavingKey(moduleKey);
      const response = await api("/api/admin/live-dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moduleKey, ...updates }),
      });

      if (!response.ok) {
        const message = await leerErrorDeRespuesta(response, "No se pudo actualizar el módulo del dashboard");
        showToast({ type: "error", title: en ? "Module update failed" : "Error al actualizar módulo", message });
        return;
      }

      const payload = (await response.json()) as {
        overallStatus: ModuleStatus;
        modules: AdminLiveModule[];
        weeklyActivity?: WeeklyActivity;
      };

      setLiveModules(payload.modules ?? []);
      setLiveDashboardStatus(payload.overallStatus ?? "offline");
      if (payload.weeklyActivity) {
        setWeeklyActivity(payload.weeklyActivity);
      }
      showToast({
        type: "success",
        title: en ? "Module updated" : "Módulo actualizado",
        message: en ? "Module settings were saved." : "La configuración del módulo se aplicó correctamente.",
      });
    } catch {
      showToast({
        type: "error",
        title: en ? "Connection error" : "Error de conexión",
        message: en
          ? "Could not reach the server while updating the module."
          : "No se pudo contactar al servidor al actualizar el módulo.",
      });
    } finally {
      setLiveSavingKey(null);
    }
  };

  const saveUserEdit = async () => {
    if (!editUserForm) {
      return;
    }

    setUserActionError(null);
    try {
      setUserSavingId(editUserForm.id);
      const response = await api("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: editUserForm.id,
          action: "edit",
          firstName: editUserForm.firstName,
          lastName: editUserForm.lastName,
          businessName: editUserForm.businessName,
          phone: editUserForm.phone,
          email: editUserForm.email,
        }),
      });

      if (!response.ok) {
        const message = await leerErrorDeRespuesta(response, "No se pudo actualizar el usuario");
        setUserActionError(message);
        showToast({ type: "error", title: en ? "Could not save" : "No se pudo guardar", message });
        return;
      }

      setEditUserForm(null);
      showToast({
        type: "success",
        title: en ? "User updated" : "Usuario actualizado",
        message: en ? "User details were saved." : "Los datos del usuario se guardaron correctamente.",
      });
      setUsersLoading(true);
      await loadUsers();
    } catch {
      const message = en
        ? "Could not reach the server. Check your connection and try again."
        : "No se pudo contactar al servidor. Revisa tu conexión e intenta de nuevo.";
      setUserActionError(message);
      showToast({ type: "error", title: en ? "Connection error" : "Error de conexión", message });
    } finally {
      setUserSavingId(null);
    }
  };

  const runUserAction = async (action: "delete" | "ban" | "unban", userId: string) => {
    setUserActionError(null);
    try {
      setUserSavingId(userId);

      const response =
        action === "delete"
          ? await api(rutaDeBorrado(userId), { method: "DELETE" })
          : await api("/api/admin/users", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ userId, action }),
            });

      if (!response.ok) {
        // 409 (con historial o registros relacionados), 502 (Clerk) u otro: se muestra en rojo, no se ignora
        setUserActionError(await mensajeDeError(response, action));
        return;
      }

      setUsersLoading(true);
      await loadUsers();
    } catch {
      setUserActionError("No se pudo contactar al servidor. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setUserSavingId(null);
    }
  };

  /** Eliminar: primero la revisión previa; con historial se ofrece suspender, sin historial se pide el correo. */
  const openDeleteDialog = async (user: AdminUser) => {
    setUserActionError(null);
    try {
      setUserSavingId(user.id);
      const response = await api(rutaDeRevision(user.id), { cache: "no-store" });
      if (!response.ok) {
        setUserActionError(await mensajeDeError(response, "delete"));
        return;
      }
      const revision = (await response.json()) as RevisionDeBorrado;
      setDeleteConfirmEmail("");
      setDeleteDialog({ userId: user.id, userName: getUserDisplayName(user), isBanned: user.is_banned, revision });
    } catch {
      setUserActionError("No se pudo contactar al servidor. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setUserSavingId(null);
    }
  };

  const getUserDisplayName = (user: AdminUser) => {
    const fullName = [user.first_name, user.last_name].filter(Boolean).join(" ").trim();
    return fullName || user.business_name || user.email;
  };

  const statusBadgeVariant =
    liveDashboardStatus === "online" ? "success" : liveDashboardStatus === "degraded" ? "warning" : "danger";

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <PageHeader
        title={en ? "Admin control center" : "Centro de control administrativo"}
        description={
          en
            ? "Manage branch verifications, module governance, users, and platform health."
            : "Opera verificaciones, gobierno de módulos y estabilidad de la plataforma desde una sola consola."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusBadgeVariant} className="gap-1.5">
              <Activity className="size-3.5" strokeWidth={1.5} />
              {en ? "Status" : "Estado"}: {etiquetaEstadoModulo(liveDashboardStatus, language)}
            </Badge>
            <Button variant="outline" size="sm" onClick={() => void refreshDashboard()} disabled={refreshing}>
              <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} strokeWidth={1.5} />
              {refreshing ? (en ? "Refreshing..." : "Actualizando...") : en ? "Refresh data" : "Actualizar datos"}
            </Button>
          </div>
        }
      />

      <section id="metricas" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={en ? "Pending branches" : "Sucursales pendientes"}
          value={pendingCount}
          icon={ShieldCheck}
          tone={pendingCount > 0 ? "warning" : "default"}
        />
        <StatCard label={en ? "Total users" : "Usuarios totales"} value={usersSummary.total} icon={Users} />
        <StatCard
          label={en ? "Suspended users" : "Usuarios suspendidos"}
          value={usersSummary.banned}
          icon={Ban}
          tone={usersSummary.banned > 0 ? "warning" : "default"}
        />
        <StatCard
          label={en ? "Disabled modules" : "Módulos desactivados"}
          value={liveSummary.disabled}
          icon={Clock3}
          tone={liveSummary.disabled > 0 ? "danger" : "default"}
        />
      </section>

      <Tabs
        value={pestana}
        onValueChange={(valor) => window.history.pushState(null, "", rutaDePestana(pestanaAdmin(valor)))}
        className="w-full"
      >
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="resumen">
            <LayoutGrid className="size-4" strokeWidth={1.5} /> {en ? "Overview" : "Resumen"}
          </TabsTrigger>
          <TabsTrigger value="verificaciones">
            <ShieldCheck className="size-4" strokeWidth={1.5} /> {en ? "Verifications" : "Verificaciones"}
          </TabsTrigger>
          <TabsTrigger value="modulos">
            <Clock3 className="size-4" strokeWidth={1.5} /> {en ? "Modules" : "Módulos"}
          </TabsTrigger>
          <TabsTrigger value="usuarios">
            <Users className="size-4" strokeWidth={1.5} /> {en ? "Users" : "Usuarios"}
          </TabsTrigger>
          <TabsTrigger value="auditoria">
            <ClipboardList className="size-4" strokeWidth={1.5} /> {en ? "Audit" : "Auditoría"}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="resumen" className="space-y-4">
          <ResumenGrafica actividad={weeklyActivity} cargando={liveLoading} idioma={language} />

          <Card>
            <CardHeader>
              <CardTitle>{en ? "Operational summary" : "Resumen operativo"}</CardTitle>
              <CardDescription>
                {en
                  ? "Executive snapshot of platform health and account verification."
                  : "Vista ejecutiva de salud y control administrativo."}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4">
                <p className="text-xs font-medium text-zinc-500">{en ? "Platform status" : "Estado general"}</p>
                <p className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900">
                  {etiquetaEstadoModulo(liveDashboardStatus, language)}
                </p>
                <p className="mt-1 text-xs text-zinc-500 tabular-nums">
                  {liveSummary.maintenance > 0
                    ? en
                      ? `${liveSummary.maintenance} in maintenance`
                      : `${liveSummary.maintenance} en mantenimiento`
                    : en
                      ? `${liveSummary.enabled} active modules`
                      : `${liveSummary.enabled} módulos activos`}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4">
                <p className="text-xs font-medium text-zinc-500">{en ? "Total modules" : "Módulos totales"}</p>
                <p className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
                  {liveSummary.total}
                </p>
                <p className="mt-1 text-xs text-zinc-500 tabular-nums">
                  {en
                    ? `${liveSummary.disabled} disabled`
                    : `${liveSummary.disabled} desactivados`}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4">
                <p className="text-xs font-medium text-zinc-500">{en ? "Verified users" : "Usuarios verificados"}</p>
                <p className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
                  {usersSummary.verified}
                </p>
                <p className="mt-1 text-xs text-zinc-500 tabular-nums">
                  {en
                    ? `${usersSummary.clients} clients · ${usersSummary.businesses} businesses`
                    : `${usersSummary.clients} clientes · ${usersSummary.businesses} negocios`}
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="verificaciones">
          <VerificacionesTab
            branches={filteredBranches}
            query={branchQuery}
            onQueryChange={setBranchQuery}
            loadingId={loadingId}
            idioma={language}
            onRequestAction={(branch, status) =>
              setBranchActionDialog({
                branchId: branch.id,
                status,
                branchName: branch.branch_name,
              })
            }
            onProofError={(message) =>
              showToast({
                type: "error",
                title: en ? "Could not open proof" : "Error al abrir comprobante",
                message,
              })
            }
          />
        </TabsContent>

        <TabsContent value="modulos">
          <ModulosTab
            modules={filteredModules}
            query={moduleQuery}
            onQueryChange={setModuleQuery}
            loading={liveLoading}
            savingKey={liveSavingKey}
            idioma={language}
            onRequestChange={(mod, updates, actionLabel) =>
              setModuleActionDialog({
                moduleKey: mod.key,
                moduleTitle: mod.title,
                updates,
                actionLabel,
              })
            }
          />
        </TabsContent>

        <TabsContent value="usuarios">
          <Card>
            <CardHeader>
              <CardTitle>{en ? "Platform users" : "Usuarios de la plataforma"}</CardTitle>
              <CardDescription>
                {en
                  ? "Inspect, edit, suspend, or remove client and business accounts."
                  : "Visualiza, edita, suspende o elimina cuentas de clientes y negocios."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {userActionError ? (
                <div role="alert" className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <p>{userActionError}</p>
                  <button
                    type="button"
                    className="shrink-0 font-medium text-red-700 hover:underline"
                    onClick={() => setUserActionError(null)}
                  >
                    {en ? "Dismiss" : "Cerrar"}
                  </button>
                </div>
              ) : null}

              <div className="grid gap-3 md:grid-cols-[1.4fr_repeat(4,minmax(0,1fr))]">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400"
                    strokeWidth={1.5}
                  />
                  <Input
                    value={userQuery}
                    onChange={(event) => {
                      setUsersLoading(true);
                      setUserQuery(event.target.value);
                    }}
                    placeholder={
                      en
                        ? "Search by name, business, email, role or phone"
                        : "Buscar por nombre, negocio, correo, rol o teléfono"
                    }
                    className="pl-9"
                  />
                </div>
                <select
                  aria-label={en ? "Filter by role" : "Filtrar por rol"}
                  value={userRoleFilter}
                  onChange={(event) => {
                    setUsersLoading(true);
                    setUserRoleFilter(event.target.value as "all" | "cliente" | "negocio");
                  }}
                  className={selectClass}
                >
                  <option value="all">{en ? "All roles" : "Todos los roles"}</option>
                  <option value="cliente">{en ? "Client" : "Cliente"}</option>
                  <option value="negocio">{en ? "Business" : "Negocio"}</option>
                </select>
                <select
                  aria-label={en ? "Filter by status" : "Filtrar por estado"}
                  value={userBannedFilter}
                  onChange={(event) => {
                    setUsersLoading(true);
                    setUserBannedFilter(event.target.value as "all" | "yes" | "no");
                  }}
                  className={selectClass}
                >
                  <option value="all">{en ? "All statuses" : "Todos los estados"}</option>
                  <option value="no">{en ? "Active" : "Activos"}</option>
                  <option value="yes">{en ? "Suspended" : "Suspendidos"}</option>
                </select>
                <select
                  aria-label={en ? "Sort by" : "Ordenar por"}
                  value={userSortBy}
                  onChange={(event) => {
                    setUsersLoading(true);
                    setUserSortBy(
                      event.target.value as "created_at" | "updated_at" | "email" | "account_type" | "name",
                    );
                  }}
                  className={selectClass}
                >
                  <option value="created_at">{en ? "Sort: Recently joined" : "Orden: Alta reciente"}</option>
                  <option value="updated_at">{en ? "Sort: Last updated" : "Orden: Última actualización"}</option>
                  <option value="name">{en ? "Sort: Name" : "Orden: Nombre"}</option>
                  <option value="email">{en ? "Sort: Email" : "Orden: Correo"}</option>
                  <option value="account_type">{en ? "Sort: Role" : "Orden: Rol"}</option>
                </select>
                <select
                  aria-label={en ? "Sort direction" : "Dirección de orden"}
                  value={userSortDir}
                  onChange={(event) => {
                    setUsersLoading(true);
                    setUserSortDir(event.target.value as "asc" | "desc");
                  }}
                  className={selectClass}
                >
                  <option value="desc">{en ? "Descending" : "Descendente"}</option>
                  <option value="asc">{en ? "Ascending" : "Ascendente"}</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 tabular-nums">
                  <span>
                    {en ? "Clients" : "Clientes"}: {usersSummary.clients}
                  </span>
                  <span>·</span>
                  <span>
                    {en ? "Businesses" : "Negocios"}: {usersSummary.businesses}
                  </span>
                  <span>·</span>
                  <span>
                    {en ? "Showing" : "Mostrando"}: {filteredUsers.length} {en ? "of" : "de"}{" "}
                    {usersPagination.totalFiltered}
                  </span>
                  <span>·</span>
                  <span>
                    {en ? "Page" : "Página"} {usersPagination.page} {en ? "of" : "de"} {usersPagination.totalPages}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={usersLoading || usersPagination.page <= 1}
                    onClick={() => {
                      setUsersLoading(true);
                      void loadUsers({ page: Math.max(1, usersPagination.page - 1) });
                    }}
                  >
                    {en ? "Previous" : "Anterior"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={usersLoading || usersPagination.page >= usersPagination.totalPages}
                    onClick={() => {
                      setUsersLoading(true);
                      void loadUsers({ page: Math.min(usersPagination.totalPages, usersPagination.page + 1) });
                    }}
                  >
                    {en ? "Next" : "Siguiente"}
                  </Button>
                  <select
                    aria-label={en ? "Rows per page" : "Filas por página"}
                    value={String(usersPagination.pageSize)}
                    onChange={(event) => {
                      setUsersLoading(true);
                      void loadUsers({ page: 1, pageSize: Number(event.target.value) });
                    }}
                    className="h-9 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-700 outline-none focus:border-zinc-900"
                  >
                    <option value="10">10 / {en ? "page" : "página"}</option>
                    <option value="20">20 / {en ? "page" : "página"}</option>
                    <option value="50">50 / {en ? "page" : "página"}</option>
                  </select>
                </div>
              </div>

              {usersLoading && filteredUsers.length === 0 ? (
                <div className="space-y-2.5">
                  <SkeletonBlock className="h-12 w-full" />
                  <SkeletonBlock className="h-12 w-full" />
                  <SkeletonBlock className="h-12 w-full" />
                </div>
              ) : !usersLoading && filteredUsers.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title={en ? "No users found" : "Sin usuarios"}
                  description={
                    en
                      ? "No users match the current filters."
                      : "No hay usuarios para los filtros actuales."
                  }
                />
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{en ? "User" : "Usuario"}</TableHead>
                        <TableHead>{en ? "Role" : "Rol"}</TableHead>
                        <TableHead>{en ? "Contact" : "Contacto"}</TableHead>
                        <TableHead>{en ? "Status" : "Estado"}</TableHead>
                        <TableHead className="text-right">{en ? "Actions" : "Acciones"}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredUsers.map((user) => (
                        <TableRow key={user.id}>
                          <TableCell>
                            <p className="font-medium text-zinc-900">{getUserDisplayName(user)}</p>
                            <p className="font-mono text-xs text-zinc-500">ID: {user.id.slice(0, 8)}…</p>
                          </TableCell>
                          <TableCell>
                            <Badge variant={user.account_type === "negocio" ? "warning" : "secondary"}>
                              {user.account_type === "negocio"
                                ? en
                                  ? "Business"
                                  : "Negocio"
                                : en
                                  ? "Client"
                                  : "Cliente"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <p className="text-sm text-zinc-900">{user.email}</p>
                            <p className="text-xs text-zinc-500">
                              {user.phone || (en ? "No phone" : "Sin teléfono")}
                            </p>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col items-start gap-1">
                              <Badge variant={user.is_banned ? "danger" : "success"}>
                                {user.is_banned
                                  ? en
                                    ? "Suspended"
                                    : "Suspendido"
                                  : en
                                    ? "Active"
                                    : "Activo"}
                              </Badge>
                              <span className="text-xs text-zinc-500">
                                {user.email_verified
                                  ? en
                                    ? "Verified"
                                    : "Verificado"
                                  : en
                                    ? "Unverified"
                                    : "Sin verificar"}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={userSavingId === user.id}
                                onClick={() =>
                                  setEditUserForm({
                                    id: user.id,
                                    firstName: user.first_name ?? "",
                                    lastName: user.last_name ?? "",
                                    businessName: user.business_name ?? "",
                                    phone: user.phone ?? "",
                                    email: user.email,
                                  })
                                }
                              >
                                {en ? "Edit" : "Editar"}
                              </Button>
                              <Button
                                size="sm"
                                variant={user.is_banned ? "default" : "destructive"}
                                disabled={userSavingId === user.id}
                                onClick={() =>
                                  setUserActionDialog({
                                    userId: user.id,
                                    userName: getUserDisplayName(user),
                                    action: user.is_banned ? "unban" : "ban",
                                  })
                                }
                              >
                                {user.is_banned ? (en ? "Restore" : "Reactivar") : en ? "Suspend" : "Suspender"}
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                disabled={userSavingId === user.id}
                                onClick={() => void openDeleteDialog(user)}
                              >
                                {en ? "Delete" : "Eliminar"}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {editUserForm ? (
                <div className="rounded-xl border border-zinc-200/90 bg-zinc-50/70 p-4">
                  <p className="text-sm font-semibold text-zinc-900">
                    {en ? "Edit user" : "Editar usuario"}
                  </p>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <Input
                      value={editUserForm.firstName}
                      onChange={(event) =>
                        setEditUserForm((current) => (current ? { ...current, firstName: event.target.value } : null))
                      }
                      placeholder={en ? "First name" : "Nombre"}
                    />
                    <Input
                      value={editUserForm.lastName}
                      onChange={(event) =>
                        setEditUserForm((current) => (current ? { ...current, lastName: event.target.value } : null))
                      }
                      placeholder={en ? "Last name" : "Apellido"}
                    />
                    <Input
                      value={editUserForm.businessName}
                      onChange={(event) =>
                        setEditUserForm((current) =>
                          current ? { ...current, businessName: event.target.value } : null,
                        )
                      }
                      placeholder={en ? "Business name" : "Nombre de negocio"}
                    />
                    <Input
                      value={editUserForm.phone}
                      onChange={(event) =>
                        setEditUserForm((current) => (current ? { ...current, phone: event.target.value } : null))
                      }
                      placeholder={en ? "Phone" : "Teléfono"}
                    />
                    <div className="space-y-1">
                      {/* El correo lo administra Clerk: el backend rechaza cambiarlo desde aquí */}
                      <Input value={editUserForm.email} readOnly aria-readonly="true" className="bg-zinc-100 text-zinc-500" placeholder={en ? "Email" : "Correo"} />
                      <p className="text-xs text-zinc-500">
                        {en
                          ? "Email is changed by the user from their account."
                          : "El correo lo cambia la persona desde su cuenta."}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setEditUserForm(null)}>
                      {en ? "Cancel" : "Cancelar"}
                    </Button>
                    <Button onClick={() => void saveUserEdit()} disabled={userSavingId === editUserForm.id}>
                      {userSavingId === editUserForm.id
                        ? en
                          ? "Saving..."
                          : "Guardando..."
                        : en
                          ? "Save changes"
                          : "Guardar cambios"}
                    </Button>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="auditoria">
          <AuditoriaAdminPanel />
        </TabsContent>
      </Tabs>

      <AlertDialog open={Boolean(branchActionDialog)} onOpenChange={(open) => !open && setBranchActionDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {en ? "Confirm verification action" : "Confirmar acción de verificación"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {branchActionDialog
                ? en
                  ? `Do you want to ${branchActionDialog.status === "approved" ? "approve" : "reject"} branch ${branchActionDialog.branchName}?`
                  : `¿Deseas ${branchActionDialog.status === "approved" ? "aprobar" : "rechazar"} la sucursal ${branchActionDialog.branchName}?`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{en ? "Cancel" : "Cancelar"}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!branchActionDialog) {
                  return;
                }
                void reviewBranch(branchActionDialog.branchId, branchActionDialog.status);
                setBranchActionDialog(null);
              }}
            >
              {en ? "Confirm" : "Confirmar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={Boolean(moduleActionDialog)} onOpenChange={(open) => !open && setModuleActionDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{en ? "Confirm module change" : "Confirmar cambio de módulo"}</AlertDialogTitle>
            <AlertDialogDescription>
              {moduleActionDialog
                ? en
                  ? `Do you want to ${moduleActionDialog.actionLabel} the ${moduleActionDialog.moduleTitle} module?`
                  : `¿Deseas ${moduleActionDialog.actionLabel} el módulo ${moduleActionDialog.moduleTitle}?`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{en ? "Cancel" : "Cancelar"}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!moduleActionDialog) {
                  return;
                }
                void updateLiveModule(moduleActionDialog.moduleKey, moduleActionDialog.updates);
                setModuleActionDialog(null);
              }}
            >
              {en ? "Confirm" : "Confirmar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={Boolean(userActionDialog)} onOpenChange={(open) => !open && setUserActionDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{en ? "Confirm user action" : "Confirmar acción de usuario"}</AlertDialogTitle>
            <AlertDialogDescription>
              {userActionDialog
                ? en
                  ? `Do you want to ${userActionDialog.action === "ban" ? "suspend" : "restore"} ${userActionDialog.userName}?`
                  : `¿Deseas ${userActionDialog.action === "ban" ? "suspender" : "reactivar"} a ${userActionDialog.userName}?`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{en ? "Cancel" : "Cancelar"}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!userActionDialog) {
                  return;
                }
                void runUserAction(userActionDialog.action, userActionDialog.userId);
                setUserActionDialog(null);
              }}
            >
              {en ? "Confirm" : "Confirmar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={Boolean(deleteDialog)} onOpenChange={(open) => !open && setDeleteDialog(null)}>
        <AlertDialogContent>
          {deleteDialog && !deleteDialog.revision.sePuede ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {en
                    ? `Cannot delete ${deleteDialog.userName}`
                    : `No se puede eliminar a ${deleteDialog.userName}`}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {en
                    ? "This account has platform history and is retained. You can suspend it instead."
                    : "La cuenta tiene historial y se conserva. Puedes suspenderla en su lugar."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-700">
                {describirHistorial(deleteDialog.revision.desglose).map((motivo) => (
                  <li key={motivo}>{motivo}</li>
                ))}
              </ul>
              <AlertDialogFooter>
                <AlertDialogCancel>{en ? "Close" : "Cerrar"}</AlertDialogCancel>
                {deleteDialog.isBanned ? (
                  <p className="text-sm text-zinc-500">{en ? "Already suspended." : "Ya está suspendida."}</p>
                ) : (
                  <AlertDialogAction
                    onClick={() => {
                      void runUserAction("ban", deleteDialog.userId);
                      setDeleteDialog(null);
                    }}
                  >
                    {en ? "Suspend instead" : "Suspender en su lugar"}
                  </AlertDialogAction>
                )}
              </AlertDialogFooter>
            </>
          ) : deleteDialog ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {en ? `Delete ${deleteDialog.userName}` : `Eliminar a ${deleteDialog.userName}`}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {en
                    ? "The account and its sign-in user will be permanently removed. Type "
                    : "Se borra la cuenta y su usuario de inicio de sesión. No se puede deshacer. Escribe el correo "}
                  <span className="font-semibold text-zinc-900">{deleteDialog.revision.usuario.email}</span>
                  {en ? " to confirm." : " para confirmar."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <Input
                aria-label={en ? "User email to confirm" : "Correo del usuario para confirmar"}
                autoComplete="off"
                value={deleteConfirmEmail}
                onChange={(event) => setDeleteConfirmEmail(event.target.value)}
                placeholder={deleteDialog.revision.usuario.email}
              />
              <AlertDialogFooter>
                <AlertDialogCancel>{en ? "Cancel" : "Cancelar"}</AlertDialogCancel>
                <AlertDialogAction
                  disabled={!correoCoincide(deleteConfirmEmail, deleteDialog.revision.usuario.email)}
                  onClick={() => {
                    if (!correoCoincide(deleteConfirmEmail, deleteDialog.revision.usuario.email)) {
                      return;
                    }
                    void runUserAction("delete", deleteDialog.userId);
                    setDeleteDialog(null);
                  }}
                >
                  {en ? "Confirm" : "Confirmar"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          ) : null}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
