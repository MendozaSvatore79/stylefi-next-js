"use client";

import { useState } from "react";
import { Clock } from "lucide-react";
import { ZONA_POR_OMISION, ZONAS_DE_MEXICO, zonaValida, type ZonaDeMexico } from "@stylefi/shared";

import { useToast } from "@/components/toast";
import { useLanguage } from "@/lib/language-context";
import { useSesion } from "@/lib/sesion-contexto";
import { guardarZonaHoraria } from "@/lib/zona-horaria";

const T = {
  etiqueta: { es: "Zona horaria", en: "Timezone" },
  nota: {
    // Hasta la fase 2 (zona por sucursal) todo se agenda en la hora del centro: el texto no promete más
    es: "Por ahora las citas se agendan en la hora del centro de México. Guardamos tu zona para mostrarte tu hora cuando cada sucursal tenga la suya.",
    en: "For now, appointments are booked in central Mexico time. We save your timezone to show you your own time once each branch has its own.",
  },
  guardada: { es: "Zona horaria guardada", en: "Timezone saved" },
  errorTitulo: { es: "No se pudo guardar", en: "Could not save" },
  errorMensaje: { es: "Intenta de nuevo en unos minutos.", en: "Please try again in a few minutes." },
};

/**
 * Zona horaria de la cuenta en Configuración (cliente y negocio; decisión de producto, 2026-12-10). Muestra la que
 * tiene guardada (o la del centro si aún no tiene) y la guarda al elegir otra de la lista de México.
 */
export default function ZonaHorariaAjuste() {
  const { language } = useLanguage();
  const { showToast } = useToast();
  const { data, status, cambiarZonaHoraria } = useSesion();
  // Hasta que la sesión cargue no se sabe cuál tiene guardada: el selector espera desactivado
  const cargando = status !== "authenticated";
  // La guardada en la cuenta (null si aún no tiene); la sesión se actualiza al guardar, así sobrevive a navegar
  const guardada = zonaValida(data?.user.timeZone) ? data.user.timeZone : null;
  // Mientras se guarda, el selector muestra la elegida; si falla, vuelve sola a la guardada
  const [enCurso, setEnCurso] = useState<ZonaDeMexico | null>(null);
  const zona: ZonaDeMexico = enCurso ?? guardada ?? ZONA_POR_OMISION;

  const cambiar = async (nueva: string) => {
    // Se compara con la guardada, no con la mostrada: elegir el centro en una cuenta sin zona también se guarda
    if (cargando || !zonaValida(nueva) || nueva === guardada) return;
    setEnCurso(nueva);
    const resultado = await guardarZonaHoraria(nueva);
    if (resultado) cambiarZonaHoraria?.(resultado);
    setEnCurso(null);
    if (resultado) {
      showToast({ type: "success", title: T.guardada[language], message: ZONAS_DE_MEXICO.find((z) => z.id === resultado)?.[language] ?? resultado });
    } else {
      showToast({ type: "error", title: T.errorTitulo[language], message: T.errorMensaje[language] });
    }
  };

  return (
    <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4">
      <label htmlFor="ajustes-zona-horaria" className="flex items-center gap-2 text-xs font-medium text-zinc-600">
        <Clock className="size-3.5 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
        {T.etiqueta[language]}
      </label>
      <select
        id="ajustes-zona-horaria"
        value={zona}
        disabled={cargando || enCurso !== null}
        aria-busy={cargando || enCurso !== null}
        aria-describedby="ajustes-zona-horaria-nota"
        onChange={(e) => void cambiar(e.target.value)}
        className="mt-2 h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none transition-colors duration-150 focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {ZONAS_DE_MEXICO.map((z) => (
          <option key={z.id} value={z.id}>
            {z[language]}
          </option>
        ))}
      </select>
      <p id="ajustes-zona-horaria-nota" className="mt-1.5 text-xs leading-5 text-zinc-500">
        {T.nota[language]}
      </p>
    </div>
  );
}
