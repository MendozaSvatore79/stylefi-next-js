// Copia de synova-backend/src/reglas/zonas.ts. Si cambias la lista aquí, cámbiala también allá (y al revés).

/**
 * Zonas horarias que se pueden elegir (decisión de producto, 2026-12-10): las cinco de México. Las ciudades
 * fronterizas que cambian de horario con EE. UU. (Juárez, Matamoros…) quedan para después.
 */
export const ZONAS_DE_MEXICO = [
  {
    id: "America/Mexico_City",
    es: "Centro (CDMX, Guadalajara, Monterrey…)",
    en: "Central (Mexico City, Guadalajara, Monterrey…)",
  },
  {
    id: "America/Cancun",
    es: "Sureste (Quintana Roo)",
    en: "Southeast (Quintana Roo)",
  },
  {
    id: "America/Mazatlan",
    es: "Pacífico (Sinaloa, Nayarit salvo Bahía de Banderas, Baja California Sur)",
    en: "Pacific (Sinaloa, Nayarit except Bahía de Banderas, Baja California Sur)",
  },
  {
    id: "America/Hermosillo",
    es: "Sonora (sin horario de verano)",
    en: "Sonora (no daylight saving time)",
  },
  {
    id: "America/Tijuana",
    es: "Noroeste (Baja California, con horario de verano)",
    en: "Northwest (Baja California, with daylight saving time)",
  },
] as const;

export type ZonaDeMexico = (typeof ZONAS_DE_MEXICO)[number]["id"];

/** La zona por omisión cuando la cuenta aún no eligió una. */
export const ZONA_POR_OMISION: ZonaDeMexico = "America/Mexico_City";

/** true si `zona` es una de las que se pueden elegir. */
export function zonaValida(zona: unknown): zona is ZonaDeMexico {
  return ZONAS_DE_MEXICO.some((z) => z.id === zona);
}

/**
 * Nombres IANA que el navegador puede dar para un lugar que hoy usa una de las zonas de la lista. Desde 2022 casi
 * todo México está en la hora del centro, sin horario de verano.
 */
const EQUIVALENTES: Record<string, ZonaDeMexico> = {
  "America/Monterrey": "America/Mexico_City",
  "America/Merida": "America/Mexico_City",
  "America/Bahia_Banderas": "America/Mexico_City",
  "America/Chihuahua": "America/Mexico_City",
  "Mexico/General": "America/Mexico_City",
  "America/Ensenada": "America/Tijuana",
  "America/Santa_Isabel": "America/Tijuana",
  "Mexico/BajaNorte": "America/Tijuana",
  "Mexico/BajaSur": "America/Mazatlan",
};

/**
 * La zona de la lista que corresponde a la que reporta el navegador, o null si no está (una ciudad fronteriza u
 * otro país): entonces no se guarda nada y la persona la elige.
 */
export function zonaDetectada(zonaDelNavegador: unknown): ZonaDeMexico | null {
  if (typeof zonaDelNavegador !== "string") return null;
  if (zonaValida(zonaDelNavegador)) return zonaDelNavegador;
  return EQUIVALENTES[zonaDelNavegador] ?? null;
}
