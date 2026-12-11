"use client";

import { useEffect, useState } from "react";
import { MapPin, Star } from "lucide-react";

import { obtenerMapaSalones, type SalonMapPoint } from "@/lib/experiencia";

export default function MapaSalones({
  onSelectSalon,
}: {
  onSelectSalon?: (businessUserId: string, branchId: string) => void;
}) {
  const [salons, setSalons] = useState<SalonMapPoint[]>([]);
  const [selected, setSelected] = useState<SalonMapPoint | null>(null);

  useEffect(() => {
    let active = true;
    void obtenerMapaSalones().then((list) => {
      if (!active) return;
      setSalons(list);
      if (list.length > 0) setSelected(list[0]);
    });
    return () => {
      active = false;
    };
  }, []);

  if (salons.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-200/85 bg-white p-6 text-sm text-zinc-500">
        Aún no hay sucursales con coordenadas registradas para el mapa.
      </div>
    );
  }

  const focus = selected ?? salons[0];
  const bbox = `${focus.longitude - 0.02},${focus.latitude - 0.015},${focus.longitude + 0.02},${focus.latitude + 0.015}`;
  const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${focus.latitude},${focus.longitude}`;

  return (
    <section className="grid gap-4 rounded-xl border border-zinc-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)] lg:grid-cols-[1.35fr_1fr]">
      <div className="overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100">
        <iframe
          title={`Mapa de ${focus.branchName}`}
          src={mapUrl}
          className="h-72 w-full border-0 lg:h-80"
          loading="lazy"
        />
      </div>

      <div className="flex max-h-80 flex-col gap-2 overflow-y-auto">
        {salons.map((salon) => {
          const isCurrent = salon.branchId === focus.branchId;
          return (
            <button
              key={salon.branchId}
              type="button"
              onClick={() => setSelected(salon)}
              className={`rounded-lg border p-3 text-left transition-colors ${
                isCurrent
                  ? "border-zinc-900 bg-zinc-50"
                  : "border-zinc-200 bg-white hover:bg-zinc-50"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium text-zinc-900">{salon.branchName}</p>
                {salon.averageRating ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-700">
                    <Star className="size-3.5 fill-amber-400 text-amber-500" />
                    {salon.averageRating} ({salon.reviewCount})
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-zinc-500">
                <MapPin className="size-3.5 shrink-0" />
                {[salon.address, salon.city].filter(Boolean).join(", ") || "Ubicación verificada"}
              </p>
              <div className="mt-2 flex items-center justify-between">
                <span className="font-mono text-xs text-zinc-600">
                  {salon.minPrice ? `Desde $${salon.minPrice.toFixed(0)} MXN` : "Ver servicios"}
                </span>
                {onSelectSalon ? (
                  <span
                    role="link"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectSalon(salon.businessUserId, salon.branchId);
                    }}
                    className="text-xs font-medium text-blue-700 hover:underline"
                  >
                    Reservar
                  </span>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
