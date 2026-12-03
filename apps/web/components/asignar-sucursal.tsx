"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";

/**
 * Servicio o estilista sin sucursal (quedan así al borrar su sucursal: ON DELETE SET NULL).
 * Aviso ámbar y selector en línea para asignarle una.
 */
export default function AsignarSucursal({
  sucursales,
  idioma,
  onAsignar,
}: {
  sucursales: Array<{ id: string; branch_name: string }>;
  idioma: "es" | "en";
  onAsignar: (branchId: string) => Promise<void>;
}) {
  const en = idioma === "en";
  const [elegida, setElegida] = useState("");
  const [guardando, setGuardando] = useState(false);

  return (
    <div data-sin-sucursal className="mt-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
      <p className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-900">
        <AlertTriangle className="size-3.5 shrink-0 text-amber-700" strokeWidth={1.5} aria-hidden="true" />
        {en ? "No branch: not visible to clients" : "Sin sucursal: no visible para clientes"}
      </p>
      {sucursales.length === 0 ? (
        <p className="mt-1 text-xs text-amber-800">
          {en ? "Register a branch first to assign it." : "Primero registra una sucursal para asignársela."}
        </p>
      ) : (
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <label className="min-w-0 flex-1">
            <span className="sr-only">{en ? "Branch" : "Sucursal"}</span>
            <select
              value={elegida}
              onChange={(event) => setElegida(event.target.value)}
              disabled={guardando}
              className="h-9 w-full min-w-0 rounded-lg border border-amber-200 bg-white px-2.5 text-xs text-zinc-900 outline-none focus:border-zinc-900"
            >
              <option value="">{en ? "Choose a branch" : "Elige una sucursal"}</option>
              {sucursales.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.branch_name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={!elegida || guardando}
            onClick={async () => {
              setGuardando(true);
              try {
                await onAsignar(elegida);
              } finally {
                setGuardando(false);
              }
            }}
            className="h-9 rounded-lg bg-[#b45309] px-3 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#92400e] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {guardando ? (en ? "Assigning..." : "Asignando...") : en ? "Assign branch" : "Asignar sucursal"}
          </button>
        </div>
      )}
    </div>
  );
}
