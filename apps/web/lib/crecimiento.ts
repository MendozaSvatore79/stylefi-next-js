import { api } from "@/lib/api";

export interface WaitlistEntry {
  id: string;
  business_user_id: string;
  service_id: string;
  preferred_date: string;
  preferred_window: string | null;
  status: string;
  notified_at: string | null;
  business_name?: string;
  service_name?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
}

export interface LoyaltyCard {
  businessUserId: string;
  businessName: string;
  visitsRequired: number;
  completedVisits: number;
  currentStamps: number;
  rewardsEarned: number;
  rewardDiscountPercent: number;
  rewardTitle: string;
}

export interface BusinessCoupon {
  id: string;
  code: string;
  title: string;
  discount_type: "percent" | "fixed";
  discount_value: string | number;
  valid_days: number[] | null;
  start_hour: string | null;
  end_hour: string | null;
  max_uses: number | null;
  uses_count: number;
  active: boolean;
  expires_at: string | null;
}

export interface CrmClientRow {
  client_id: string;
  first_name: string | null;
  last_name: string | null;
  email: string;
  total_visits: number;
  completed_visits: number;
  total_spent: string | number;
  last_visit_at: string | null;
  hair_formula: string | null;
  allergies: string | null;
  preferences: string | null;
  private_notes: string | null;
}

export interface BusinessReportMetrics {
  summary: {
    totalAppointments: number;
    completedAppointments: number;
    cancelledAppointments: number;
    uniqueClients: number;
    recurringClients: number;
    retentionRate: number;
    totalRevenue: number;
  };
  topServices: Array<{ serviceName: string; bookings: number; revenue: number }>;
  peakHours: Array<{ hour_label: string; bookings: number }>;
}

export async function obtenerLealtadCliente(): Promise<LoyaltyCard[]> {
  const res = await api("/api/client/loyalty", { cache: "no-store" });
  if (!res.ok) return [];
  const data = (await res.json()) as { cards?: LoyaltyCard[] };
  return data.cards ?? [];
}

export async function obtenerListaEsperaCliente(): Promise<WaitlistEntry[]> {
  const res = await api("/api/client/waitlist", { cache: "no-store" });
  if (!res.ok) return [];
  const data = (await res.json()) as { entries?: WaitlistEntry[] };
  return data.entries ?? [];
}

export async function salirListaEsperaCliente(id: string): Promise<void> {
  await api(`/api/client/waitlist/${id}`, { method: "DELETE" });
}

export async function enviarPropinaCita(
  appointmentId: string,
  amount: number,
): Promise<{ checkoutUrl: string }> {
  const res = await api(`/api/client/appointments/${appointmentId}/tip`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ amount }),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    checkoutUrl?: string;
    error?: string;
  };
  if (!res.ok || !payload.checkoutUrl) {
    throw new Error(payload.error ?? "No se pudo abrir el pago de propina.");
  }
  return { checkoutUrl: payload.checkoutUrl };
}

export async function obtenerCuponesNegocio(): Promise<BusinessCoupon[]> {
  const res = await api("/api/business/coupons", { cache: "no-store" });
  if (!res.ok) return [];
  const data = (await res.json()) as { coupons?: BusinessCoupon[] };
  return data.coupons ?? [];
}

export async function crearCuponNegocio(input: {
  code: string;
  title: string;
  discountType: "percent" | "fixed";
  discountValue: number;
  startHour?: string;
  endHour?: string;
}) {
  const res = await api("/api/business/coupons", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? "No se pudo crear el cupón.");
  }
  return res.json();
}

export async function eliminarCuponNegocio(id: string) {
  await api(`/api/business/coupons/${id}`, { method: "DELETE" });
}

export async function obtenerCrmClientes(): Promise<CrmClientRow[]> {
  const res = await api("/api/business/crm/clients", { cache: "no-store" });
  if (!res.ok) return [];
  const data = (await res.json()) as { clients?: CrmClientRow[] };
  return data.clients ?? [];
}

export async function guardarNotaCrmCliente(
  clientId: string,
  input: {
    hairFormula?: string;
    allergies?: string;
    preferences?: string;
    privateNotes?: string;
  },
) {
  const res = await api(`/api/business/crm/clients/${clientId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error("No se pudo guardar la ficha del cliente.");
}

export async function obtenerListaEsperaNegocio(): Promise<WaitlistEntry[]> {
  const res = await api("/api/business/waitlist", { cache: "no-store" });
  if (!res.ok) return [];
  const data = (await res.json()) as { entries?: WaitlistEntry[] };
  return data.entries ?? [];
}

export async function notificarListaEsperaNegocio(id: string) {
  await api(`/api/business/waitlist/${id}/notify`, { method: "POST" });
}

export async function obtenerReportesNegocio(): Promise<BusinessReportMetrics | null> {
  const res = await api("/api/business/reports/metrics", { cache: "no-store" });
  if (!res.ok) return null;
  return (await res.json()) as BusinessReportMetrics;
}

export async function descargarCsvCitasNegocio(): Promise<void> {
  const res = await api("/api/business/reports/appointments.csv", {
    cache: "no-store",
  });
  if (!res.ok) throw new Error("No se pudo descargar el reporte CSV.");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "stylehub-citas.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
