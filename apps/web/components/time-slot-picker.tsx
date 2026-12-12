"use client";

import { useEffect, useState } from "react";
import { Check, Clock } from "lucide-react";

import { api } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";
import { SkeletonBlock } from "@/components/ui/estado-interfaz";

const TEXTOS_HORARIOS = {
  faltanDatos: {
    es: "Selecciona negocio, servicio y fecha para ver horarios disponibles",
    en: "Choose a business, service, and date to view available times",
  },
  cargando: { es: "Cargando horarios...", en: "Loading available times..." },
  sinHorarios: {
    es: "No hay horarios disponibles para esta fecha",
    en: "No times available for this date",
  },
  errorCarga: {
    es: "No pudimos consultar la disponibilidad. Intenta con otra fecha o recarga.",
    en: "Could not load availability. Try another date or refresh.",
  },
  disponibles: { es: "Horarios disponibles", en: "Available times" },
  horarioSalon: { es: "Horario del salón", en: "Salon hours" },
  minCadaUno: { es: "min", en: "min" },
  ocupado: { es: "Ocupado", en: "Taken" },
  seleccionado: { es: "Horario seleccionado", en: "Selected time" },
} as const;

type Slot = {
  time: string;
  isAvailable: boolean;
  iso: string;
};

interface TimeSlotPickerProps {
  businessUserId: string;
  serviceId: string;
  branchId?: string | null;
  stylistId?: string | null;
  selectedDate: string;
  onSelectTime: (isoDateTime: string) => void;
  isLoading?: boolean;
  serviceDuration?: number;
}

export default function TimeSlotPicker({
  businessUserId,
  serviceId,
  branchId = null,
  stylistId = null,
  selectedDate,
  onSelectTime,
  isLoading = false,
  serviceDuration = 30,
}: TimeSlotPickerProps) {
  const { language } = useLanguage();
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [duration, setDuration] = useState(serviceDuration);
  const [branchHours, setBranchHours] = useState<{ open: string; close: string } | null>(null);

  const faltanDatos = !businessUserId || !serviceId || !selectedDate;

  useEffect(() => {
    setSelectedTime(null);
    setBranchHours(null);
    if (!businessUserId || !serviceId || !selectedDate) {
      return;
    }

    let vigente = true;
    const loadSlots = async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const params = new URLSearchParams({ businessUserId, serviceId, date: selectedDate });
        if (branchId) params.set("branchId", branchId);
        if (stylistId) params.set("stylistId", stylistId);
        const response = await api(`/api/client/appointments/availability?${params}`, { cache: "no-store" });
        if (!vigente) return;
        if (!response.ok) {
          setLoadError(true);
          return;
        }
        const payload = (await response.json()) as {
          slots: Slot[];
          serviceDuration?: number;
          branchHours?: { open: string; close: string } | null;
        };
        if (!vigente) {
          return;
        }
        setSlots(payload.slots ?? []);
        setDuration(payload.serviceDuration ?? serviceDuration);
        setBranchHours(payload.branchHours ?? null);
      } catch {
        if (vigente) {
          setLoadError(true);
        }
      } finally {
        if (vigente) setLoading(false);
      }
    };

    void loadSlots();
    return () => {
      vigente = false;
    };
  }, [businessUserId, serviceId, branchId, stylistId, selectedDate, serviceDuration]);

  const visibles = faltanDatos ? [] : slots;

  const handleSelectTime = (slot: Slot) => {
    if (!slot.isAvailable) return;
    setSelectedTime(slot.iso);
    onSelectTime(slot.iso);
  };

  if (faltanDatos) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-200 bg-zinc-50/70 px-4 py-6 text-center text-xs text-zinc-500">
        <Clock className="size-4 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
        <span>{TEXTOS_HORARIOS.faltanDatos[language]}</span>
      </div>
    );
  }

  if (loading || isLoading) {
    return (
      <div className="space-y-2.5" aria-busy="true">
        <p className="text-xs font-medium text-zinc-500">{TEXTOS_HORARIOS.cargando[language]}</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <SkeletonBlock key={item} className="h-9 w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <p role="alert" className="rounded-xl border border-red-200 bg-red-50/70 px-4 py-3 text-xs font-medium text-red-800">
        {TEXTOS_HORARIOS.errorCarga[language]}
      </p>
    );
  }

  if (visibles.length === 0) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-5 text-center">
        <p className="text-xs font-medium text-amber-900">{TEXTOS_HORARIOS.sinHorarios[language]}</p>
      </div>
    );
  }

  const slotActivo = visibles.find((s) => s.iso === selectedTime);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-zinc-600">{TEXTOS_HORARIOS.disponibles[language]}</span>
        <span className="font-mono text-xs text-zinc-500 tabular-nums">
          {branchHours ? `${TEXTOS_HORARIOS.horarioSalon[language]}: ${branchHours.open}–${branchHours.close} · ` : ""}
          {duration} {TEXTOS_HORARIOS.minCadaUno[language]}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
        {visibles.map((slot) => (
          <button
            key={slot.time}
            type="button"
            onClick={() => handleSelectTime(slot)}
            disabled={!slot.isAvailable}
            title={!slot.isAvailable ? TEXTOS_HORARIOS.ocupado[language] : undefined}
            className={`h-9 rounded-lg border px-2 font-mono text-xs font-medium tabular-nums transition-colors duration-150 ${
              slot.isAvailable
                ? selectedTime === slot.iso
                  ? "border-zinc-900 bg-zinc-900 text-white ring-2 ring-[#b45309]/30"
                  : "border-zinc-200 bg-white text-zinc-800 hover:border-zinc-400 hover:bg-zinc-50"
                : "cursor-not-allowed border-zinc-200/70 bg-zinc-100 text-zinc-400 line-through"
            }`}
          >
            {slot.time}
          </button>
        ))}
      </div>

      {slotActivo ? (
        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#92400e]">
          <Check className="size-3.5 text-[#b45309]" strokeWidth={1.5} aria-hidden="true" />
          <span>
            {TEXTOS_HORARIOS.seleccionado[language]}:{" "}
            <span className="font-mono tabular-nums">{slotActivo.time}</span> ({duration}{" "}
            {TEXTOS_HORARIOS.minCadaUno[language]})
          </span>
        </p>
      ) : null}
    </div>
  );
}
