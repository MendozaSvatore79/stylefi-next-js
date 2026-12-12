"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Calendar, CalendarClock, CreditCard, MapPin, Trash2 } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import Campo from "@/components/campo";
import FormaDePagoCita from "@/components/forma-de-pago";
import { PaseQrCita, ResenaCitaForm } from "@/components/pase-qr-cita";
import { EmptyState, PageHeader, SkeletonBlock } from "@/components/ui/estado-interfaz";
import TimeSlotPicker from "@/components/time-slot-picker";
import { useToast } from "@/components/toast";
import {
  colorEstado,
  esDelHistorial,
  etiquetaEstado,
  fechaHoraCita,
  fechaLocal,
  puedeCancelarCliente,
  puedeModificarCliente,
} from "@stylefi/shared";
import { api } from "@/lib/api";
import {
  avisoAntesDeCancelar,
  avisoDeCambioDeEstilista,
  avisoTrasCancelar,
  despuesDeReservar,
  etiquetaDelPago,
  formaDePagoAEnviar,
  regresoDeStripe,
  tarjetaDisponible,
  urlDePagoSegura,
  type FormaDePago,
} from "@/lib/cobro-de-cita";
import { useEfectivoAlVolver } from "@/lib/efectivo-al-volver";
import { useLanguage } from "@/lib/language-context";
import { esReservable } from "@/lib/salon-reservable";
import {
  estilistasParaElServicio,
  lugarDeLaCita,
  sucursalDelServicio,
  sucursalVisible,
  type SucursalBreve,
} from "@/lib/sucursal-de-reserva";

type Business = {
  id: string;
  branch_id?: string | null;
  business_name: string | null;
  first_name: string | null;
  last_name: string | null;
  salon_name: string | null;
  reservable?: boolean;
  acepta_tarjeta?: boolean;
};

type Appointment = {
  id: string;
  service_name: string;
  scheduled_at: string;
  status: string;
  total_amount: string;
  notes?: string | null;
  business_name: string | null;
  first_name: string | null;
  last_name: string | null;
  business_user_id: string;
  service_id: string | null;
  branch_id: string | null;
  branch_name?: string | null;
  branch_city?: string | null;
  stylist_id: string | null;
  stylist_first_name: string | null;
  stylist_last_name: string | null;
  payment_status?: string | null;
  payment_expires_at?: string | null;
  refund_deadline?: string | null;
  refunded_amount?: string | null;
  stylist_changed_at?: string | null;
};

type Service = {
  id: string;
  service_name: string;
  description: string | null;
  price: number | string;
  branch_id?: string | null;
};

type Stylist = {
  id: string;
  first_name: string;
  last_name: string;
  specialization: string;
  available?: boolean;
  service_ids?: string[];
  branch_id?: string | null;
};

type AccionConfirmacion =
  | { tipo: "cancelar"; appointmentId: string }
  | { tipo: "borrar"; appointmentId: string }
  | { tipo: "limpiar" };

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10";

export default function ClienteCitasPage() {
  const { showToast } = useToast();
  const { t, language } = useLanguage();
  const en = language === "en";
  const LANG = en ? "en" : "es";
  const searchParams = useSearchParams();
  const router = useRouter();

  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [stylists, setStylists] = useState<Stylist[]>([]);
  const [branches, setBranches] = useState<SucursalBreve[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingAppointmentId, setEditingAppointmentId] = useState<string | null>(null);
  const [editScheduledAt, setEditScheduledAt] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [cancellingAppointmentId, setCancellingAppointmentId] = useState<string | null>(null);
  const [deletingAppointmentId, setDeletingAppointmentId] = useState<string | null>(null);
  const [isClearingPastHistory, setIsClearingPastHistory] = useState(false);
  const [confirmAction, setConfirmAction] = useState<AccionConfirmacion | null>(null);
  // Efectivo por omisión (decisión del 2026-12-02); la tarjeta se elige a propósito
  const [formaDePago, setFormaDePago] = useState<FormaDePago>("cash");
  useEfectivoAlVolver(setFormaDePago, setIsSubmitting);
  const [pagandoId, setPagandoId] = useState<string | null>(null);

  const [form, setForm] = useState({
    businessUserId: "",
    serviceName: "",
    serviceId: "",
    stylistId: "",
    scheduledAt: "",
    totalAmount: "",
    notes: "",
  });

  const pedidoDeCatalogoRef = useRef(0);

  const loadData = useCallback(async () => {
    try {
      const [businessesResponse, appointmentsResponse] = await Promise.all([
        api("/api/businesses", { cache: "no-store" }),
        api("/api/client/appointments", { cache: "no-store" }),
      ]);

      if (businessesResponse.ok) {
        const payload = (await businessesResponse.json()) as { businesses: Business[] };
        setBusinesses(payload.businesses ?? []);
      }

      if (appointmentsResponse.ok) {
        const payload = (await appointmentsResponse.json()) as { appointments: Appointment[] };
        setAppointments(payload.appointments ?? []);
      } else {
        showToast({
          type: "error",
          title: en ? "Could not load appointments" : "No se pudieron cargar tus citas",
          message: en ? "Please try again." : "Intenta de nuevo.",
        });
      }
    } catch {
      showToast({
        type: "error",
        title: en ? "Connection error" : "Error de conexión",
        message: en ? "Could not load your appointments." : "No pudimos cargar tus citas.",
      });
    } finally {
      setIsLoading(false);
    }
  }, [en, showToast]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [businessesResponse, appointmentsResponse] = await Promise.all([
          api("/api/businesses", { cache: "no-store" }),
          api("/api/client/appointments", { cache: "no-store" }),
        ]);
        if (!active) return;

        if (businessesResponse.ok) {
          const payload = (await businessesResponse.json()) as { businesses: Business[] };
          setBusinesses(payload.businesses ?? []);
        }
        if (appointmentsResponse.ok) {
          const payload = (await appointmentsResponse.json()) as { appointments: Appointment[] };
          setAppointments(payload.appointments ?? []);
        }
      } catch {
        if (active) {
          showToast({
            type: "error",
            title: en ? "Connection error" : "Error de conexión",
            message: en ? "Could not load your appointments." : "No pudimos cargar tus citas.",
          });
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [en, showToast]);

  const negocioDeUrl = searchParams.get("negocio");
  const [negocioAplicado, setNegocioAplicado] = useState<string | null>(null);
  if (negocioDeUrl && negocioDeUrl !== negocioAplicado) {
    setNegocioAplicado(negocioDeUrl);
    setForm((prevForm) => ({ ...prevForm, businessUserId: negocioDeUrl }));
  }

  // Al volver de Stripe (?pago=listo|cancelado): se avisa una vez y se limpia la URL. El pago lo confirma el webhook,
  // así que si se pagó se vuelve a cargar la lista unos segundos después.
  const regreso = regresoDeStripe(searchParams.get("pago"));
  const regresoAtendidoRef = useRef(false);
  useEffect(() => {
    if (!regreso || regresoAtendidoRef.current) return;
    regresoAtendidoRef.current = true;
    if (regreso === "listo") {
      showToast({
        type: "success",
        title: en ? "Payment received" : "Recibimos tu pago",
        message: en ? "Your appointment will be confirmed in a few seconds." : "Tu cita se confirma en unos segundos.",
      });
      for (const ms of [3_000, 8_000]) window.setTimeout(() => void loadData(), ms);
    } else {
      showToast({
        type: "info",
        title: en ? "Payment not completed" : "No se completó el pago",
        message: en
          ? "Your time slot stays held for a few minutes. You can complete the payment or cancel it from the appointment."
          : "Tu horario sigue apartado unos minutos. Desde la cita puedes completar el pago o cancelarla.",
      });
    }
    router.replace("/dashboard/cliente/citas", { scroll: false });
  }, [en, loadData, regreso, router, showToast]);

  useEffect(() => {
    const businessId = form.businessUserId;
    const pedido = ++pedidoDeCatalogoRef.current;

    if (!businessId) {
      return;
    }

    void (async () => {
      try {
        const response = await api(`/api/businesses?businessId=${businessId}`, { cache: "no-store" });
        if (!response.ok || pedido !== pedidoDeCatalogoRef.current) return;

        const payload = (await response.json()) as {
          services: Service[];
          stylists: Stylist[];
          branches?: SucursalBreve[];
        };
        if (pedido !== pedidoDeCatalogoRef.current) {
          return;
        }
        setServices(payload.services ?? []);
        setStylists(payload.stylists ?? []);
        setBranches(payload.branches ?? []);
      } catch {
        if (pedido === pedidoDeCatalogoRef.current) {
          showToast({
            type: "error",
            title: en ? "Could not load salon catalog" : "No se pudo cargar el catálogo",
            message: en ? "Try selecting the business again." : "Intenta seleccionar el negocio de nuevo.",
          });
        }
      }
    })();
  }, [en, form.businessUserId, showToast]);

  const visibleServices = form.businessUserId ? services : [];
  const visibleBranches = form.businessUserId ? branches : [];

  const copy = {
    rescheduleRequired: en ? "Date required" : "Fecha requerida",
    rescheduleRequiredMsg: en ? "Select a new date and time to reschedule." : "Selecciona nueva fecha y horario para reagendar.",
    rescheduleError: en ? "Could not reschedule" : "No se pudo reagendar",
    rescheduleErrorMsg: en ? "Could not reschedule appointment." : "No se pudo reagendar la cita.",
    rescheduled: en ? "Appointment rescheduled" : "Cita reagendada",
    rescheduledMsg: en ? "The appointment was updated." : "La cita se actualizó correctamente.",
    deleteConfirm: en ? "Remove this appointment from your history?" : "¿Deseas borrar esta cita del historial?",
    deleteError: en ? "Could not delete" : "No se pudo borrar",
    deleteErrorMsg: en ? "Could not delete appointment." : "No se pudo borrar la cita.",
    deleted: en ? "Appointment deleted" : "Cita borrada",
    deletedMsg: en ? "Removed from history." : "Se eliminó del historial.",
    clearPastConfirm: en
      ? "This removes only past, completed, or cancelled appointments. Upcoming bookings stay untouched."
      : "Se eliminarán solo citas pasadas, completadas o canceladas. Tus citas próximas se conservan.",
    clearPastError: en ? "Could not clear history" : "No se pudo limpiar",
    clearPastErrorMsg: en ? "Could not clear history." : "No se pudo limpiar el historial.",
    clearPastTitle: en ? "Past history cleared" : "Historial pasado limpiado",
    completeAppointment: en ? "Complete your booking" : "Completa tu cita",
    selectBusinessServiceDate: en ? "Select business, service, and date/time." : "Selecciona negocio, servicio y fecha/hora.",
    scheduled: en ? "Appointment scheduled" : "Cita agendada",
    scheduledMsg: en ? "Your booking was confirmed." : "La reserva quedó confirmada.",
    scheduleError: en ? "Could not schedule" : "No se pudo agendar",
    scheduleErrorMsg: en ? "Could not schedule appointment." : "No se pudo agendar la cita.",
    tryAgain: en ? "Try again." : "Intenta nuevamente.",
  };

  const openReschedule = (appointment: Appointment) => {
    setEditingAppointmentId(appointment.id);
    setEditDate("");
    setEditScheduledAt("");
    setEditNotes(appointment.notes ?? "");
  };

  const closeReschedule = () => {
    setEditingAppointmentId(null);
    setEditDate("");
    setEditScheduledAt("");
    setEditNotes("");
  };

  const handleReschedule = async (appointmentId: string) => {
    if (!editScheduledAt) {
      showToast({ type: "error", title: copy.rescheduleRequired, message: copy.rescheduleRequiredMsg });
      return;
    }

    setIsSavingEdit(true);
    try {
      const response = await api("/api/client/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId, scheduledAt: editScheduledAt, notes: editNotes }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? copy.rescheduleErrorMsg);

      showToast({ type: "success", title: copy.rescheduled, message: copy.rescheduledMsg });
      closeReschedule();
      await loadData();
    } catch (error) {
      showToast({
        type: "error",
        title: copy.rescheduleError,
        message: error instanceof Error ? error.message : copy.tryAgain,
      });
    } finally {
      setIsSavingEdit(false);
    }
  };

  /** «Completar pago» de un apartado: el backend da el enlace de la sesión abierta, o el motivo si ya no se puede. */
  const completarPago = async (appointmentId: string) => {
    setPagandoId(appointmentId);
    try {
      const response = await api("/api/client/appointments/pago", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId }),
      });
      const payload = (await response.json()) as { error?: string; checkoutUrl?: unknown };
      if (!response.ok) throw new Error(payload.error ?? (en ? "Could not open the payment." : "No pudimos abrir el pago."));
      const url = urlDePagoSegura(payload.checkoutUrl);
      if (!url) throw new Error(en ? "Could not open the payment." : "No pudimos abrir el pago.");
      // Solo se navega a Stripe Checkout; el botón sigue deshabilitado hasta salir de la página
      window.location.assign(url);
    } catch (error) {
      showToast({
        type: "error",
        title: en ? "Could not complete the payment" : "No se pudo completar el pago",
        message: error instanceof Error ? error.message : copy.tryAgain,
      });
      setPagandoId(null);
      await loadData();
    }
  };

  const handleDeleteAppointment = (appointmentId: string) => {
    setConfirmAction({ tipo: "borrar", appointmentId });
  };

  const handleCancelAppointment = (appointmentId: string) => {
    setConfirmAction({ tipo: "cancelar", appointmentId });
  };

  const executeDeleteAppointment = async (appointmentId: string) => {
    setDeletingAppointmentId(appointmentId);
    try {
      const response = await api("/api/client/appointments", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? copy.deleteErrorMsg);

      showToast({ type: "success", title: copy.deleted, message: copy.deletedMsg });
      await loadData();
    } catch (error) {
      showToast({
        type: "error",
        title: copy.deleteError,
        message: error instanceof Error ? error.message : copy.tryAgain,
      });
    } finally {
      setDeletingAppointmentId(null);
    }
  };

  const executeCancelAppointment = async (appointmentId: string) => {
    setCancellingAppointmentId(appointmentId);
    try {
      const response = await api("/api/client/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId, status: "cancelled" }),
      });

      const payload = (await response.json()) as { error?: string; refund?: number; refundStatus?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? (en ? "Could not cancel appointment." : "No se pudo cancelar la cita."));
      }

      showToast({
        type: "success",
        title: en ? "Appointment cancelled" : "Cita cancelada",
        message: avisoTrasCancelar(payload, LANG),
      });

      if (editingAppointmentId === appointmentId) closeReschedule();
      await loadData();
    } catch (error) {
      showToast({
        type: "error",
        title: en ? "Could not cancel" : "No se pudo cancelar",
        message: error instanceof Error ? error.message : copy.tryAgain,
      });
    } finally {
      setCancellingAppointmentId(null);
    }
  };

  const executeClearPastHistory = async () => {
    setIsClearingPastHistory(true);
    try {
      const response = await api("/api/client/appointments", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clearMode: "past" }),
      });

      const payload = (await response.json()) as { error?: string; deletedCount?: number };
      if (!response.ok) throw new Error(payload.error ?? copy.clearPastErrorMsg);

      showToast({
        type: "success",
        title: copy.clearPastTitle,
        message: en
          ? `Deleted ${payload.deletedCount ?? 0} past, completed, or cancelled appointment(s).`
          : `Se borraron ${payload.deletedCount ?? 0} cita(s) pasadas, completadas o canceladas.`,
      });
      await loadData();
    } catch (error) {
      showToast({
        type: "error",
        title: copy.clearPastError,
        message: error instanceof Error ? error.message : copy.tryAgain,
      });
    } finally {
      setIsClearingPastHistory(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form.businessUserId || !form.serviceId || !form.scheduledAt) {
      showToast({ type: "error", title: copy.completeAppointment, message: copy.selectBusinessServiceDate });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await api("/api/client/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessUserId: form.businessUserId,
          serviceId: form.serviceId,
          branchId: sucursalDelServicio(services, form.serviceId),
          stylistId: form.stylistId,
          scheduledAt: form.scheduledAt,
          // Efectivo, o tarjeta si el salón la acepta y el cliente la eligió (decisión del 2026-12-02)
          paymentProvider: formaAEnviar,
          notes: form.notes,
        }),
      });

      const payload = (await response.json()) as { error?: string; checkoutUrl?: unknown };
      if (!response.ok) throw new Error(payload.error ?? copy.scheduleErrorMsg);

      const siguiente = despuesDeReservar(formaAEnviar, payload);
      // La próxima reserva empieza otra vez en efectivo, también si vuelve de Stripe con «Atrás» (página restaurada)
      setFormaDePago("cash");
      if (siguiente.tipo === "ir-a-pagar") {
        showToast({
          type: "info",
          title: en ? "Taking you to pay" : "Te llevamos a pagar",
          message: en
            ? "Your time slot is held for 30 minutes while you pay on Stripe."
            : "Tu horario queda apartado 30 minutos mientras pagas en Stripe.",
        });
        // Solo se navega a Stripe Checkout (urlDePagoSegura); el botón sigue deshabilitado hasta salir de la página
        window.location.assign(siguiente.url);
        return;
      }
      if (siguiente.tipo === "pago-sin-enlace") {
        showToast({
          type: "error",
          title: en ? "We couldn't open the payment" : "No pudimos abrir el pago",
          message: en
            ? "Your time slot is held. You can complete the payment or cancel it from the appointment."
            : "Tu horario quedó apartado. Desde la cita puedes completar el pago o cancelarlo.",
        });
      } else {
        showToast({ type: "success", title: copy.scheduled, message: copy.scheduledMsg });
      }
      setForm({
        businessUserId: "",
        serviceName: "",
        serviceId: "",
        stylistId: "",
        scheduledAt: "",
        totalAmount: "",
        notes: "",
      });
      await loadData();
    } catch (error) {
      showToast({
        type: "error",
        title: copy.scheduleError,
        message: error instanceof Error ? error.message : copy.tryAgain,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasHistory = appointments.some((item) => esDelHistorial(item));
  const negocioElegido = businesses.find((b) => b.id === form.businessUserId);
  const aceptaTarjeta = negocioElegido?.acepta_tarjeta === true;
  const conTarjeta = tarjetaDisponible(aceptaTarjeta, form.serviceId ? form.totalAmount : null);
  const formaAEnviar = formaDePagoAEnviar(formaDePago, conTarjeta);
  // Si el servicio deja la tarjeta fuera (mínimo, otro salón), la elección vuelve a efectivo de verdad: así no
  // reaparece marcada la tarjeta al volver a un servicio que sí llega al mínimo
  if (!conTarjeta && formaDePago !== "cash") setFormaDePago("cash");
  const citaPorCancelar =
    confirmAction?.tipo === "cancelar" ? appointments.find((a) => a.id === confirmAction.appointmentId) : undefined;

  return (
    <section className="space-y-6">
      <PageHeader
        title={en ? "Appointments" : "Mis citas"}
        description={
          en
            ? "Book an available slot, reschedule up to 2 hours ahead, or manage your history."
            : "Agenda en horario disponible, reagenda hasta 2 horas antes o administra tu historial."
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1.08fr_1fr]">
        <article className="rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <p className="text-xs font-medium text-zinc-500">{en ? "New booking" : "Nueva reserva"}</p>
          <h3 className="mt-1 text-lg font-medium text-zinc-900">
            {en ? "Schedule appointment" : "Agendar cita"}
          </h3>

          <form className="mt-5" onSubmit={handleSubmit}>
            {/* Mientras se envía la reserva no se cambia nada de lo que se mandó (salón, servicio, horario, pago) */}
            <fieldset disabled={isSubmitting} className="min-w-0 space-y-4">
            <div>
              <label htmlFor="cita-negocio" className="mb-1.5 block text-xs font-medium text-zinc-600">
                {t("appointments.business")}
              </label>
              <select
                id="cita-negocio"
                value={form.businessUserId}
                onChange={(event) => {
                  const selectedBusinessId = event.target.value;
                  setForm((current) => ({
                    ...current,
                    businessUserId: selectedBusinessId,
                    serviceId: "",
                    serviceName: "",
                    stylistId: "",
                    scheduledAt: "",
                    totalAmount: "",
                  }));
                }}
                className={INPUT_CLASS}
              >
                <option value="">{t("appointments.selectBusiness")}</option>
                {businesses.filter(esReservable).map((business) => (
                  <option key={business.branch_id ?? business.id} value={business.id}>
                    {business.salon_name ||
                      business.business_name ||
                      `${business.first_name ?? ""} ${business.last_name ?? ""}`.trim() ||
                      (en ? "Business" : "Negocio")}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Campo etiqueta={en ? "Service" : "Servicio"}>
                <select
                  value={form.serviceId}
                  onChange={(event) => {
                    const selectedServiceId = event.target.value;
                    const selectedService = visibleServices.find((service) => service.id === selectedServiceId);
                    setForm((current) => ({
                      ...current,
                      serviceId: selectedServiceId,
                      serviceName: selectedService?.service_name ?? "",
                      totalAmount: selectedService ? String(Number(selectedService.price)) : "",
                    }));
                  }}
                  className={INPUT_CLASS}
                >
                  <option value="">{en ? "Select a service" : "Selecciona un servicio"}</option>
                  {visibleServices.map((service) => (
                    <option key={service.id} value={service.id}>
                      {[service.service_name, sucursalVisible(visibleBranches, service.branch_id), `$${Number(service.price).toFixed(2)}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </option>
                  ))}
                </select>
              </Campo>

              <Campo etiqueta={en ? "Date" : "Fecha"}>
                <input
                  type="date"
                  value={form.scheduledAt.split("T")[0] || ""}
                  onChange={(event) => {
                    setForm((current) => ({
                      ...current,
                      scheduledAt: event.target.value ? `${event.target.value}T00:00` : "",
                    }));
                  }}
                  min={fechaLocal(new Date())}
                  className={INPUT_CLASS}
                />
              </Campo>
            </div>

            {form.businessUserId && form.serviceId && form.scheduledAt.split("T")[0] ? (
              <TimeSlotPicker
                key={`${form.serviceId}-${form.stylistId}-${form.scheduledAt.split("T")[0]}`}
                businessUserId={form.businessUserId}
                serviceId={form.serviceId}
                stylistId={form.stylistId || null}
                selectedDate={form.scheduledAt.split("T")[0]}
                onSelectTime={(isoDateTime) => {
                  setForm((current) => ({ ...current, scheduledAt: isoDateTime }));
                }}
              />
            ) : null}

            <Campo etiqueta={en ? "Stylist" : "Estilista"}>
              <select
                value={form.stylistId}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    stylistId: event.target.value,
                    scheduledAt: current.scheduledAt.split("T")[0],
                  }))
                }
                className={INPUT_CLASS}
              >
                <option value="">{en ? "Anyone available" : "Cualquiera disponible"}</option>
                {(form.businessUserId ? estilistasParaElServicio(stylists, form.serviceId, sucursalDelServicio(services, form.serviceId)) : []).map(
                  (stylist) => (
                    <option key={stylist.id} value={stylist.id}>
                      {stylist.first_name} {stylist.last_name}
                    </option>
                  ),
                )}
              </select>
            </Campo>

            <FormaDePagoCita
              aceptaTarjeta={aceptaTarjeta}
              disponible={conTarjeta}
              hayServicio={form.serviceId !== ""}
              elegida={formaDePago}
              onCambiar={setFormaDePago}
              bloqueada={isSubmitting}
              language={LANG}
            />

            <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 px-3.5 py-2.5 text-sm text-zinc-700" aria-live="polite">
              {!form.serviceId ? (
                <span className="text-xs text-zinc-500">
                  {en ? "Select a service to see its price" : "Elige un servicio para ver su precio"}
                </span>
              ) : Number(form.totalAmount) === 0 ? (
                <span className="font-medium text-zinc-900">{en ? "Free of charge" : "Sin costo"}</span>
              ) : (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-zinc-500">{en ? "Estimated total" : "Precio estimado"}</span>
                  <span className="font-mono text-sm font-medium text-zinc-900 tabular-nums">
                    {new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(Number(form.totalAmount))}
                  </span>
                </div>
              )}
            </div>

            <Campo etiqueta={en ? "Appointment notes (optional)" : "Notas de la cita (opcional)"}>
              <textarea
                value={form.notes}
                onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                rows={3}
                placeholder={en ? "Preferences or notes for your stylist" : "Preferencias o indicaciones para el estilista"}
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10"
              />
            </Campo>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-zinc-900 px-5 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting
                ? en
                  ? "Saving..."
                  : "Guardando..."
                : formaAEnviar === "card"
                  ? en
                    ? "Continue to payment"
                    : "Continuar al pago"
                  : en
                    ? "Schedule appointment"
                    : "Agendar cita"}
            </button>
            </fieldset>
          </form>
        </article>

        <article className="rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-zinc-500">{en ? "History" : "Historial"}</p>
              <h3 className="mt-0.5 text-lg font-medium text-zinc-900">{en ? "Your appointments" : "Tus citas"}</h3>
            </div>

            {hasHistory ? (
              <button
                type="button"
                onClick={() => setConfirmAction({ tipo: "limpiar" })}
                disabled={isClearingPastHistory}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50 disabled:opacity-50"
              >
                <Trash2 className="size-3.5 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
                {isClearingPastHistory ? (en ? "Clearing..." : "Limpiando...") : en ? "Clear past history only" : "Limpiar solo historial pasado"}
              </button>
            ) : null}
          </div>

          <div className="mt-5 space-y-3">
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((row) => (
                  <SkeletonBlock key={row} className="h-28 w-full" />
                ))}
              </div>
            ) : appointments.length === 0 ? (
              <EmptyState
                icon={CalendarClock}
                title={en ? "No appointments yet" : "Sin citas registradas"}
                description={
                  en
                    ? "Select a salon and service on the left to book your first visit."
                    : "Selecciona un negocio y un servicio para agendar tu primera visita."
                }
              />
            ) : (
              appointments.map((appointment) => (
                <div key={appointment.id} className="rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-900">
                        {appointment.service_name}
                        {appointment.stylist_first_name ? (
                          <span className="font-normal text-zinc-500">
                            {" · "}
                            {en ? "with" : "con"} {appointment.stylist_first_name} {appointment.stylist_last_name ?? ""}
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-600">
                        {appointment.business_name ||
                          `${appointment.first_name ?? ""} ${appointment.last_name ?? ""}`.trim() ||
                          (en ? "Business" : "Negocio")}
                      </p>
                    </div>

                    <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${colorEstado(appointment.status)}`}>
                      {etiquetaEstado(appointment.status, language)}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600">
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <Calendar className="size-3.5 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
                      {fechaHoraCita(appointment.scheduled_at, language)}
                    </span>
                    {lugarDeLaCita(appointment) ? (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3.5 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
                        <span className="sr-only">{en ? "Branch:" : "Sucursal:"} </span>
                        {lugarDeLaCita(appointment)}
                      </span>
                    ) : null}
                    <span className="ml-auto font-mono font-medium text-zinc-900 tabular-nums">
                      ${Number(appointment.total_amount).toFixed(2)}
                    </span>
                  </div>

                  {etiquetaDelPago(appointment, LANG) ? (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-zinc-700">
                      <CreditCard className="size-3.5 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
                      {etiquetaDelPago(appointment, LANG)}
                    </p>
                  ) : null}
                  {appointment.notes ? (
                    <p className="mt-2 text-xs text-zinc-500">
                      {en ? "Notes:" : "Notas:"} {appointment.notes}
                    </p>
                  ) : null}

                  {avisoDeCambioDeEstilista(appointment, LANG) ? (
                    <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
                      {avisoDeCambioDeEstilista(appointment, LANG)}
                    </p>
                  ) : null}
                  {puedeModificarCliente(appointment) === "fuera-de-plazo" && !appointment.stylist_changed_at ? (
                    <p className="mt-2 text-xs text-zinc-500">
                      {en
                        ? "Less than 2 hours remaining: contact the salon directly to modify."
                        : "Faltan menos de 2 horas: para cambiarla, comunícate con el negocio."}
                    </p>
                  ) : null}

                  <div className="mt-3 flex flex-wrap gap-2">
                    {appointment.payment_status === "por-pagar" && appointment.status === "pending" ? (
                      <button
                        type="button"
                        onClick={() => void completarPago(appointment.id)}
                        disabled={pagandoId === appointment.id || cancellingAppointmentId === appointment.id}
                        className="inline-flex h-8 items-center justify-center rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800 disabled:opacity-50"
                      >
                        {pagandoId === appointment.id
                          ? en
                            ? "Opening payment..."
                            : "Abriendo el pago..."
                          : en
                            ? "Complete payment"
                            : "Completar pago"}
                      </button>
                    ) : null}
                    {puedeCancelarCliente(appointment) === "permitido" ? (
                      <>
                        {/* Reagendar: hasta 2 horas antes y nunca un apartado sin pagar (igual que el backend). Cancelar
                            puede seguir abierto hasta la hora de la cita si el salón cambió el estilista */}
                        {puedeModificarCliente(appointment) === "permitido" && appointment.payment_status !== "por-pagar" ? (
                        <button
                          type="button"
                          onClick={() => openReschedule(appointment)}
                          disabled={cancellingAppointmentId === appointment.id}
                          className="inline-flex h-8 items-center justify-center rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 transition-colors duration-150 hover:bg-zinc-50 disabled:opacity-50"
                        >
                          {en ? "Reschedule" : "Reagendar"}
                        </button>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => handleCancelAppointment(appointment.id)}
                          disabled={cancellingAppointmentId === appointment.id}
                          className="inline-flex h-8 items-center justify-center rounded-lg border border-amber-200 bg-amber-50/70 px-3 text-xs font-medium text-amber-900 transition-colors duration-150 hover:bg-amber-100/70 disabled:opacity-50"
                        >
                          {cancellingAppointmentId === appointment.id
                            ? en
                              ? "Cancelling..."
                              : "Cancelando..."
                            : en
                              ? "Cancel appointment"
                              : "Cancelar cita"}
                        </button>
                      </>
                    ) : null}

                    {esDelHistorial(appointment) ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteAppointment(appointment.id)}
                        disabled={deletingAppointmentId === appointment.id || cancellingAppointmentId === appointment.id}
                        className="inline-flex h-8 items-center justify-center rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-red-700 transition-colors duration-150 hover:bg-red-50 disabled:opacity-50"
                      >
                        {deletingAppointmentId === appointment.id
                          ? en
                            ? "Deleting..."
                            : "Borrando..."
                          : en
                            ? "Delete from history"
                            : "Borrar del historial"}
                      </button>
                    ) : null}

                    {appointment.status === "confirmed" || appointment.status === "pending" ? (
                      <PaseQrCita bookingId={appointment.id} />
                    ) : null}
                  </div>

                  {appointment.status === "completed" ? (
                    <div className="mt-3">
                      <ResenaCitaForm appointmentId={appointment.id} />
                    </div>
                  ) : null}

                  {editingAppointmentId === appointment.id ? (
                    <div className="mt-3 space-y-3 rounded-xl border border-zinc-200 bg-white p-4">
                      <p className="text-xs font-medium text-zinc-900">
                        {en ? "Reschedule appointment" : "Reagendar cita"}
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Campo etiqueta={language === "en" ? "New date" : "Nueva fecha"}>
                          <input
                            type="date"
                            value={editDate}
                            min={fechaLocal(new Date())}
                            onChange={(event) => {
                              setEditDate(event.target.value);
                              setEditScheduledAt("");
                            }}
                            className={INPUT_CLASS}
                          />
                        </Campo>
                        <Campo etiqueta={en ? "Notes (optional)" : "Notas (opcional)"}>
                          <input
                            value={editNotes}
                            onChange={(event) => setEditNotes(event.target.value)}
                            placeholder={en ? "Notes (optional)" : "Notas (opcional)"}
                            className={INPUT_CLASS}
                          />
                        </Campo>
                      </div>

                      {editDate && appointment.service_id ? (
                        <TimeSlotPicker
                          key={`${appointment.id}-${editDate}`}
                          businessUserId={appointment.business_user_id}
                          serviceId={appointment.service_id}
                          branchId={appointment.branch_id}
                          selectedDate={editDate}
                          onSelectTime={(iso) => setEditScheduledAt(iso)}
                        />
                      ) : null}

                      {!appointment.service_id ? (
                        <p className="text-xs text-red-700">
                          {en
                            ? "This appointment has no linked service; contact the salon to change it."
                            : "Esta cita no tiene un servicio asociado; comunícate con el salón para cambiarla."}
                        </p>
                      ) : null}

                      <p className="text-xs text-zinc-500">
                        {en
                          ? "You can reschedule or cancel up to 2 hours before the appointment."
                          : "Puedes reagendar o cancelar hasta 2 horas antes de la cita."}
                      </p>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleReschedule(appointment.id)}
                          disabled={isSavingEdit}
                          className="h-9 rounded-lg bg-zinc-900 px-3.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800 disabled:opacity-50"
                        >
                          {isSavingEdit ? (en ? "Saving..." : "Guardando...") : en ? "Save new time" : "Guardar horario"}
                        </button>
                        <button
                          type="button"
                          onClick={closeReschedule}
                          className="h-9 rounded-lg border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50"
                        >
                          {en ? "Cancel" : "Cancelar"}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </article>
      </div>

      <AlertDialog open={confirmAction !== null} onOpenChange={(open) => !open && setConfirmAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.tipo === "cancelar"
                ? en
                  ? "Cancel appointment?"
                  : "¿Cancelar esta cita?"
                : confirmAction?.tipo === "borrar"
                  ? en
                    ? "Delete from history?"
                    : "¿Borrar del historial?"
                  : en
                    ? "Clear past history?"
                    : "¿Limpiar historial pasado?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.tipo === "cancelar"
                ? citaPorCancelar
                  ? avisoAntesDeCancelar(citaPorCancelar, LANG)
                  : en
                    ? "Your reservation will be cancelled."
                    : "Tu reserva pasará a estado cancelado."
                : confirmAction?.tipo === "borrar"
                  ? copy.deleteConfirm
                  : copy.clearPastConfirm}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{en ? "Cancel" : "Cancelar"}</AlertDialogCancel>
            <AlertDialogAction
              className={confirmAction?.tipo === "borrar" ? "bg-red-700 text-white hover:bg-red-800" : undefined}
              onClick={() => {
                const accion = confirmAction;
                setConfirmAction(null);
                if (!accion) return;
                if (accion.tipo === "cancelar") void executeCancelAppointment(accion.appointmentId);
                if (accion.tipo === "borrar") void executeDeleteAppointment(accion.appointmentId);
                if (accion.tipo === "limpiar") void executeClearPastHistory();
              }}
            >
              {confirmAction?.tipo === "cancelar"
                ? en
                  ? "Yes, cancel"
                  : "Cancelar cita"
                : confirmAction?.tipo === "borrar"
                  ? en
                    ? "Delete"
                    : "Borrar"
                  : en
                    ? "Clear history"
                    : "Limpiar historial"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
