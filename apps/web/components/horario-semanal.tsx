"use client";

import { cambiarDia, copiarLunesAViernes, diasInvalidos, HORAS, nombreDelDia, type DiaHorario, type Idioma } from "@/lib/horario";

/**
 * Editor del horario semanal de una sucursal, sin modal: una fila por día con Abierto/Cerrado y dos selectores de
 * hora. Usa consultas de contenedor: el padre debe ser @container (los paneles de Sucursales lo son).
 */
export default function HorarioSemanal({
  valor,
  onChange,
  idioma,
}: {
  valor: DiaHorario[];
  onChange: (horario: DiaHorario[]) => void;
  idioma: Idioma;
}) {
  const en = idioma === "en";
  const invalidos = diasInvalidos(valor);
  const selector =
    "h-9 w-full min-w-0 rounded-lg border border-zinc-200 bg-white px-2 font-mono text-xs text-zinc-900 tabular-nums outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:text-zinc-400";

  return (
    <fieldset className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3">
      <legend className="px-1.5 text-xs font-medium text-zinc-600">
        {en ? "Weekly hours" : "Horario semanal"}
      </legend>
      <div className="divide-y divide-zinc-200/80">
        {valor.map((d) => {
          const nombre = nombreDelDia(d.dia, idioma);
          const malo = invalidos.includes(d.dia);
          return (
            <div
              key={d.dia}
              data-dia={d.dia}
              className="grid gap-2 py-2.5 @md:grid-cols-[minmax(0,9rem)_minmax(0,1fr)] @md:items-center"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-zinc-800">{nombre}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={d.abierto}
                  aria-label={`${nombre}: ${d.abierto ? (en ? "open" : "abierto") : en ? "closed" : "cerrado"}`}
                  onClick={() => onChange(cambiarDia(valor, d.dia, { abierto: !d.abierto }))}
                  className={`inline-flex h-7 items-center rounded-full px-3 text-xs font-medium transition-colors ${
                    d.abierto
                      ? "bg-zinc-900 text-white hover:bg-zinc-800"
                      : "bg-zinc-200 text-zinc-600 hover:bg-zinc-300"
                  }`}
                >
                  {d.abierto ? (en ? "Open" : "Abierto") : en ? "Closed" : "Cerrado"}
                </button>
              </div>
              <div className="grid gap-2">
                <div className="grid grid-cols-2 gap-2">
                  <label className="min-w-0">
                    <span className="sr-only">{`${nombre}: ${en ? "opens" : "abre"}`}</span>
                    <select
                      value={d.abre ?? ""}
                      disabled={!d.abierto}
                      onChange={(event) => onChange(cambiarDia(valor, d.dia, { abre: event.target.value }))}
                      className={selector}
                      aria-invalid={malo}
                    >
                      {!d.abierto ? <option value="">—</option> : null}
                      {HORAS.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="min-w-0">
                    <span className="sr-only">{`${nombre}: ${en ? "closes" : "cierra"}`}</span>
                    <select
                      value={d.cierra ?? ""}
                      disabled={!d.abierto}
                      onChange={(event) => onChange(cambiarDia(valor, d.dia, { cierra: event.target.value }))}
                      className={selector}
                      aria-invalid={malo}
                    >
                      {!d.abierto ? <option value="">—</option> : null}
                      {HORAS.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {malo ? (
                  <p className="text-xs font-medium text-red-700">
                    {en ? "Opening must be before closing." : "La apertura debe ser antes del cierre."}
                  </p>
                ) : null}
                {d.dia === 0 ? (
                  <button
                    type="button"
                    onClick={() => onChange(copiarLunesAViernes(valor))}
                    className="justify-self-start rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
                  >
                    {en ? "Copy to Monday–Friday" : "Copiar a Lunes–Viernes"}
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
