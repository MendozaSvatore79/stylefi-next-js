"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, X } from "lucide-react";

import { useToast } from "@/components/toast";
import { api } from "@/lib/api";
import { avisoDeCitasAfectadas, resumenDelCambio, type CitaAfectada } from "@/lib/ausencias";
import { useLanguage } from "@/lib/language-context";

type Servicio = { id: string; service_name: string; branch_id: string | null; duration_minutes: number | null };
type Bloque = { dayOfWeek: number; start: string; end: string };
type Ausencia = {
  id: string;
  starts_at: string;
  ends_at: string;
  reason: string | null;
  /** Citas que el estilista todavía tiene dentro de la ausencia (decisión del 2026-12-02). */
  affectedAppointments?: CitaAfectada[];
};

const DIAS = {
  es: ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"],
  en: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
};

async function pedir<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await api(url, { cache: "no-store", headers: { "Content-Type": "application/json" }, ...init });
  const datos = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(datos.error ?? "Error");
  return datos;
}

export default function StylistAgendaPanel({
  stylistId,
  branchId,
  serviceIds,
  onSaved,
}: {
  stylistId: string;
  branchId: string | null;
  serviceIds: string[];
  onSaved: () => void;
}) {
  const { showToast } = useToast();
  const { language } = useLanguage();
  const en = language === "en";
  const LANG = en ? "en" : "es";

  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [elegidos, setElegidos] = useState<string[]>(serviceIds);
  const [bloques, setBloques] = useState<Bloque[]>([]);
  const [ausencias, setAusencias] = useState<Ausencia[]>([]);
  const [nueva, setNueva] = useState({ startsAt: "", endsAt: "", reason: "" });
  const [guardando, setGuardando] = useState<string | null>(null);

  const fechaHora = useMemo(
    () =>
      new Intl.DateTimeFormat(en ? "en-US" : "es-MX", {
        timeZone: "America/Mexico_City",
        dateStyle: "medium",
        timeStyle: "short",
      }),
    [en],
  );

  useEffect(() => {
    let active = true;
    void Promise.all([
      pedir<{ services: Servicio[] }>("/api/business/services"),
      pedir<{ blocks: Bloque[] }>(`/api/business/stylists/schedule?stylistId=${stylistId}`),
      pedir<{ absences: Ausencia[] }>(`/api/business/stylists/absences?stylistId=${stylistId}`),
    ])
      .then(([s, b, a]) => {
        if (!active) return;
        setServicios(s.services ?? []);
        setBloques(b.blocks ?? []);
        setAusencias(a.absences ?? []);
      })
      .catch(() => {
        if (active) {
          showToast({
            type: "error",
            title: en ? "Could not load schedule" : "No se pudo cargar la agenda",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [en, showToast, stylistId]);

  const avisar = (ok: boolean, mensaje: string) =>
    showToast({
      type: ok ? "success" : "error",
      title: ok ? (en ? "Saved" : "Guardado") : en ? "Could not save" : "No se pudo guardar",
      message: mensaje,
    });

  /** Si la acción devuelve un texto, ese es el aviso de éxito; si no, `exito`. */
  async function guardar(que: string, accion: () => Promise<unknown>, exito: string) {
    setGuardando(que);
    try {
      const mensaje = await accion();
      avisar(true, typeof mensaje === "string" ? mensaje : exito);
      onSaved();
    } catch (error) {
      avisar(false, error instanceof Error ? error.message : "");
    } finally {
      setGuardando(null);
    }
  }

  /** Mueve las citas de la ausencia a otros estilistas libres a la misma hora; las que quedan se siguen mostrando. */
  async function moverCitas(ausenciaId: string) {
    setGuardando(`mover-${ausenciaId}`);
    try {
      const d = await pedir<{ moved: number; remaining: CitaAfectada[] }>("/api/business/appointments/cambiar-estilista", {
        method: "POST",
        body: JSON.stringify({ absenceId: ausenciaId }),
      });
      setAusencias((xs) => xs.map((x) => (x.id === ausenciaId ? { ...x, affectedAppointments: d.remaining } : x)));
      showToast({
        type: d.remaining.length > 0 ? "info" : "success",
        title: en ? "Stylist change" : "Cambio de estilista",
        message: resumenDelCambio(d.moved, d.remaining.length, LANG),
      });
      onSaved();
    } catch (error) {
      avisar(false, error instanceof Error ? error.message : "");
    } finally {
      setGuardando(null);
    }
  }

  const disponibles = branchId ? servicios.filter((s) => s.branch_id === branchId) : [];
  const dias = DIAS[en ? "en" : "es"];

  return (
    <div className="mt-4 min-w-0 space-y-5 rounded-xl border border-zinc-200 bg-white p-4">
      <section>
        <h4 className="text-xs font-medium text-zinc-900">{en ? "Services this stylist offers" : "Servicios asignados"}</h4>
        {disponibles.length === 0 ? (
          <p className="mt-2 text-xs text-zinc-500">
            {!branchId
              ? en
                ? "Assign a branch to this stylist first."
                : "Primero asígnale una sucursal a este estilista."
              : en
                ? "This branch has no services yet. Create them in Services."
                : "Esta sucursal aún no tiene servicios. Créalos en Servicios."}
          </p>
        ) : (
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {disponibles.map((s) => (
              <label key={s.id} className="flex items-center gap-2 text-xs text-zinc-700">
                <input
                  type="checkbox"
                  checked={elegidos.includes(s.id)}
                  onChange={() => setElegidos((e) => (e.includes(s.id) ? e.filter((x) => x !== s.id) : [...e, s.id]))}
                  className="size-4 rounded border-zinc-300 accent-zinc-900"
                />
                {s.service_name}
              </label>
            ))}
          </div>
        )}
        <button
          type="button"
          disabled={guardando !== null}
          onClick={() =>
            void guardar(
              "servicios",
              () =>
                pedir("/api/business/stylists/services", {
                  method: "PUT",
                  body: JSON.stringify({ stylistId, serviceIds: elegidos.filter((id) => disponibles.some((s) => s.id === id)) }),
                }),
              en ? "Services updated." : "Servicios actualizados.",
            )
          }
          className="mt-3 h-8 rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800 disabled:opacity-50"
        >
          {guardando === "servicios" ? (en ? "Saving..." : "Guardando...") : en ? "Save services" : "Guardar servicios"}
        </button>
      </section>

      <section className="border-t border-zinc-200/80 pt-4">
        <h4 className="text-xs font-medium text-zinc-900">{en ? "Weekly schedule" : "Horario semanal"}</h4>
        <p className="mt-1 text-xs text-zinc-500">
          {en
            ? "Add one or more blocks per day. Gaps act as breaks; days without blocks are days off."
            : "Agrega uno o más bloques por día. Los huecos funcionan como descanso; un día sin bloques es libre."}
        </p>
        <div className="mt-3 grid gap-2">
          {dias.map((nombre, dia) => (
            <div key={dia} className="flex min-w-0 flex-wrap items-center gap-2 rounded-lg border border-zinc-200/70 bg-zinc-50/70 px-3 py-2">
              <span className="w-24 shrink-0 text-xs font-medium text-zinc-700">{nombre}</span>
              {bloques.map((b, i) =>
                b.dayOfWeek !== dia ? null : (
                  <span key={i} className="grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-center gap-1 sm:flex sm:w-auto">
                    <input
                      type="time"
                      step={300}
                      value={b.start}
                      aria-label={`${nombre} ${en ? "start" : "inicio"}`}
                      onChange={(e) => setBloques((bs) => bs.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))}
                      className="h-8 w-full min-w-0 rounded-md border border-zinc-200 bg-white px-2 font-mono text-xs text-zinc-900 sm:w-auto tabular-nums"
                    />
                    <span className="text-zinc-400">–</span>
                    <input
                      type="time"
                      step={300}
                      value={b.end}
                      aria-label={`${nombre} ${en ? "end" : "fin"}`}
                      onChange={(e) => setBloques((bs) => bs.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))}
                      className="h-8 w-full min-w-0 rounded-md border border-zinc-200 bg-white px-2 font-mono text-xs text-zinc-900 sm:w-auto tabular-nums"
                    />
                    <button
                      type="button"
                      aria-label={en ? "Remove block" : "Quitar bloque"}
                      onClick={() => setBloques((bs) => bs.filter((_, j) => j !== i))}
                      className="inline-flex size-7 items-center justify-center rounded-md text-zinc-400 transition-colors duration-150 hover:bg-red-50 hover:text-red-700"
                    >
                      <X className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </span>
                ),
              )}
              <button
                type="button"
                onClick={() => setBloques((bs) => [...bs, { dayOfWeek: dia, start: "10:00", end: "14:00" }])}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-dashed border-zinc-300 bg-white px-2 text-xs font-medium text-zinc-600 transition-colors duration-150 hover:border-zinc-500 hover:text-zinc-900"
              >
                <Plus className="size-3" strokeWidth={1.5} aria-hidden="true" />
                {en ? "Block" : "Bloque"}
              </button>
              {!bloques.some((b) => b.dayOfWeek === dia) ? (
                <span className="text-xs text-zinc-400">{en ? "Day off" : "Día libre"}</span>
              ) : null}
            </div>
          ))}
        </div>
        <button
          type="button"
          disabled={guardando !== null}
          onClick={() =>
            void guardar(
              "horario",
              async () => {
                const d = await pedir<{ blocks: Bloque[] }>("/api/business/stylists/schedule", {
                  method: "PUT",
                  body: JSON.stringify({ stylistId, blocks: bloques }),
                });
                setBloques(d.blocks);
              },
              en ? "Schedule updated." : "Horario actualizado.",
            )
          }
          className="mt-3 h-8 rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800 disabled:opacity-50"
        >
          {guardando === "horario" ? (en ? "Saving..." : "Guardando...") : en ? "Save schedule" : "Guardar horario"}
        </button>
      </section>

      <section className="border-t border-zinc-200/80 pt-4">
        <h4 className="text-xs font-medium text-zinc-900">{en ? "Time off" : "Ausencias"}</h4>
        <p className="mt-1 text-xs text-zinc-500">
          {en
            ? "Vacation or unavailable blocks: clients cannot book during these intervals."
            : "Vacaciones o bloqueos puntuales: en estos intervalos no se puede reservar."}
        </p>
        <ul className="mt-2.5 space-y-1.5">
          {ausencias.map((a) => (
            <li key={a.id} className="rounded-lg border border-zinc-200/70 bg-zinc-50/70 px-3 py-2 text-xs">
              <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-zinc-800 tabular-nums">
                {fechaHora.format(new Date(a.starts_at))} – {fechaHora.format(new Date(a.ends_at))}
                {a.reason ? <span className="font-sans text-zinc-500"> · {a.reason}</span> : null}
              </span>
              <button
                type="button"
                onClick={() =>
                  void guardar(
                    "ausencia",
                    async () => {
                      await pedir("/api/business/stylists/absences", { method: "DELETE", body: JSON.stringify({ id: a.id }) });
                      setAusencias((xs) => xs.filter((x) => x.id !== a.id));
                    },
                    en ? "Time off removed." : "Ausencia quitada.",
                  )
                }
                className="text-xs font-medium text-red-700 hover:underline"
              >
                {en ? "Remove" : "Quitar"}
              </button>
              </div>
              {avisoDeCitasAfectadas(a.affectedAppointments?.length ?? 0, LANG) ? (
                <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-amber-900">
                  <p className="font-medium">{avisoDeCitasAfectadas(a.affectedAppointments?.length ?? 0, LANG)}</p>
                  <ul className="mt-1.5 space-y-0.5">
                    {(a.affectedAppointments ?? []).map((c) => (
                      <li key={c.id}>
                        <span className="font-mono tabular-nums">{fechaHora.format(new Date(c.scheduled_at))}</span> · {c.service_name} ·{" "}
                        {c.client_name}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <button
                      type="button"
                      disabled={guardando !== null}
                      onClick={() => void moverCitas(a.id)}
                      className="h-8 rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800 disabled:opacity-50"
                    >
                      {guardando === `mover-${a.id}`
                        ? en
                          ? "Moving..."
                          : "Moviendo..."
                        : en
                          ? "Move to another stylist"
                          : "Mover a otro estilista"}
                    </button>
                    <Link href="/dashboard/negocio/citas" className="font-medium underline underline-offset-2">
                      {en ? "Reschedule or cancel in Appointments" : "Reagendar o cancelar en Citas"}
                    </Link>
                  </div>
                  <p className="mt-1.5 text-amber-800/90">
                    {en
                      ? "Each appointment keeps its time with a free stylist who offers the service. The client gets an email and can cancel up to the appointment time; if they paid by card, with a full refund."
                      : "Cada cita conserva su hora con un estilista libre que haga el servicio. El cliente recibe un correo y puede cancelar hasta la hora de la cita; si pagó con tarjeta, con reembolso completo."}
                  </p>
                </div>
              ) : null}
            </li>
          ))}
          {ausencias.length === 0 ? <li className="text-xs text-zinc-500">{en ? "No upcoming time off." : "Sin ausencias próximas."}</li> : null}
        </ul>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <input
            type="datetime-local"
            step={300}
            value={nueva.startsAt}
            aria-label={en ? "From" : "Desde"}
            onChange={(e) => setNueva({ ...nueva, startsAt: e.target.value })}
            className="h-9 w-full min-w-0 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900"
          />
          <input
            type="datetime-local"
            step={300}
            value={nueva.endsAt}
            aria-label={en ? "Until" : "Hasta"}
            onChange={(e) => setNueva({ ...nueva, endsAt: e.target.value })}
            className="h-9 w-full min-w-0 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900"
          />
          <input
            value={nueva.reason}
            maxLength={120}
            placeholder={en ? "Reason (optional)" : "Motivo (opcional)"}
            onChange={(e) => setNueva({ ...nueva, reason: e.target.value })}
            className="h-9 w-full min-w-0 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 placeholder:text-zinc-400"
          />
          <button
            type="button"
            disabled={guardando !== null || !nueva.startsAt || !nueva.endsAt}
            onClick={() =>
              void guardar(
                "ausencia",
                async () => {
                  const d = await pedir<{ absence: Ausencia }>("/api/business/stylists/absences", {
                    method: "POST",
                    body: JSON.stringify({ stylistId, ...nueva }),
                  });
                  setAusencias((xs) => [...xs, d.absence].sort((x, y) => x.starts_at.localeCompare(y.starts_at)));
                  setNueva({ startsAt: "", endsAt: "", reason: "" });
                  const n = d.absence.affectedAppointments?.length ?? 0;
                  return n > 0
                    ? en
                      ? `Time off added. It has ${n} ${n === 1 ? "appointment" : "appointments"}: review ${n === 1 ? "it" : "them"} below.`
                      : `Ausencia agregada. Tiene ${n} ${n === 1 ? "cita" : "citas"}: ${n === 1 ? "revísala" : "revísalas"} abajo.`
                    : null;
                },
                en ? "Time off added." : "Ausencia agregada.",
              )
            }
            className="h-9 rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800 disabled:opacity-50"
          >
            {en ? "Add time off" : "Agregar ausencia"}
          </button>
        </div>
      </section>
    </div>
  );
}
