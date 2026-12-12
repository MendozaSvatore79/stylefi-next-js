"use client";

import { useEffect, useState } from "react";
import { BarChart3, Bell, Download, Tag, Trash2, Users } from "lucide-react";

import {
  crearCuponNegocio,
  descargarCsvCitasNegocio,
  eliminarCuponNegocio,
  guardarNotaCrmCliente,
  notificarListaEsperaNegocio,
  obtenerCrmClientes,
  obtenerCuponesNegocio,
  obtenerListaEsperaNegocio,
  obtenerReportesNegocio,
  type BusinessCoupon,
  type BusinessReportMetrics,
  type CrmClientRow,
  type WaitlistEntry,
} from "@/lib/crecimiento";

type Tab = "reportes" | "crm" | "cupones" | "espera";

export function CrecimientoNegocioPanel() {
  const [tab, setTab] = useState<Tab>("reportes");
  const [metrics, setMetrics] = useState<BusinessReportMetrics | null>(null);
  const [clients, setClients] = useState<CrmClientRow[]>([]);
  const [coupons, setCoupons] = useState<BusinessCoupon[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Nuevo cupón
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [discountValue, setDiscountValue] = useState("15");
  const [startHour, setStartHour] = useState("10:00");
  const [endHour, setEndHour] = useState("14:00");

  // CRM edición rápida
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [crmForm, setCrmForm] = useState({
    hairFormula: "",
    allergies: "",
    preferences: "",
    privateNotes: "",
  });

  useEffect(() => {
    void Promise.all([
      obtenerReportesNegocio(),
      obtenerCrmClientes(),
      obtenerCuponesNegocio(),
      obtenerListaEsperaNegocio(),
    ]).then(([m, c, cp, w]) => {
      setMetrics(m);
      setClients(c);
      setCoupons(cp);
      setWaitlist(w);
    });
  }, []);

  async function handleCreateCoupon(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    try {
      await crearCuponNegocio({
        code,
        title,
        discountType: "percent",
        discountValue: Number(discountValue),
        startHour: startHour || undefined,
        endHour: endHour || undefined,
      });
      setCode("");
      setTitle("");
      setCoupons(await obtenerCuponesNegocio());
      setStatusMsg("Cupón creado.");
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Error al crear cupón.");
    }
  }

  async function handleSaveCrm(clientId: string) {
    setStatusMsg(null);
    try {
      await guardarNotaCrmCliente(clientId, crmForm);
      setClients(await obtenerCrmClientes());
      setEditingClientId(null);
      setStatusMsg("Ficha de cliente actualizada.");
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Error al guardar ficha.");
    }
  }

  return (
    <section className="rounded-xl border border-zinc-200/85 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-medium text-zinc-900">
            Crecimiento, CRM y reportes
          </h2>
          <p className="text-xs text-zinc-500">
            Retención de clientes, promociones en horas valle, lista de espera y exportación CSV
          </p>
        </div>
        <button
          type="button"
          onClick={() => void descargarCsvCitasNegocio()}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
        >
          <Download className="size-3.5" strokeWidth={1.5} />
          Exportar CSV
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 border-b border-zinc-200 pb-3">
        {(
          [
            { id: "reportes", label: "Reportes", Icon: BarChart3 },
            { id: "crm", label: `CRM (${clients.length})`, Icon: Users },
            { id: "cupones", label: `Cupones (${coupons.length})`, Icon: Tag },
            { id: "espera", label: `Espera (${waitlist.length})`, Icon: Bell },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors ${
              tab === id
                ? "border-zinc-900 bg-zinc-900 text-white"
                : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-white"
            }`}
          >
            <Icon className="size-3.5" strokeWidth={1.5} />
            {label}
          </button>
        ))}
      </div>

      {statusMsg ? (
        <p className="mt-3 text-xs font-medium text-zinc-700">{statusMsg}</p>
      ) : null}

      {tab === "reportes" && metrics ? (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
              <p className="text-xs text-zinc-500">Retención</p>
              <p className="mt-1 font-mono text-xl font-medium text-zinc-900 tabular-nums">
                {metrics.summary.retentionRate}%
              </p>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
              <p className="text-xs text-zinc-500">Recurrentes</p>
              <p className="mt-1 font-mono text-xl font-medium text-zinc-900 tabular-nums">
                {metrics.summary.recurringClients}/{metrics.summary.uniqueClients}
              </p>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
              <p className="text-xs text-zinc-500">Completadas</p>
              <p className="mt-1 font-mono text-xl font-medium text-zinc-900 tabular-nums">
                {metrics.summary.completedAppointments}
              </p>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
              <p className="text-xs text-zinc-500">Ingresos</p>
              <p className="mt-1 font-mono text-xl font-medium text-zinc-900 tabular-nums">
                ${metrics.summary.totalRevenue.toFixed(0)}
              </p>
            </div>
          </div>

          {metrics.topServices.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-zinc-600">
                Servicios más rentables
              </p>
              {metrics.topServices.map((s) => (
                <div
                  key={s.serviceName}
                  className="flex items-center justify-between rounded-md border border-zinc-200 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-zinc-900">{s.serviceName}</span>
                  <span className="font-mono text-zinc-600 tabular-nums">
                    {s.bookings} citas · ${s.revenue.toFixed(2)} MXN
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === "crm" ? (
        <div className="mt-4 space-y-2.5">
          {clients.length === 0 ? (
            <p className="text-xs text-zinc-500">Aún no hay clientes registrados en tu agenda.</p>
          ) : (
            clients.slice(0, 12).map((c) => (
              <div
                key={c.client_id}
                className="rounded-lg border border-zinc-200 bg-zinc-50/60 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-zinc-900">
                      {[c.first_name, c.last_name].filter(Boolean).join(" ") || c.email}
                    </p>
                    <p className="font-mono text-xs text-zinc-500 tabular-nums">
                      {c.total_visits} visitas · ${Number(c.total_spent).toFixed(0)} MXN
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingClientId(c.client_id);
                      setCrmForm({
                        hairFormula: c.hair_formula ?? "",
                        allergies: c.allergies ?? "",
                        preferences: c.preferences ?? "",
                        privateNotes: c.private_notes ?? "",
                      });
                    }}
                    className="h-7 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
                  >
                    Editar ficha
                  </button>
                </div>

                {c.hair_formula || c.allergies || c.private_notes ? (
                  <p className="mt-2 text-xs text-zinc-600">
                    {[
                      c.hair_formula ? `Fórmula: ${c.hair_formula}` : null,
                      c.allergies ? `Alergias: ${c.allergies}` : null,
                      c.private_notes ? `Notas: ${c.private_notes}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                ) : null}

                {editingClientId === c.client_id ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <input
                      value={crmForm.hairFormula}
                      onChange={(e) =>
                        setCrmForm((p) => ({ ...p, hairFormula: e.target.value }))
                      }
                      placeholder="Fórmula de tinte / corte"
                      className="h-9 rounded-md border border-zinc-200 bg-white px-2.5 text-xs"
                    />
                    <input
                      value={crmForm.allergies}
                      onChange={(e) =>
                        setCrmForm((p) => ({ ...p, allergies: e.target.value }))
                      }
                      placeholder="Alergias o sensibilidad"
                      className="h-9 rounded-md border border-zinc-200 bg-white px-2.5 text-xs"
                    />
                    <input
                      value={crmForm.privateNotes}
                      onChange={(e) =>
                        setCrmForm((p) => ({ ...p, privateNotes: e.target.value }))
                      }
                      placeholder="Notas privadas del estilista"
                      className="h-9 rounded-md border border-zinc-200 bg-white px-2.5 text-xs sm:col-span-2"
                    />
                    <div className="flex gap-2 sm:col-span-2">
                      <button
                        type="button"
                        onClick={() => void handleSaveCrm(c.client_id)}
                        className="h-8 rounded-md bg-zinc-900 px-3 text-xs font-medium text-white"
                      >
                        Guardar ficha
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingClientId(null)}
                        className="h-8 rounded-md border border-zinc-200 bg-white px-3 text-xs text-zinc-700"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      ) : null}

      {tab === "cupones" ? (
        <div className="mt-4 space-y-4">
          <form onSubmit={(e) => void handleCreateCoupon(e)} className="grid gap-2 sm:grid-cols-5">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Código (ej. VALLE15)"
              required
              className="h-9 rounded-md border border-zinc-200 px-2.5 text-xs"
            />
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Promoción"
              required
              className="h-9 rounded-md border border-zinc-200 px-2.5 text-xs sm:col-span-2"
            />
            <input
              type="number"
              min={5}
              max={80}
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              placeholder="% Desc."
              className="h-9 rounded-md border border-zinc-200 px-2.5 font-mono text-xs tabular-nums"
            />
            <button
              type="submit"
              className="h-9 rounded-md bg-zinc-900 px-3 text-xs font-medium text-white"
            >
              Crear cupón
            </button>
            <input
              value={startHour}
              onChange={(e) => setStartHour(e.target.value)}
              placeholder="Desde (10:00)"
              className="h-9 rounded-md border border-zinc-200 px-2.5 font-mono text-xs tabular-nums"
            />
            <input
              value={endHour}
              onChange={(e) => setEndHour(e.target.value)}
              placeholder="Hasta (14:00)"
              className="h-9 rounded-md border border-zinc-200 px-2.5 font-mono text-xs tabular-nums"
            />
          </form>

          <div className="space-y-2">
            {coupons.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-lg border border-zinc-200 px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-mono font-semibold text-zinc-900">{c.code}</span>{" "}
                  <span className="text-zinc-600">
                    · {c.title} ({c.discount_value}%
                    {c.start_hour && c.end_hour ? ` · ${c.start_hour}–${c.end_hour}` : ""})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void eliminarCuponNegocio(c.id).then(() =>
                      setCoupons((prev) => prev.filter((x) => x.id !== c.id)),
                    );
                  }}
                  className="text-zinc-400 hover:text-red-600"
                  aria-label="Eliminar cupón"
                >
                  <Trash2 className="size-4" strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {tab === "espera" ? (
        <div className="mt-4 space-y-2">
          {waitlist.length === 0 ? (
            <p className="text-xs text-zinc-500">Sin clientes en lista de espera actualmente.</p>
          ) : (
            waitlist.map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between rounded-lg border border-zinc-200 px-3 py-2.5 text-xs"
              >
                <div>
                  <p className="font-medium text-zinc-900">
                    {[w.first_name, w.last_name].filter(Boolean).join(" ") || w.email}
                  </p>
                  <p className="font-mono text-zinc-500 tabular-nums">
                    {w.service_name ?? "Servicio"} · {w.preferred_date}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void notificarListaEsperaNegocio(w.id).then(() =>
                      setStatusMsg("Cliente notificado en tiempo real."),
                    );
                  }}
                  className="h-7 rounded-md bg-zinc-900 px-2.5 text-xs font-medium text-white"
                >
                  Avisar hueco
                </button>
              </div>
            ))
          )}
        </div>
      ) : null}
    </section>
  );
}
