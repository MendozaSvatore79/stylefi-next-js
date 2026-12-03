"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Users } from "lucide-react";

import AsignarSucursal from "@/components/asignar-sucursal";
import Campo from "@/components/campo";
import ConfirmarEliminar from "@/components/confirmar-eliminar";
import EditarEstilista from "@/components/editar-estilista";
import StylistAgendaPanel from "@/components/stylist-agenda-panel";
import { EmptyState, PageHeader, SkeletonBlock } from "@/components/ui/estado-interfaz";
import { useToast } from "@/components/toast";
import { api } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";
import { ANIOS_MAXIMOS, errorCorreo, errorRango, errorTexto, LIMITES, primerError } from "@/lib/validacion";

type Stylist = {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  image_url: string | null;
  specialization: string | null;
  years_experience: number | null;
  available: boolean;
  branch_id: string | null;
  branch_name: string | null;
  service_ids: string[];
  schedule_blocks: number;
};

type Branch = {
  id: string;
  branch_name: string;
};

const INPUT_CLASS =
  "h-10 w-full min-w-0 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10";

export default function NegocioEstilistasPage() {
  const { showToast } = useToast();
  const { t, language } = useLanguage();
  const en = language === "en";

  const [stylists, setStylists] = useState<Stylist[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const [form, setForm] = useState({
    branchId: "",
    firstName: "",
    lastName: "",
    email: "",
    specialization: "",
    yearsExperience: "",
    available: true,
  });

  const loadStylists = useCallback(async () => {
    const response = await api("/api/business/stylists", { cache: "no-store" });
    if (!response.ok) return;
    const payload = (await response.json()) as { stylists: Stylist[] };
    setStylists(payload.stylists ?? []);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [stylistsRes, branchesRes] = await Promise.all([
          api("/api/business/stylists", { cache: "no-store" }),
          api("/api/business/branches", { cache: "no-store" }),
        ]);
        if (!active) return;

        if (stylistsRes.ok) {
          const payload = (await stylistsRes.json()) as { stylists: Stylist[] };
          setStylists(payload.stylists ?? []);
        } else {
          showToast({
            type: "error",
            title: en ? "Could not load stylists" : "No se pudieron cargar los estilistas",
          });
        }

        if (branchesRes.ok) {
          const payload = (await branchesRes.json()) as { branches: Branch[] };
          setBranches(payload.branches ?? []);
        }
      } catch {
        if (active) {
          showToast({
            type: "error",
            title: en ? "Connection error" : "Error de conexión",
            message: en ? "Could not load your team." : "No pudimos cargar tu equipo.",
          });
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [en, showToast]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errorDeCampos = primerError(
      errorTexto(form.firstName, { es: "El nombre", en: "The first name" }, LIMITES.nombre, language, { obligatorio: true }),
      errorTexto(form.lastName, { es: "El apellido", en: "The last name" }, LIMITES.nombre, language, { obligatorio: true }),
      errorCorreo(form.email, language),
      errorTexto(form.specialization, { es: "La especialidad", en: "The specialization" }, LIMITES.nombreCorto, language),
      errorRango(form.yearsExperience, { es: "Los años de experiencia", en: "Years of experience" }, 0, ANIOS_MAXIMOS, language, { entero: true }),
    );
    if (errorDeCampos) {
      showToast({ type: "error", title: en ? "Check the form" : "Revisa el formulario", message: errorDeCampos });
      return;
    }
    setIsSubmitting(true);

    try {
      const response = await api("/api/business/stylists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: form.branchId,
          firstName: form.firstName,
          lastName: form.lastName,
          email: form.email,
          specialization: form.specialization,
          yearsExperience: Number(form.yearsExperience || 0),
          available: form.available,
        }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? t("business.stylists.errorAdd"));

      showToast({
        type: "success",
        title: t("business.stylists.successAdd"),
        message: en ? "The stylist profile was created." : "El perfil del estilista se creó correctamente.",
      });

      setForm({
        branchId: "",
        firstName: "",
        lastName: "",
        email: "",
        specialization: "",
        yearsExperience: "",
        available: true,
      });

      await loadStylists();
    } catch (error) {
      showToast({
        type: "error",
        title: t("business.stylists.errorAdd"),
        message: error instanceof Error ? error.message : en ? "Try again" : "Intenta de nuevo",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const asignarSucursal = async (stylist: Stylist, branchId: string) => {
    try {
      const response = await api("/api/business/stylists", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: stylist.id,
          firstName: stylist.first_name,
          lastName: stylist.last_name,
          email: stylist.email ?? "",
          phone: stylist.phone ?? "",
          specialization: stylist.specialization ?? "",
          yearsExperience: stylist.years_experience ?? "",
          imageUrl: stylist.image_url ?? "",
          available: stylist.available,
          branchId,
        }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? (en ? "Try again" : "Intenta de nuevo"));
      }
      showToast({ type: "success", title: en ? "Branch assigned" : "Sucursal asignada" });
      await loadStylists();
    } catch (error) {
      showToast({
        type: "error",
        title: en ? "Could not assign the branch" : "No se pudo asignar la sucursal",
        message: error instanceof Error ? error.message : undefined,
      });
    }
  };

  const cambiarDisponible = async (stylist: Stylist) => {
    try {
      const response = await api("/api/business/stylists", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: stylist.id,
          firstName: stylist.first_name,
          lastName: stylist.last_name,
          email: stylist.email ?? "",
          phone: stylist.phone ?? "",
          specialization: stylist.specialization ?? "",
          yearsExperience: stylist.years_experience ?? "",
          imageUrl: stylist.image_url ?? "",
          available: !stylist.available,
          branchId: stylist.branch_id,
        }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? (en ? "Try again" : "Intenta de nuevo"));
      }
      showToast({
        type: "success",
        title: !stylist.available
          ? en
            ? "Stylist available"
            : "Estilista disponible"
          : en
            ? "Stylist unavailable"
            : "Estilista no disponible",
      });
      await loadStylists();
    } catch (error) {
      showToast({
        type: "error",
        title: en ? "Could not change availability" : "No se pudo cambiar la disponibilidad",
        message: error instanceof Error ? error.message : undefined,
      });
    }
  };

  const handleDelete = async (id: string): Promise<string | null> => {
    const response = await api("/api/business/stylists", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      return payload.error ?? (en ? "Could not delete. Try again." : "No se pudo eliminar. Intenta de nuevo.");
    }

    showToast({ type: "success", title: t("business.stylists.successDelete") });
    await loadStylists();
    return null;
  };

  return (
    <section className="space-y-6">
      <PageHeader
        meta={en ? "Team" : "Equipo"}
        title={t("business.stylists.title")}
        description={
          en
            ? "Register stylists, toggle availability, and configure their weekly schedules and services."
            : "Registra estilistas, controla su disponibilidad y configura sus horarios y servicios."
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]">
        <article className="@container min-w-0 rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <h3 className="text-lg font-medium text-zinc-900">{en ? "Register stylist" : "Registrar estilista"}</h3>

          <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
            <Campo etiqueta={en ? "Branch" : "Sucursal"}>
              <select
                value={form.branchId}
                onChange={(event) => setForm((current) => ({ ...current, branchId: event.target.value }))}
                className={INPUT_CLASS}
              >
                <option value="">{en ? "Select a branch" : "Selecciona una sucursal"}</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.branch_name}
                  </option>
                ))}
              </select>
            </Campo>

            <div className="grid gap-3 @sm:grid-cols-2">
              <Campo etiqueta={en ? "First name" : "Nombre"}>
                <input
                  value={form.firstName}
                  onChange={(event) => setForm((current) => ({ ...current, firstName: event.target.value }))}
                  maxLength={LIMITES.nombre}
                  placeholder={en ? "First name" : "Nombre"}
                  className={INPUT_CLASS}
                />
              </Campo>
              <Campo etiqueta={en ? "Last name" : "Apellido"}>
                <input
                  value={form.lastName}
                  onChange={(event) => setForm((current) => ({ ...current, lastName: event.target.value }))}
                  maxLength={LIMITES.nombre}
                  placeholder={en ? "Last name" : "Apellido"}
                  className={INPUT_CLASS}
                />
              </Campo>
            </div>

            <Campo etiqueta="Email">
              <input
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                type="email"
                maxLength={LIMITES.correo}
                placeholder="correo@salon.com"
                className={INPUT_CLASS}
              />
            </Campo>

            <div className="grid gap-3 @sm:grid-cols-2">
              <Campo etiqueta={en ? "Specialization" : "Especialidad"}>
                <input
                  value={form.specialization}
                  onChange={(event) => setForm((current) => ({ ...current, specialization: event.target.value }))}
                  maxLength={LIMITES.nombreCorto}
                  placeholder={en ? "e.g. Fade & beard" : "Ej. Barbería y color"}
                  className={INPUT_CLASS}
                />
              </Campo>
              <Campo etiqueta={en ? "Years of experience" : "Años de experiencia"}>
                <input
                  type="number"
                  min="0"
                  max={ANIOS_MAXIMOS}
                  step="1"
                  value={form.yearsExperience}
                  onChange={(event) => setForm((current) => ({ ...current, yearsExperience: event.target.value }))}
                  placeholder="3"
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </Campo>
            </div>

            <div className="flex flex-col gap-4 border-t border-zinc-200/80 pt-4 @md:flex-row @md:items-center @md:justify-between">
              <label className="flex items-center gap-2 min-h-6 text-sm font-medium text-zinc-700">
                <input
                  type="checkbox"
                  checked={form.available}
                  onChange={(event) => setForm((current) => ({ ...current, available: event.target.checked }))}
                  className="h-5 w-5 shrink-0 rounded border-zinc-300 accent-zinc-900"
                />
                {en ? "Available for appointments" : "Disponible para citas"}
              </label>

              <button
                type="submit"
                disabled={isSubmitting || branches.length === 0 || !form.branchId}
                className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-zinc-900 px-5 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 @md:w-auto"
              >
                {isSubmitting ? (en ? "Saving..." : "Guardando...") : en ? "Save stylist" : "Guardar estilista"}
              </button>
            </div>
          </form>
        </article>

        <article className="@container min-w-0 rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-medium text-zinc-900">{en ? "Your team" : "Tu equipo"}</h3>
            <span className="font-mono text-xs text-zinc-500 tabular-nums">{stylists.length}</span>
          </div>

          <div className="mt-5 space-y-3">
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((row) => (
                  <SkeletonBlock key={row} className="h-28 w-full" />
                ))}
              </div>
            ) : stylists.length === 0 ? (
              <EmptyState
                icon={Users}
                title={en ? "No stylists yet" : "Aún no has agregado estilistas"}
                description={
                  branches.length === 0
                    ? en
                      ? "First register at least one branch in Branches to link stylists."
                      : "Primero registra al menos una sucursal en Sucursales para vincular estilistas."
                    : en
                      ? "Register your team members to open bookable time slots."
                      : "Registra a tu equipo para habilitar horarios de reserva."
                }
              />
            ) : (
              stylists.map((stylist) => (
                <div key={stylist.id} className="rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4">
                  <div className="flex flex-col gap-3 @sm:flex-row @sm:items-start @sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-900">
                        {stylist.first_name} {stylist.last_name}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-600">
                        {stylist.specialization || (en ? "No specialization" : "Sin especialidad")}
                      </p>
                      {stylist.branch_id ? (
                        <p className="mt-1 text-xs text-zinc-600">
                          {en ? "Branch:" : "Sucursal:"} <span className="font-medium text-zinc-800">{stylist.branch_name}</span>
                        </p>
                      ) : (
                        <AsignarSucursal sucursales={branches} idioma={language} onAsignar={(branchId) => asignarSucursal(stylist, branchId)} />
                      )}
                      <p className="mt-1 font-mono text-xs text-zinc-500 tabular-nums">
                        {stylist.years_experience
                          ? en
                            ? `${stylist.years_experience} years`
                            : `${stylist.years_experience} años`
                          : en
                            ? "Experience not specified"
                            : "Experiencia no indicada"}
                      </p>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={stylist.available}
                        onClick={() => void cambiarDisponible(stylist)}
                        disabled={!stylist.branch_id}
                        title={en ? "Change availability" : "Cambiar disponibilidad"}
                        className={`mt-2.5 inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
                          stylist.available
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100/70"
                            : "border-zinc-200 bg-zinc-100 text-zinc-700 hover:bg-zinc-200/70"
                        }`}
                      >
                        <span aria-hidden className={`size-1.5 rounded-full ${stylist.available ? "bg-emerald-600" : "bg-zinc-500"}`} />
                        {stylist.available ? (en ? "Available" : "Disponible") : en ? "Unavailable" : "No disponible"}
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5 @sm:shrink-0 @sm:flex-col @sm:items-end">
                      <button
                        type="button"
                        onClick={() => {
                          setAbierto(null);
                          setConfirmando(null);
                          setEditando(editando === stylist.id ? null : stylist.id);
                        }}
                        aria-expanded={editando === stylist.id}
                        className="h-8 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50"
                      >
                        {en ? "Edit" : "Editar"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditando(null);
                          setConfirmando(null);
                          setAbierto((a) => (a === stylist.id ? null : stylist.id));
                        }}
                        className="h-8 rounded-md border border-zinc-200 bg-zinc-900 px-2.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
                      >
                        {abierto === stylist.id
                          ? en
                            ? "Close"
                            : "Cerrar"
                          : en
                            ? "Schedule & services"
                            : "Horario y servicios"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditando(null);
                          setAbierto(null);
                          setConfirmando(stylist.id);
                        }}
                        className="h-8 rounded-md border border-red-200 bg-white px-2.5 text-xs font-medium text-red-700 transition-colors duration-150 hover:bg-red-50"
                      >
                        {en ? "Delete" : "Eliminar"}
                      </button>
                    </div>
                  </div>

                  {confirmando === stylist.id ? (
                    <ConfirmarEliminar
                      nombre={`${stylist.first_name} ${stylist.last_name}`}
                      aviso={
                        en
                          ? "If they have appointments on record, they cannot be deleted: set them as Unavailable instead."
                          : "Si tiene citas registradas no se podrá eliminar: en ese caso márcalo como No disponible."
                      }
                      idioma={language}
                      onCancelar={() => setConfirmando(null)}
                      onConfirmar={async () => {
                        const error = await handleDelete(stylist.id);
                        if (error) return error;
                        setConfirmando(null);
                      }}
                    />
                  ) : null}

                  {stylist.service_ids.length === 0 || stylist.schedule_blocks === 0 ? (
                    <p className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-1.5 text-xs text-amber-900">
                      {en
                        ? "Without services and a schedule this stylist cannot receive appointments."
                        : "Sin servicios ni horario este estilista no puede recibir citas."}
                    </p>
                  ) : null}

                  {editando === stylist.id ? (
                    <EditarEstilista
                      estilista={stylist}
                      sucursales={branches}
                      idioma={language}
                      onCancelar={() => setEditando(null)}
                      onGuardado={async () => {
                        setEditando(null);
                        await loadStylists();
                      }}
                    />
                  ) : null}

                  {abierto === stylist.id ? (
                    <StylistAgendaPanel
                      stylistId={stylist.id}
                      branchId={stylist.branch_id}
                      serviceIds={stylist.service_ids}
                      onSaved={() => void loadStylists()}
                    />
                  ) : null}
                </div>
              ))
            )}

            {!isLoading && branches.length === 0 ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                {en
                  ? "First register at least one branch in the Branches section to link stylists."
                  : "Primero registra al menos una sucursal en la sección de Sucursales para vincular estilistas."}
              </p>
            ) : null}
          </div>
        </article>
      </div>
    </section>
  );
}
