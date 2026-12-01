"use client";

import { useCallback, useEffect, useState } from "react";
import { Calendar, CalendarClock, Check, Loader2, MapPin } from "lucide-react";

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
import { EmptyState, PageHeader, SkeletonBlock } from "@/components/ui/estado-interfaz";
import { useToast } from "@/components/toast";
import { colorEstado, etiquetaDeCita, etiquetaEstado, fechaHoraCita } from "@stylefi/shared";
import { api } from "@/lib/api";
import { avisoCitasPorCerrar, citasPorCerrar, esPorCerrar, esSinConfirmar } from "@/lib/citas-por-cerrar";
import { useLanguage } from "@/lib/language-context";

type Appointment = {
  id: string;
  service_name: string;
  scheduled_at: string;
  status: "pending" | "confirmed" | "completed" | "cancelled" | "no_show";
  total_amount: string;
  payment_provider: string | null;
  stylist_first_name: string | null;
  stylist_last_name: string | null;
  branch_name?: string | null;
  notes: string | null;
  first_name: string;
  last_name: string;
  email: string;
};

function estadosPermitidos(cita: Appointment): Array<Appointment["status"]> {
  if (cita.status !== "pending" && cita.status !== "confirmed") return [cita.status];
  const yaPaso = new Date(cita.scheduled_at).getTime() <= Date.now();
  return [
    cita.status,
    ...(cita.status === "pending" ? (["confirmed"] as const) : []),
    ...(yaPaso ? (["completed", "no_show"] as const) : []),
    "cancelled" as const,
  ];
}

export default function NegocioCitasPage() {
  const { showToast } = useToast();
  const { language } = useLanguage();
  const en = language === "en";

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingStatusId, setLoadingStatusId] = useState<string | null>(null);
  const [savedStatusId, setSavedStatusId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | Appointment["status"]>("all");
  const [pendingCancel, setPendingCancel] = useState<Appointment | null>(null);

  const loadAppointments = useCallback(async () => {
    try {
      const response = await api("/api/business/appointments", { cache: "no-store" });
      if (!response.ok) {
        showToast({
          type: "error",
          title: en ? "Could not load appointments" : "No se pudieron cargar las citas",
          message: en ? "Try again." : "Intenta de nuevo.",
        });
        return;
      }
      const payload = (await response.json()) as { appointments: Appointment[] };
      setAppointments(payload.appointments ?? []);
    } catch {
      showToast({
        type: "error",
        title: en ? "Connection error" : "Error de conexión",
        message: en ? "Could not load appointments." : "No pudimos cargar las citas.",
      });
    } finally {
      setIsLoading(false);
    }
  }, [en, showToast]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await api("/api/business/appointments", { cache: "no-store" });
        if (!active) return;
        if (!response.ok) {
          showToast({
            type: "error",
            title: en ? "Could not load appointments" : "No se pudieron cargar las citas",
            message: en ? "Try again." : "Intenta de nuevo.",
          });
          return;
        }
        const payload = (await response.json()) as { appointments: Appointment[] };
        setAppointments(payload.appointments ?? []);
      } catch {
        if (active) {
          showToast({
            type: "error",
            title: en ? "Connection error" : "Error de conexión",
            message: en ? "Could not load appointments." : "No pudimos cargar las citas.",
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

  const updateStatus = async (appointmentId: string, status: Appointment["status"]) => {
    const previousAppointments = appointments;
    try {
      setLoadingStatusId(appointmentId);
      setAppointments((current) =>
        current.map((appointment) => (appointment.id === appointmentId ? { ...appointment, status } : appointment)),
      );

      const response = await api("/api/business/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId, status }),
      });

      const payload = (await response.json()) as { error?: string; refund?: number };
      if (!response.ok) {
        throw new Error(payload.error ?? (en ? "Could not update status." : "No se pudo actualizar el estado."));
      }

      const reembolso = Number(payload.refund ?? 0);
      showToast({
        type: "success",
        title: en ? "Status updated" : "Estado actualizado",
        message:
          reembolso > 0
            ? en
              ? `$${reembolso.toFixed(2)} MXN returned to the client's wallet.`
              : `Se devolvieron $${reembolso.toFixed(2)} MXN al monedero del cliente.`
            : undefined,
      });

      setSavedStatusId(appointmentId);
      window.setTimeout(() => {
        setSavedStatusId((current) => (current === appointmentId ? null : current));
      }, 1800);

      void loadAppointments();
    } catch (error) {
      setAppointments(previousAppointments);
      showToast({
        type: "error",
        title: en ? "Error updating status" : "Error actualizando estado",
        message: error instanceof Error ? error.message : en ? "Try again" : "Intenta de nuevo",
      });
    } finally {
      setLoadingStatusId(null);
    }
  };

  const handleStatusRequest = (appointment: Appointment, status: Appointment["status"]) => {
    if (status === "cancelled") {
      setPendingCancel(appointment);
      return;
    }
    void updateStatus(appointment.id, status);
  };

  const tarjeta = (appointment: Appointment) => {
    const porCerrar = esPorCerrar(appointment);
    const sinConfirmar = esSinConfirmar(appointment);
    return (
      <div
        key={appointment.id}
        data-cita-cierre={porCerrar ? "por-cerrar" : sinConfirmar ? "sin-confirmar" : undefined}
        className={`rounded-xl border p-4 ${
          porCerrar ? "border-amber-300 bg-amber-50/40" : "border-zinc-200/80 bg-zinc-50/50"
        }`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium text-zinc-900">
                {appointment.service_name}
                {appointment.stylist_first_name ? (
                  <span className="font-normal text-zinc-500">
                    {" · "}
                    {en ? "with" : "con"} {appointment.stylist_first_name} {appointment.stylist_last_name ?? ""}
                  </span>
                ) : null}
              </p>
              <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${colorEstado(appointment.status)}`}>
                {etiquetaEstado(appointment.status, language)}
              </span>
            </div>

            <p className="text-xs text-zinc-700">
              {en ? "Client:" : "Cliente:"} <span className="font-medium">{appointment.first_name} {appointment.last_name}</span>{" "}
              <span className="text-zinc-500">({appointment.email})</span>
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-zinc-600">
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <Calendar className="size-3.5 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
                {fechaHoraCita(appointment.scheduled_at, language)}
              </span>
              <span
                data-sucursal-cita
                className={`inline-flex items-center gap-1 font-medium ${
                  appointment.branch_name ? "text-zinc-700" : "text-amber-800"
                }`}
              >
                <MapPin className="size-3.5 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
                {appointment.branch_name
                  ? `${en ? "Branch:" : "Sucursal:"} ${appointment.branch_name}`
                  : en
                    ? "No branch (deleted)"
                    : "Sin sucursal (eliminada)"}
              </span>
              <span className="font-mono font-medium text-zinc-900 tabular-nums">
                ${Number(appointment.total_amount).toFixed(2)} MXN
              </span>
            </div>

            {sinConfirmar ? (
              <span data-sin-confirmar className="mt-1.5 inline-block rounded-md border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                {etiquetaDeCita(appointment, language)}
              </span>
            ) : null}

            {appointment.notes ? (
              <p className="pt-1 text-xs text-zinc-500">
                {en ? "Notes:" : "Notas:"} {appointment.notes}
              </p>
            ) : null}
          </div>

          <div className="w-full shrink-0 sm:w-52">
            {porCerrar || sinConfirmar ? (
              <div data-cerrar-rapido className="mb-2.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void updateStatus(appointment.id, "completed")}
                  disabled={loadingStatusId === appointment.id}
                  className="h-8 rounded-lg bg-zinc-900 px-2.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800 disabled:opacity-50"
                >
                  {etiquetaEstado("completed", language)}
                </button>
                <button
                  type="button"
                  onClick={() => void updateStatus(appointment.id, "no_show")}
                  disabled={loadingStatusId === appointment.id}
                  className="h-8 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50 disabled:opacity-50"
                >
                  {etiquetaEstado("no_show", language)}
                </button>
              </div>
            ) : null}

            <label className="mb-1 block text-xs font-medium text-zinc-500">{en ? "Status" : "Estado"}</label>
            <select
              value={appointment.status}
              onChange={(event) => handleStatusRequest(appointment, event.target.value as Appointment["status"])}
              disabled={loadingStatusId === appointment.id || estadosPermitidos(appointment).length === 1}
              className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none transition-colors duration-150 focus:border-zinc-900 disabled:bg-zinc-100 disabled:text-zinc-500"
            >
              {estadosPermitidos(appointment).map((status) => (
                <option key={status} value={status}>
                  {etiquetaEstado(status, language)}
                </option>
              ))}
            </select>

            {loadingStatusId === appointment.id ? (
              <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-zinc-500">
                <Loader2 className="size-3.5 animate-spin" strokeWidth={1.5} aria-hidden="true" />
                {en ? "Syncing..." : "Guardando..."}
              </p>
            ) : null}

            {savedStatusId === appointment.id ? (
              <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <Check className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                {en ? "Saved" : "Guardado"}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    );
  };

  const porCerrar = citasPorCerrar(appointments);
  const demas = appointments.filter((a) => !esPorCerrar(a));
  const filteredDemas = statusFilter === "all" ? demas : demas.filter((a) => a.status === statusFilter);
  const aviso = avisoCitasPorCerrar(porCerrar.length, en ? "en" : "es");

  return (
    <section className="space-y-6">
      <PageHeader
        meta={en ? "Schedule" : "Agenda"}
        title={en ? "Appointment management" : "Gestión de citas"}
        description={
          en
            ? "Confirm, close completed visits, or cancel bookings across your branches."
            : "Confirma, cierra visitas concluidas o cancela reservas en tus sucursales."
        }
      />

      {porCerrar.length > 0 ? (
        <article data-seccion-por-cerrar className="rounded-xl border border-amber-200 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <h3 className="text-base font-medium text-zinc-900">
            {language === "en" ? "Appointments to close" : "Citas por cerrar"} ({porCerrar.length})
          </h3>
          {aviso ? (
            <p role="status" data-citas-por-cerrar className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-900">
              {aviso}
            </p>
          ) : null}
          <div className="mt-4 space-y-3">{porCerrar.map(tarjeta)}</div>
        </article>
      ) : null}

      <article className="rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-medium text-zinc-900">
            {en ? "All appointments" : "Todas las citas"}{" "}
            <span className="font-mono text-xs text-zinc-500 tabular-nums">({filteredDemas.length})</span>
          </h3>

          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-zinc-100 p-1">
            {(["all", "confirmed", "pending", "completed", "cancelled", "no_show"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 ${
                  statusFilter === status
                    ? "bg-white text-zinc-900 shadow-[0_1px_2px_rgba(24,24,27,0.06)]"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                {status === "all" ? (en ? "All" : "Todas") : etiquetaEstado(status, language)}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((row) => (
                <SkeletonBlock key={row} className="h-28 w-full" />
              ))}
            </div>
          ) : appointments.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title={en ? "No appointments yet" : "Aún no tienes citas registradas"}
              description={
                en
                  ? "Once clients book your services, appointments will appear here."
                  : "Cuando tus clientes reserven un servicio, sus citas aparecerán aquí."
              }
            />
          ) : filteredDemas.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/60 px-4 py-6 text-center text-sm text-zinc-500">
              {en ? "No appointments in this status." : "No hay citas con este estado."}
            </p>
          ) : statusFilter === "all" ? (
            <>{demas.map(tarjeta)}</>
          ) : (
            <>{filteredDemas.map(tarjeta)}</>
          )}
        </div>
      </article>

      <AlertDialog open={pendingCancel !== null} onOpenChange={(open) => !open && setPendingCancel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{en ? "Cancel this appointment?" : "¿Cancelar esta cita?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingCancel?.payment_provider === "wallet" && Number(pendingCancel.total_amount) > 0
                ? en
                  ? "The client will automatically receive a full refund to their wallet balance."
                  : "Al cliente se le reembolsará el monto completo automáticamente a su monedero."
                : en
                  ? "This booking will be marked as cancelled and cannot be reopened."
                  : "Esta reserva pasará a estado cancelado y ya no podrá reactivarse."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{en ? "Keep appointment" : "Volver"}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-700 text-white hover:bg-red-800"
              onClick={() => {
                const target = pendingCancel;
                setPendingCancel(null);
                if (target) void updateStatus(target.id, "cancelled");
              }}
            >
              {en ? "Cancel appointment" : "Cancelar cita"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
