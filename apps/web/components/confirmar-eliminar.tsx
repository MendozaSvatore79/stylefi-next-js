"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/**
 * Confirmación en línea antes de eliminar (decisión de producto, 2026-11-14): sin modal ni window.confirm. Se pone
 * dentro de la tarjeta; el foco va a «Cancelar» y Escape también cancela, para que un Enter de más no borre nada.
 */
export default function ConfirmarEliminar({
  nombre,
  aviso,
  idioma,
  onCancelar,
  onConfirmar,
}: {
  nombre: string;
  /** Lo que arrastra el borrado (por ejemplo, servicios que quedan sin sucursal). */
  aviso?: ReactNode;
  idioma: "es" | "en";
  onCancelar: () => void;
  /**
   * Borra; si no se pudo devuelve el mensaje (por ejemplo, el 409 «tiene N citas próximas»), que se muestra aquí
   * mismo y la confirmación queda abierta. Si se pudo, el padre la cierra.
   */
  onConfirmar: () => Promise<string | void>;
}) {
  const en = idioma === "en";
  const cancelar = useRef<HTMLButtonElement>(null);
  const titulo = useId();
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    cancelar.current?.focus();
  }, []);

  return (
    <div
      role="group"
      aria-labelledby={titulo}
      data-confirmar-eliminar
      onKeyDown={(event) => {
        if (event.key === "Escape" && !eliminando) onCancelar();
      }}
      className="mt-3 rounded-xl border border-red-200 bg-red-50/70 p-3.5"
    >
      <p id={titulo} className="text-sm font-medium wrap-break-word text-red-900">
        {en ? `Delete “${nombre}”?` : `¿Eliminar «${nombre}»?`}
      </p>
      {aviso ? <div className="mt-1 text-xs leading-5 text-red-800">{aviso}</div> : null}
      {error ? (
        <p role="alert" className="mt-2 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-800">
          {error}
        </p>
      ) : null}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button
          ref={cancelar}
          type="button"
          onClick={onCancelar}
          disabled={eliminando}
          className="h-8 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50 disabled:opacity-60"
        >
          {en ? "Cancel" : "Cancelar"}
        </button>
        <button
          type="button"
          onClick={async () => {
            setEliminando(true);
            setError(null);
            try {
              const mensaje = await onConfirmar();
              if (mensaje) setError(mensaje);
            } finally {
              setEliminando(false);
            }
          }}
          disabled={eliminando}
          className="h-8 rounded-lg bg-red-700 px-3 text-xs font-medium text-white transition-colors duration-150 hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {eliminando ? (en ? "Deleting..." : "Eliminando...") : en ? "Delete" : "Eliminar"}
        </button>
      </div>
    </div>
  );
}
