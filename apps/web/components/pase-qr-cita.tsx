"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, QrCode, Star } from "lucide-react";

import {
  crearResenaCita,
  obtenerPaseQrCita,
  type QrPassData,
} from "@/lib/experiencia";
import { buildQrMatrix } from "@/lib/qr-svg";

function QrCodeSvg({ value, label }: { value: string; label: string }) {
  const { path, viewBoxSize } = useMemo(() => {
    const matrix = buildQrMatrix(value);
    const quietZone = 4;
    const size = matrix.length;
    const cmds: string[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (matrix[r][c]) {
          cmds.push(`M${c + quietZone},${r + quietZone}h1v1h-1z`);
        }
      }
    }
    return { path: cmds.join(""), viewBoxSize: size + quietZone * 2 };
  }, [value]);

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
      shapeRendering="crispEdges"
      className="size-28 shrink-0 rounded-lg border border-zinc-200 bg-white p-1"
    >
      <rect width={viewBoxSize} height={viewBoxSize} fill="#ffffff" />
      <path d={path} fill="#18181b" />
    </svg>
  );
}

export function PaseQrCita({ bookingId }: { bookingId: string }) {
  const [pass, setPass] = useState<QrPassData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLoadPass() {
    setLoading(true);
    setError(null);
    try {
      setPass(await obtenerPaseQrCita(bookingId));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "No se pudo generar el pase.");
    } finally {
      setLoading(false);
    }
  }

  if (!pass) {
    return (
      <div className="space-y-1.5">
        <button
          type="button"
          disabled={loading}
          onClick={() => void handleLoadPass()}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-60"
        >
          <QrCode className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
          {loading ? "Generando pase..." : "Ver pase QR"}
        </button>
        {error ? <p className="text-xs text-red-600">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-4 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
      <QrCodeSvg
        value={pass.qrPayload}
        label={`Código QR ${pass.checkinCode}`}
      />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-zinc-600">Pase QR de llegada</span>
          {pass.checkedInAt ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="size-3.5" />
              Check-in realizado
            </span>
          ) : null}
        </div>
        <p className="font-mono text-lg font-semibold tracking-wider text-zinc-900">
          {pass.checkinCode}
        </p>
        <p className="text-xs text-zinc-500">
          Muestra este QR o código al llegar a {pass.businessName} para registrar tu asistencia.
        </p>
      </div>
    </div>
  );
}

export function ResenaCitaForm({
  appointmentId,
  onSaved,
}: {
  appointmentId: string;
  onSaved?: () => void;
}) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (done) {
    return (
      <p className="text-xs font-medium text-emerald-700">
        Gracias por compartir tu reseña verificada.
      </p>
    );
  }

  async function handleSubmit() {
    setSaving(true);
    setError(null);
    try {
      await crearResenaCita({ appointmentId, rating, comment: comment.trim() || undefined });
      setDone(true);
      onSaved?.();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "No se pudo enviar tu reseña.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-zinc-200 bg-white p-4">
      <p className="text-xs font-medium text-zinc-800">Califica tu experiencia</p>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => setRating(star)}
            className="p-1"
            aria-label={`${star} estrellas`}
          >
            <Star
              className={`size-5 ${
                star <= rating ? "fill-amber-400 text-amber-500" : "text-zinc-300"
              }`}
            />
          </button>
        ))}
      </div>
      <textarea
        rows={2}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Cuéntanos cómo fue tu servicio (opcional)"
        className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs text-zinc-900 outline-none focus:border-zinc-900"
      />
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
      <button
        type="button"
        disabled={saving}
        onClick={() => void handleSubmit()}
        className="h-8 rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
      >
        {saving ? "Guardando..." : "Enviar reseña"}
      </button>
    </div>
  );
}
