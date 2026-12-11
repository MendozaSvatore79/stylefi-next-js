"use client";

import { useEffect, useState } from "react";
import { CalendarOff, CheckCircle2, ImagePlus, QrCode, Star, Trash2 } from "lucide-react";

import {
  agregarFotoPortafolio,
  bloquearDiaEstilista,
  eliminarFotoPortafolio,
  obtenerMetricasEstilistas,
  obtenerPortafolioEstilista,
  type PortfolioItem,
  registrarCheckinQr,
  type StylistMetricItem,
} from "@/lib/experiencia";

export default function OperacionEstilistasPanel() {
  const [period, setPeriod] = useState<"week" | "month">("month");
  const [metrics, setMetrics] = useState<StylistMetricItem[]>([]);
  const [checkinCode, setCheckinCode] = useState("");
  const [checkinMsg, setCheckinMsg] = useState<string | null>(null);
  const [checkinErr, setCheckinErr] = useState<string | null>(null);

  const [blockStylistId, setBlockStylistId] = useState<string>("");
  const [blockDate, setBlockDate] = useState<string>("");
  const [blockFeedback, setBlockFeedback] = useState<string | null>(null);

  const [portfolioStylistId, setPortfolioStylistId] = useState<string>("");
  const [portfolioItems, setPortfolioItems] = useState<PortfolioItem[]>([]);
  const [newPhotoUrl, setNewPhotoUrl] = useState("");
  const [newPhotoCaption, setNewPhotoCaption] = useState("");

  useEffect(() => {
    let active = true;
    void obtenerMetricasEstilistas(period).then((list) => {
      if (!active) return;
      setMetrics(list);
      if (list.length > 0 && !blockStylistId) {
        setBlockStylistId(list[0].stylistId);
        setPortfolioStylistId(list[0].stylistId);
      }
    });
    return () => {
      active = false;
    };
  }, [period, blockStylistId]);

  useEffect(() => {
    if (!portfolioStylistId) return;
    let active = true;
    void obtenerPortafolioEstilista(portfolioStylistId).then((items) => {
      if (active) setPortfolioItems(items);
    });
    return () => {
      active = false;
    };
  }, [portfolioStylistId]);

  async function handleCheckin() {
    if (!checkinCode.trim()) return;
    setCheckinMsg(null);
    setCheckinErr(null);
    try {
      const res = await registrarCheckinQr(checkinCode);
      setCheckinMsg(
        `Check-in listo: ${res.appointment.clientName} · ${res.appointment.serviceName}`,
      );
      setCheckinCode("");
    } catch (err: unknown) {
      setCheckinErr(err instanceof Error ? err.message : "Código no válido.");
    }
  }

  async function handleQuickBlock() {
    if (!blockStylistId || !blockDate) return;
    setBlockFeedback(null);
    try {
      await bloquearDiaEstilista(blockStylistId, blockDate, "Día bloqueado / vacaciones");
      setBlockFeedback(`Día ${blockDate} bloqueado correctamente.`);
      setBlockDate("");
    } catch (err: unknown) {
      setBlockFeedback(err instanceof Error ? err.message : "No se pudo bloquear.");
    }
  }

  async function handleAddPortfolio() {
    if (!portfolioStylistId || !newPhotoUrl.trim()) return;
    await agregarFotoPortafolio(
      portfolioStylistId,
      newPhotoUrl.trim(),
      newPhotoCaption.trim() || undefined,
    );
    setNewPhotoUrl("");
    setNewPhotoCaption("");
    setPortfolioItems(await obtenerPortafolioEstilista(portfolioStylistId));
  }

  async function handleRemovePortfolio(itemId: string) {
    if (!portfolioStylistId) return;
    await eliminarFotoPortafolio(portfolioStylistId, itemId);
    setPortfolioItems(await obtenerPortafolioEstilista(portfolioStylistId));
  }

  return (
    <section className="space-y-6">
      {/* Check-in rápido por código QR */}
      <div className="rounded-xl border border-zinc-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
        <div className="flex items-center gap-2">
          <QrCode className="size-4 text-zinc-600" strokeWidth={1.5} />
          <h3 className="text-sm font-semibold text-zinc-900">Check-in rápido de llegada (QR)</h3>
        </div>
        <p className="mt-1 text-xs text-zinc-500">
          Escanea o ingresa el código del pase del cliente (ej. SH-1A2B3C4D) para confirmar su
          asistencia y cerrar la cita.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            type="text"
            value={checkinCode}
            onChange={(e) => setCheckinCode(e.target.value.toUpperCase())}
            placeholder="SH-XXXXXXXX"
            className="h-9 flex-1 rounded-lg border border-zinc-200 px-3 font-mono text-sm uppercase text-zinc-900 outline-none focus:border-zinc-900"
          />
          <button
            type="button"
            onClick={() => void handleCheckin()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800"
          >
            <CheckCircle2 className="size-4" />
            Registrar llegada
          </button>
        </div>
        {checkinMsg ? <p className="mt-2 text-xs font-medium text-emerald-700">{checkinMsg}</p> : null}
        {checkinErr ? <p className="mt-2 text-xs text-red-600">{checkinErr}</p> : null}
      </div>

      {/* Métricas por estilista + bloqueo rápido de día */}
      <div className="rounded-xl border border-zinc-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-zinc-900">Métricas por estilista</h3>
          <div className="flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 text-xs">
            {(["week", "month"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`rounded-md px-3 py-1 font-medium ${
                  period === p ? "bg-white text-zinc-900 shadow-xs" : "text-zinc-500"
                }`}
              >
                {p === "week" ? "7 días" : "30 días"}
              </button>
            ))}
          </div>
        </div>

        {metrics.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">Aún no tienes estilistas registrados.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-xs text-zinc-500">
                <tr>
                  <th className="py-2 font-medium">Estilista</th>
                  <th className="py-2 font-medium">Completadas</th>
                  <th className="py-2 font-medium">Ingresos</th>
                  <th className="py-2 font-medium">Calificación</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {metrics.map((m) => (
                  <tr key={m.stylistId}>
                    <td className="py-2.5 font-medium text-zinc-900">{m.name}</td>
                    <td className="py-2.5 font-mono text-zinc-700">{m.completedAppointments}</td>
                    <td className="py-2.5 font-mono text-zinc-900">
                      ${m.revenueMxn.toFixed(2)} MXN
                    </td>
                    <td className="py-2.5">
                      {m.averageRating ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-700">
                          <Star className="size-3.5 fill-amber-400 text-amber-500" />
                          {m.averageRating} ({m.reviewCount})
                        </span>
                      ) : (
                        <span className="text-xs text-zinc-400">Sin reseñas</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Bloqueo rápido de día / vacaciones */}
        {metrics.length > 0 ? (
          <div className="mt-5 border-t border-zinc-100 pt-4">
            <p className="flex items-center gap-1.5 text-xs font-medium text-zinc-700">
              <CalendarOff className="size-3.5" />
              Bloqueo rápido de día / vacaciones
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <select
                value={blockStylistId}
                onChange={(e) => setBlockStylistId(e.target.value)}
                className="h-9 rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900"
              >
                {metrics.map((m) => (
                  <option key={m.stylistId} value={m.stylistId}>
                    {m.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={blockDate}
                onChange={(e) => setBlockDate(e.target.value)}
                className="h-9 rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900"
              />
              <button
                type="button"
                onClick={() => void handleQuickBlock()}
                className="h-9 rounded-lg border border-zinc-900 bg-zinc-900 px-3 text-xs font-medium text-white hover:bg-zinc-800"
              >
                Bloquear día
              </button>
            </div>
            {blockFeedback ? (
              <p className="mt-2 text-xs text-zinc-600">{blockFeedback}</p>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Portafolio de trabajos por estilista (hasta 6 fotos) */}
      {metrics.length > 0 ? (
        <div className="rounded-xl border border-zinc-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900">
              <ImagePlus className="size-4 text-zinc-600" />
              Portafolio de trabajos (máx. 6 fotos)
            </h3>
            <select
              value={portfolioStylistId}
              onChange={(e) => setPortfolioStylistId(e.target.value)}
              className="h-8 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900"
            >
              {metrics.map((m) => (
                <option key={m.stylistId} value={m.stylistId}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <input
              type="url"
              value={newPhotoUrl}
              onChange={(e) => setNewPhotoUrl(e.target.value)}
              placeholder="URL de imagen del corte/trabajo"
              className="h-9 flex-1 rounded-lg border border-zinc-200 px-3 text-xs text-zinc-900 outline-none focus:border-zinc-900"
            />
            <input
              type="text"
              value={newPhotoCaption}
              onChange={(e) => setNewPhotoCaption(e.target.value)}
              placeholder="Descripción breve (opcional)"
              className="h-9 w-48 rounded-lg border border-zinc-200 px-3 text-xs text-zinc-900 outline-none focus:border-zinc-900"
            />
            <button
              type="button"
              disabled={portfolioItems.length >= 6}
              onClick={() => void handleAddPortfolio()}
              className="h-9 rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              Agregar foto
            </button>
          </div>

          {portfolioItems.length > 0 ? (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {portfolioItems.map((item) => (
                <div
                  key={item.id}
                  className="group relative overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.imageUrl}
                    alt={item.caption ?? "Trabajo del estilista"}
                    className="h-28 w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => void handleRemovePortfolio(item.id)}
                    aria-label="Eliminar foto"
                    className="absolute right-1.5 top-1.5 rounded-md bg-zinc-900/80 p-1 text-white"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                  {item.caption ? (
                    <p className="truncate bg-white px-2 py-1 text-xs text-zinc-600">
                      {item.caption}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
