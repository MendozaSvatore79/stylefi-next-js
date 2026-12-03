"use client";

import { TrendingDown, TrendingUp } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export type WeeklyActivity = {
  bars: number[];
  totalCurrentWeek: number;
  totalPreviousWeek: number;
  changePercent: number;
  trendLabel: string;
};

type ResumenGraficaProps = {
  actividad: WeeklyActivity | null;
  cargando: boolean;
  idioma: "es" | "en";
};

function etiquetasUltimos7Dias(idioma: "es" | "en"): string[] {
  const locale = idioma === "en" ? "en-US" : "es-MX";
  const hoy = new Date();
  const dias: string[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const fecha = new Date(hoy);
    fecha.setDate(hoy.getDate() - i);
    const corto = fecha.toLocaleDateString(locale, { weekday: "short" }).replace(/\.$/, "");
    dias.push(corto.charAt(0).toUpperCase() + corto.slice(1));
  }
  return dias;
}

export default function ResumenGrafica({ actividad, cargando, idioma }: ResumenGraficaProps) {
  const en = idioma === "en";
  const barras = actividad?.bars?.length === 7 ? actividad.bars : [8, 8, 8, 8, 8, 8, 8];
  const etiquetas = etiquetasUltimos7Dias(idioma);
  const delta = actividad?.changePercent ?? 0;
  const positivo = delta >= 0;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle>{en ? "Weekly booking activity" : "Actividad semanal de reservas"}</CardTitle>
          <CardDescription>
            {en
              ? "Relative appointment volume over the last 7 days compared to the prior week."
              : "Volumen relativo de citas en los últimos 7 días frente a la semana anterior."}
          </CardDescription>
        </div>
        {actividad ? (
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="font-mono text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
                {actividad.totalCurrentWeek}
              </p>
              <p className="text-xs text-zinc-500 tabular-nums">
                {en ? `vs ${actividad.totalPreviousWeek} prev. wk` : `vs ${actividad.totalPreviousWeek} sem. ant.`}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium tabular-nums ${
                positivo
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {positivo ? (
                <TrendingUp className="size-3.5" strokeWidth={1.5} />
              ) : (
                <TrendingDown className="size-3.5" strokeWidth={1.5} />
              )}
              {delta >= 0 ? `+${delta}%` : `${delta}%`}
            </span>
          </div>
        ) : null}
      </CardHeader>
      <CardContent>
        {cargando && !actividad ? (
          <div className="grid h-44 grid-cols-7 items-end gap-3 pt-4">
            {Array.from({ length: 7 }).map((_, idx) => (
              <div key={idx} className="flex h-full flex-col items-center justify-end gap-2">
                <div className="h-16 w-full rounded-t-md bg-zinc-100" />
                <div className="h-3 w-8 rounded bg-zinc-100" />
              </div>
            ))}
          </div>
        ) : (
          <div
            role="img"
            aria-label={
              en
                ? `Weekly bookings: ${actividad?.totalCurrentWeek ?? 0} this week`
                : `Reservas semanales: ${actividad?.totalCurrentWeek ?? 0} esta semana`
            }
            className="grid h-44 grid-cols-7 items-end gap-3 border-b border-zinc-200/80 pt-6 pb-2"
          >
            {barras.map((altura, idx) => {
              const esHoy = idx === barras.length - 1;
              const porcentaje = Math.max(8, Math.min(100, altura));
              return (
                <div key={idx} className="flex h-full flex-col items-center justify-end gap-2">
                  <div className="flex h-32 w-full items-end justify-center">
                    <div
                      style={{ height: `${porcentaje}%` }}
                      className={`w-full max-w-11 rounded-t-md transition-[height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        esHoy ? "bg-[#b45309]" : "bg-zinc-200 hover:bg-zinc-300"
                      }`}
                    />
                  </div>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      esHoy ? "font-semibold text-zinc-900" : "text-zinc-500"
                    }`}
                  >
                    {esHoy ? (en ? "Today" : "Hoy") : etiquetas[idx]}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
