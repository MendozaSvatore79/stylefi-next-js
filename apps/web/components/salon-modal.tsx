"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Clock, MapPin, Phone, Timer, X } from "lucide-react";

import { SkeletonBlock } from "@/components/ui/estado-interfaz";
import TimeSlotPicker from "@/components/time-slot-picker";
import { useToast } from "@/components/toast";
import { fechaLocal } from "@stylefi/shared";
import { api, urlArchivo } from "@/lib/api";
import { useBloquearScrollDeFondo } from "@/lib/bloquear-scroll";
import { horarioAnterior, leerHorario, resumenHorario } from "@/lib/horario";
import { useLanguage } from "@/lib/language-context";
import { pagosEnLineaDe } from "@/lib/pagos-en-linea";
import { useSesion } from "@/lib/sesion-cliente";

type BusinessDetail = {
  id: string;
  business_name: string;
  salon_name: string;
  description: string;
  address: string;
  city: string;
  state: string;
  latitude: number | string | null;
  longitude: number | string | null;
  phone: string;
  image_url: string;
  has_rfc?: boolean;
};

type Branch = {
  id: string;
  branch_name: string;
  description: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
  phone: string | null;
  image_url: string | null;
  opening_hours?: string | null;
  closing_hours?: string | null;
  weekly_hours?: unknown;
  is_primary: boolean;
};

type Service = {
  id: string;
  service_name: string;
  description: string | null;
  price: number | string;
  duration_minutes: number | null;
  image_url: string;
  branch_id?: string | null;
};

type Stylist = {
  id: string;
  first_name: string;
  last_name: string;
  specialization: string;
  years_experience: number;
  image_url: string;
  available: boolean;
  branch_id?: string | null;
  service_ids?: string[];
};

const TEXTOS_MODAL = {
  accesoRestringido: { es: "Acceso restringido", en: "Restricted access" },
  iniciaSesion: { es: "Inicia sesión para ver detalles", en: "Sign in to view details" },
  soloAutenticados: {
    es: "La información completa del salón, servicios, estilistas y agenda está disponible solo para cuentas registradas.",
    en: "Full salon details, services, stylists, and schedule are available only to signed-in accounts.",
  },
  cerrar: { es: "Cerrar", en: "Close" },
  iniciarSesion: { es: "Iniciar sesión", en: "Sign in" },
  aniosExperiencia: { es: "años de experiencia", en: "years of experience" },
  direccion: { es: "Dirección:", en: "Address:" },
  flujoReserva: { es: "Reserva", en: "Booking" },
  paso2Pago: { es: "Paso 2 de 2 · Pago", en: "Step 2 of 2 · Payment" },
  paso1Datos: { es: "Paso 1 de 2 · Servicio y horario", en: "Step 1 of 2 · Service and time" },
  paso2: { es: "Paso 2 de 2", en: "Step 2 of 2" },
  ultimoPaso: { es: "Confirmación final", en: "Final confirmation" },
  principal: { es: "Principal", en: "Main" },
  volver: { es: "Volver", en: "Back" },
  saldoConStripe: { es: "recargado con Stripe", en: "topped up via Stripe" },
  eligeHorario: {
    es: "Selecciona un horario disponible para elegir la forma de pago.",
    en: "Choose an available time slot to select a payment method.",
  },
} as const;

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10";

export default function SalonModal({
  businessId,
  initialBranchId = null,
  onClose,
  reservable = true,
}: {
  businessId: string;
  initialBranchId?: string | null;
  onClose: () => void;
  reservable?: boolean;
}) {
  const router = useRouter();
  const { status } = useSesion();
  const { showToast } = useToast();
  const { t, language } = useLanguage();
  const en = language === "en";

  const [business, setBusiness] = useState<BusinessDetail | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [stylists, setStylists] = useState<Stylist[]>([]);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [pagosEnLinea, setPagosEnLinea] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"servicios" | "estilistas" | "ubicacion">("servicios");
  const [view, setView] = useState<"profile" | "booking">("profile");
  const [isBooking, setIsBooking] = useState(false);
  const [bookingDate, setBookingDate] = useState("");
  const [bookingStep, setBookingStep] = useState<"details" | "payment">("details");
  const [requiresAuth, setRequiresAuth] = useState(false);
  const paymentSectionRef = useRef<HTMLDivElement | null>(null);
  const bookingScrollRef = useRef<HTMLDivElement | null>(null);
  const raizRef = useRef<HTMLDivElement | null>(null);
  useBloquearScrollDeFondo(raizRef);

  const [bookingForm, setBookingForm] = useState({
    serviceId: "",
    scheduledAt: "",
    notes: "",
    paymentProvider: "cash" as "cash" | "wallet",
    stylistId: "",
  });

  useEffect(() => {
    let active = true;
    const fetchDetails = async () => {
      if (status === "unauthenticated") {
        setRequiresAuth(true);
        setIsLoading(false);
        return;
      }

      try {
        const res = await api(`/api/businesses?businessId=${businessId}`, { cache: "no-store" });
        if (!active) return;

        if (res.status === 401) {
          setRequiresAuth(true);
          return;
        }

        if (res.ok) {
          const data = (await res.json()) as {
            business: BusinessDetail;
            branches?: Branch[];
            services: Service[];
            stylists: Stylist[];
          };
          setBusiness(data.business);
          setServices(data.services ?? []);
          setStylists(data.stylists ?? []);
          setBranches(data.branches ?? []);

          const br = data.branches ?? [];
          const defaultBranch =
            (initialBranchId ? br.find((b) => b.id === initialBranchId) : null) ??
            br.find((b) => b.is_primary) ??
            br[0] ??
            null;
          setSelectedBranchId(defaultBranch ? defaultBranch.id : null);
        } else {
          showToast({
            type: "error",
            title: t("modal.salonProfile"),
            message: en ? "Could not load salon details." : "No pudimos cargar los detalles del salón.",
          });
        }

        const paymentMethodsRes = await api("/api/client/payment-methods", { cache: "no-store" });
        if (active && paymentMethodsRes.ok) {
          const paymentMethodsData = (await paymentMethodsRes.json()) as {
            wallet?: { balance: string };
            pagosEnLinea?: unknown;
          };
          setWalletBalance(paymentMethodsData.wallet ? Number(paymentMethodsData.wallet.balance) : null);
          setPagosEnLinea(pagosEnLineaDe(paymentMethodsData));
        }
      } catch {
        if (active) {
          showToast({
            type: "error",
            title: t("modal.salonProfile"),
            message: en ? "Could not load salon details." : "No pudimos cargar los detalles del salón.",
          });
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void fetchDetails();
    return () => {
      active = false;
    };
  }, [businessId, en, initialBranchId, showToast, status, t]);

  const servicesForBranch = selectedBranchId
    ? services.filter((service) => (service.branch_id ? String(service.branch_id) === String(selectedBranchId) : false))
    : services;
  const stylistsForBranch = selectedBranchId
    ? stylists.filter((stylist) => (stylist.branch_id ? String(stylist.branch_id) === String(selectedBranchId) : false))
    : stylists;

  const servicioFueraDeSucursal =
    bookingForm.serviceId !== "" && !servicesForBranch.some((service) => service.id === bookingForm.serviceId);
  if (servicioFueraDeSucursal) {
    setBookingForm((current) => ({ ...current, serviceId: "", scheduledAt: "" }));
    setBookingDate("");
    setBookingStep("details");
  }

  const activeServiceId = servicesForBranch.some((s) => s.id === bookingForm.serviceId) ? bookingForm.serviceId : "";
  const selectedService = servicesForBranch.find((service) => service.id === activeServiceId) ?? null;
  const stylistsForService = stylistsForBranch.filter(
    (stylist) => stylist.available && (stylist.service_ids ?? []).includes(activeServiceId),
  );

  const handleSelectBranch = (branchId: string) => {
    setSelectedBranchId(branchId);
    setBookingForm((current) => ({ ...current, serviceId: "", stylistId: "", scheduledAt: "" }));
    setBookingDate("");
    setBookingStep("details");
  };

  const handleAgendar = () => {
    setView("booking");
    setBookingStep("details");
  };

  const handleBackToProfile = () => {
    setView("profile");
    setBookingStep("details");
    requestAnimationFrame(() => {
      bookingScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    });
  };

  const handleSubmitBooking = async () => {
    if (!business || !selectedService || !bookingForm.scheduledAt) {
      showToast({ type: "error", title: t("modal.completeBooking"), message: t("modal.selectServiceDate") });
      return;
    }

    const sinCosto = Number(selectedService.price) === 0;
    const pago = pagosEnLinea ? bookingForm.paymentProvider : "cash";

    if (!sinCosto && pago === "wallet" && walletBalance !== null && walletBalance < Number(selectedService.price)) {
      showToast({ type: "error", title: t("modal.insufficientBalance"), message: t("modal.insufficientBalanceText") });
      return;
    }

    setIsBooking(true);
    try {
      const response = await api("/api/client/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessUserId: business.id,
          branchId: selectedBranchId,
          serviceId: selectedService.id,
          scheduledAt: bookingForm.scheduledAt,
          paymentProvider: pago,
          stylistId: bookingForm.stylistId || null,
          notes: bookingForm.notes || null,
        }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? (en ? "Could not schedule appointment." : "No se pudo agendar la cita."));

      showToast({ type: "success", title: t("modal.bookSuccess"), message: t("modal.bookSuccessMsg") });
      onClose();
      router.push("/dashboard/cliente/citas");
    } catch (error) {
      showToast({
        type: "error",
        title: t("modal.bookFail"),
        message: error instanceof Error ? error.message : t("security.cantLoad"),
      });
    } finally {
      setIsBooking(false);
    }
  };

  useEffect(() => {
    if (view !== "booking" || bookingStep !== "payment") return;
    const timeoutId = window.setTimeout(() => {
      paymentSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
    return () => window.clearTimeout(timeoutId);
  }, [bookingStep, view]);

  useEffect(() => {
    if (view === "profile") {
      bookingScrollRef.current?.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [view]);

  if (isLoading) {
    return (
      <div ref={raizRef} className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-zinc-950/45 px-4 backdrop-blur-[2px]">
        <div className="w-full max-w-3xl space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_12px_32px_rgba(24,24,27,0.14)]">
          <SkeletonBlock className="h-48 w-full" />
          <SkeletonBlock className="h-6 w-1/2" />
          <SkeletonBlock className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (requiresAuth) {
    return (
      <div ref={raizRef} className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-zinc-950/45 px-4 py-8 backdrop-blur-[2px]">
        <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_12px_32px_rgba(24,24,27,0.14)]">
          <p className="text-xs font-medium text-[#b45309]">{TEXTOS_MODAL.accesoRestringido[language]}</p>
          <h2 className="mt-1 text-xl font-medium tracking-[-0.015em] text-zinc-900">{TEXTOS_MODAL.iniciaSesion[language]}</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-600">{TEXTOS_MODAL.soloAutenticados[language]}</p>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50"
            >
              {TEXTOS_MODAL.cerrar[language]}
            </button>
            <button
              type="button"
              onClick={() => router.push("/iniciar-sesion")}
              className="h-10 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
            >
              {TEXTOS_MODAL.iniciarSesion[language]}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!business) return null;

  const selectedDate = bookingDate || bookingForm.scheduledAt.split("T")[0] || "";
  const selectedBranch = branches.find((b) => b.id === selectedBranchId) ?? null;
  const displayPhone = selectedBranch?.phone ?? business.phone ?? null;
  const displayAddress =
    [selectedBranch?.address, selectedBranch?.city, selectedBranch?.state].filter(Boolean).join(", ") ||
    `${business.address}, ${business.city}`;
  const displayLatitude = selectedBranch?.latitude ?? business.latitude;
  const displayLongitude = selectedBranch?.longitude ?? business.longitude;
  const displayHasLocation =
    displayLatitude !== null &&
    displayLongitude !== null &&
    Number.isFinite(Number(displayLatitude)) &&
    Number.isFinite(Number(displayLongitude));
  const headerImage = urlArchivo(selectedBranch?.image_url || business.image_url);
  const headerLabel = selectedBranch?.branch_name || business.salon_name;

  return (
    <div ref={raizRef} className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-zinc-950/50 px-4 py-6 backdrop-blur-[2px]">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_16px_48px_rgba(24,24,27,0.18)]">
        {/* Encabezado oscuro obsidiana: garantiza alto contraste para el texto blanco incluso sin fotografía */}
        <div className="relative h-52 shrink-0 bg-zinc-900">
          {headerImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={headerImage} alt={headerLabel} className="size-full object-cover" />
          ) : null}
          <div className="absolute inset-0 bg-linear-to-t from-zinc-950/85 via-zinc-950/35 to-zinc-950/15" />

          <span className="absolute left-5 top-5 rounded-md border border-white/20 bg-zinc-950/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
            {t("modal.salonProfile")}
          </span>

          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 z-30 inline-flex size-9 items-center justify-center rounded-lg border border-white/20 bg-zinc-950/65 text-white backdrop-blur-xs transition-colors duration-150 hover:bg-zinc-950/85"
            aria-label={t("modal.close")}
          >
            <X className="size-4" strokeWidth={1.5} aria-hidden="true" />
          </button>

          <div className="absolute bottom-5 left-5 right-5">
            <h2 className="text-2xl font-medium tracking-[-0.02em] text-white sm:text-[26px]">{headerLabel}</h2>
            <p className="mt-1 line-clamp-2 max-w-2xl text-sm text-zinc-200">
              {business.description || t("modal.defaultDescription")}
            </p>
          </div>
        </div>

        {/* Cadena flex con min-h-0 para mantener el desplazamiento real y botones fijos al fondo */}
        <div className="flex min-h-0 flex-1 flex-col p-6 sm:p-8">
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl">
            {view === "profile" ? (
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-2">
                <div className="space-y-3 text-sm">
                  {branches.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {branches.map((b) => {
                        const active = selectedBranchId === b.id;
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => handleSelectBranch(b.id)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                              active ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                            }`}
                          >
                            <span>{b.branch_name}</span>
                            {b.is_primary ? (
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                  active ? "bg-white/20 text-white" : "bg-zinc-100 text-zinc-600"
                                }`}
                              >
                                {TEXTOS_MODAL.principal[language]}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-2.5 text-xs text-zinc-700">
                    {displayPhone ? (
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-zinc-50 px-3 py-1.5">
                        <Phone className="size-3.5 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
                        <span className="font-mono tabular-nums">{displayPhone}</span>
                      </div>
                    ) : null}
                    {displayAddress ? (
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-zinc-50 px-3 py-1.5">
                        <MapPin className="size-3.5 shrink-0 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
                        <span>{displayAddress}</span>
                      </div>
                    ) : null}
                  </div>

                  {(() => {
                    if (!selectedBranch) return null;
                    const horario = leerHorario(selectedBranch.weekly_hours);
                    const anterior = horario ? null : horarioAnterior(selectedBranch.opening_hours, selectedBranch.closing_hours);
                    if (!horario && !anterior) return null;
                    return (
                      <div data-horario-salon className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-3.5 py-2.5 text-zinc-700">
                        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600">
                          <Clock className="size-3.5 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
                          {en ? "Hours" : "Horario"}
                        </p>
                        {horario ? (
                          <ul className="mt-1 space-y-0.5 font-mono text-xs text-zinc-800 tabular-nums">
                            {resumenHorario(horario, language).map((linea) => (
                              <li key={linea}>{linea}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-1 font-mono text-xs text-zinc-800 tabular-nums">{anterior}</p>
                        )}
                      </div>
                    );
                  })()}
                </div>

                <div className="mt-5 grid grid-cols-3 gap-1 rounded-lg bg-zinc-100 p-1">
                  {(["servicios", "estilistas", "ubicacion"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveTab(tab)}
                      className={`h-8 rounded-md px-3 text-xs font-medium transition-colors duration-150 ${
                        activeTab === tab
                          ? "bg-white text-zinc-900 shadow-[0_1px_2px_rgba(24,24,27,0.06)]"
                          : "text-zinc-600 hover:text-zinc-900"
                      }`}
                    >
                      {tab === "servicios" && t("modal.services")}
                      {tab === "estilistas" && t("modal.stylists")}
                      {tab === "ubicacion" && t("modal.location")}
                    </button>
                  ))}
                </div>

                {activeTab === "servicios" ? (
                  <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto pr-1">
                    {servicesForBranch.length === 0 ? (
                      <p className="py-8 text-center text-sm text-zinc-500">{t("modal.noServices")}</p>
                    ) : (
                      servicesForBranch.map((service) => (
                        <div key={service.id} className="rounded-xl border border-zinc-200/80 bg-white p-4">
                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0 flex-1">
                              <h4 className="text-sm font-medium text-zinc-900">{service.service_name}</h4>
                              {service.description ? (
                                <p className="mt-1 text-xs leading-5 text-zinc-500">{service.description}</p>
                              ) : null}
                              {service.duration_minutes ? (
                                <span className="mt-2 inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[11px] text-zinc-600 tabular-nums">
                                  <Timer className="size-3 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
                                  {service.duration_minutes} min
                                </span>
                              ) : null}
                            </div>
                            <p className="shrink-0 font-mono text-sm font-medium text-zinc-900 tabular-nums">
                              ${Number(service.price).toFixed(2)}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                ) : null}

                {activeTab === "estilistas" ? (
                  <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto pr-1">
                    {stylistsForBranch.length === 0 ? (
                      <p className="py-8 text-center text-sm text-zinc-500">{t("modal.noStylists")}</p>
                    ) : (
                      stylistsForBranch.map((stylist) => (
                        <div key={stylist.id} className="flex items-start gap-3.5 rounded-xl border border-zinc-200/80 bg-white p-4">
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 text-xs font-medium text-zinc-800">
                            {stylist.first_name[0]}
                            {stylist.last_name[0]}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="text-sm font-medium text-zinc-900">
                              {stylist.first_name} {stylist.last_name}
                            </h4>
                            {stylist.specialization ? (
                              <p className="mt-0.5 text-xs text-zinc-600">{stylist.specialization}</p>
                            ) : null}
                            {stylist.years_experience ? (
                              <p className="mt-1 font-mono text-[11px] text-zinc-500 tabular-nums">
                                {stylist.years_experience} {TEXTOS_MODAL.aniosExperiencia[language]}
                              </p>
                            ) : null}
                          </div>
                          <span
                            className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                              stylist.available
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-zinc-200 bg-zinc-100 text-zinc-600"
                            }`}
                          >
                            {stylist.available ? t("modal.available") : t("modal.unavailable")}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                ) : null}

                {activeTab === "ubicacion" ? (
                  <div className="mt-4 space-y-3">
                    {displayHasLocation ? (
                      <>
                        <div className="h-72 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100">
                          <iframe
                            title={`Mapa: ${displayAddress}`}
                            width="100%"
                            height="100%"
                            style={{ border: 0 }}
                            loading="lazy"
                            allowFullScreen
                            src={`https://www.google.com/maps?q=${displayLatitude},${displayLongitude}&z=16&output=embed`}
                          />
                        </div>
                        <p className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-3.5 py-2.5 text-xs text-zinc-600">
                          <strong className="font-medium text-zinc-900">{TEXTOS_MODAL.direccion[language]}</strong>{" "}
                          {displayAddress}
                        </p>
                      </>
                    ) : (
                      <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/60 px-4 py-8 text-center text-sm text-zinc-500">
                        {t("modal.locationUnavailable")}
                      </div>
                    )}
                  </div>
                ) : null}

                <div className="sticky bottom-0 mt-6 grid grid-cols-2 gap-3 border-t border-zinc-200/80 bg-white pb-1 pt-4">
                  <button
                    onClick={onClose}
                    className="h-10 rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50"
                  >
                    {t("modal.closeButton")}
                  </button>
                  {reservable ? (
                    <button
                      onClick={handleAgendar}
                      className="h-10 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
                    >
                      {t("modal.bookButton")}
                    </button>
                  ) : (
                    <p role="status" className="flex items-center justify-center rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                      {t("salons.noScheduleDesc")}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div ref={bookingScrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pl-0 pr-1">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-4 py-3">
                  <div>
                    <p className="text-xs font-medium text-[#b45309]">{TEXTOS_MODAL.flujoReserva[language]}</p>
                    <p className="text-sm font-medium text-zinc-900">
                      {bookingStep === "payment" ? TEXTOS_MODAL.paso2Pago[language] : TEXTOS_MODAL.paso1Datos[language]}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleBackToProfile}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50"
                  >
                    <ArrowLeft className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                    {TEXTOS_MODAL.volver[language]}
                  </button>
                </div>

                <div className="mt-4 flex min-h-0 flex-col gap-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-600">{t("modal.service")}</label>
                    <select
                      value={activeServiceId}
                      onChange={(event) =>
                        setBookingForm((current) => ({ ...current, serviceId: event.target.value, stylistId: "", scheduledAt: "" }))
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="">{t("modal.selectService")}</option>
                      {servicesForBranch.map((service) => (
                        <option key={service.id} value={service.id}>
                          {service.service_name} · ${Number(service.price).toFixed(2)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {activeServiceId ? (
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-600">
                        {en ? "Stylist" : "Estilista"}
                      </label>
                      <select
                        value={bookingForm.stylistId}
                        onChange={(event) =>
                          setBookingForm((current) => ({ ...current, stylistId: event.target.value, scheduledAt: "" }))
                        }
                        className={INPUT_CLASS}
                      >
                        <option value="">{en ? "Anyone available" : "Cualquiera disponible"}</option>
                        {stylistsForService.map((stylist) => (
                          <option key={stylist.id} value={stylist.id}>
                            {stylist.first_name} {stylist.last_name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-600">{t("modal.dateTime")}</label>
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(event) => {
                        const nextDate = event.target.value;
                        setBookingDate(nextDate);
                        setBookingForm((current) => ({ ...current, scheduledAt: "" }));
                      }}
                      min={fechaLocal(new Date())}
                      className={INPUT_CLASS}
                    />
                  </div>

                  {activeServiceId && selectedDate ? (
                    <TimeSlotPicker
                      key={`${activeServiceId}-${bookingForm.stylistId}-${selectedDate}`}
                      businessUserId={business.id}
                      serviceId={activeServiceId}
                      branchId={selectedBranchId}
                      stylistId={bookingForm.stylistId || null}
                      selectedDate={selectedDate}
                      serviceDuration={selectedService?.duration_minutes ?? 30}
                      onSelectTime={(isoDateTime) => {
                        setBookingForm((current) => ({ ...current, scheduledAt: isoDateTime }));
                        setBookingStep("payment");
                      }}
                    />
                  ) : null}

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-600">{t("modal.notes")}</label>
                    <textarea
                      rows={2}
                      value={bookingForm.notes}
                      onChange={(event) => setBookingForm((current) => ({ ...current, notes: event.target.value }))}
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10"
                      placeholder={t("modal.bookingPlaceholder")}
                    />
                  </div>

                  <div ref={paymentSectionRef} className="scroll-mt-6">
                    {bookingStep === "payment" ? (
                      <>
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <label className="text-xs font-medium text-zinc-600">{t("modal.payment")}</label>
                          <span className="text-xs text-zinc-400">{TEXTOS_MODAL.ultimoPaso[language]}</span>
                        </div>
                        {pagosEnLinea ? (
                          <>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => setBookingForm((current) => ({ ...current, paymentProvider: "cash" }))}
                                className={`h-10 rounded-lg border px-3 text-xs font-medium transition-colors duration-150 ${
                                  bookingForm.paymentProvider === "cash"
                                    ? "border-zinc-900 bg-zinc-900 text-white"
                                    : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                                }`}
                              >
                                {en ? "Cash at branch" : "Efectivo en sucursal"}
                              </button>
                              <button
                                type="button"
                                disabled={business.has_rfc === false}
                                onClick={() => {
                                  if (business.has_rfc === false) return;
                                  setBookingForm((current) => ({ ...current, paymentProvider: "wallet" }));
                                }}
                                className={`h-10 rounded-lg border px-3 text-xs font-medium transition-colors duration-150 ${
                                  business.has_rfc === false
                                    ? "cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-400"
                                    : bookingForm.paymentProvider === "wallet"
                                      ? "border-[#b45309] bg-[#b45309] text-white"
                                      : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                                }`}
                              >
                                {en ? "Wallet balance (Stripe)" : "Saldo en cuenta (Stripe)"}
                              </button>
                            </div>
                            {business.has_rfc === false ? (
                              <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs leading-5 text-amber-900">
                                <strong className="font-medium">{en ? "Tax notice (SAT):" : "Aviso legal (SAT):"}</strong>{" "}
                                {en
                                  ? "This business has not registered its tax ID (RFC) yet. Online payments are disabled; only cash payment at the branch is allowed."
                                  : "Este negocio aún no registra su RFC en Stylehub. Por cumplimiento fiscal, el pago en línea está inhabilitado; solo se acepta efectivo en sucursal."}
                              </p>
                            ) : bookingForm.paymentProvider === "wallet" ? (
                              <p className="mt-2 font-mono text-xs text-zinc-600 tabular-nums">
                                {walletBalance !== null
                                  ? `${t("modal.availableBalance")} $${walletBalance.toFixed(2)} MXN (${TEXTOS_MODAL.saldoConStripe[language]})`
                                  : t("modal.noBalance")}
                              </p>
                            ) : (
                              <p className="mt-2 text-xs text-zinc-500">{t("modal.payAtSalon")}</p>
                            )}
                          </>
                        ) : (
                          <>
                            <p className="rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm font-medium text-zinc-900">
                              {t("modal.cashLocal")}
                            </p>
                            <p className="mt-1.5 text-xs text-zinc-500">{t("modal.payAtSalon")}</p>
                          </>
                        )}
                      </>
                    ) : (
                      <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/60 px-4 py-4 text-center">
                        <p className="text-xs font-medium text-zinc-500">{TEXTOS_MODAL.paso2[language]}</p>
                        <p className="mt-1 text-xs text-zinc-600">{TEXTOS_MODAL.eligeHorario[language]}</p>
                      </div>
                    )}
                  </div>

                  <div className="sticky bottom-0 mt-auto border-t border-zinc-200/80 bg-white pt-4">
                    {selectedService ? (
                      <div className="flex items-center justify-between rounded-lg border border-zinc-200/80 bg-zinc-50/70 px-3.5 py-2 text-sm">
                        <span className="text-xs text-zinc-600">{t("modal.estimatedTotal")}</span>
                        <span className="font-mono font-medium text-zinc-900 tabular-nums">
                          ${Number(selectedService.price).toFixed(2)} MXN
                        </span>
                      </div>
                    ) : null}

                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={handleBackToProfile}
                        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50"
                      >
                        <ArrowLeft className="size-4" strokeWidth={1.5} aria-hidden="true" />
                        {TEXTOS_MODAL.volver[language]}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSubmitBooking()}
                        disabled={isBooking}
                        className="h-10 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isBooking ? t("modal.booking") : t("modal.confirmBook")}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
