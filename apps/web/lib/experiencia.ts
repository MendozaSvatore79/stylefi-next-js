import { api } from "@/lib/api";

export interface RepeatableBooking {
  appointmentId: string;
  businessUserId: string;
  businessName: string;
  branchId: string | null;
  branchName: string | null;
  serviceId: string;
  serviceName: string;
  price: number;
  durationMinutes: number;
  stylistId: string | null;
  stylistName: string | null;
  lastScheduledAt: string;
}

export interface SalonMapPoint {
  branchId: string;
  businessUserId: string;
  branchName: string;
  businessName: string;
  address: string | null;
  city: string | null;
  latitude: number;
  longitude: number;
  imageUrl: string | null;
  averageRating: number | null;
  reviewCount: number;
  minPrice: number | null;
}

export interface QrPassData {
  appointmentId: string;
  checkinCode: string;
  qrPayload: string;
  status: string;
  checkedInAt: string | null;
  serviceName: string;
  scheduledAt: string;
  businessName: string;
  branchName: string | null;
  stylistName: string | null;
}

export interface StylistMetricItem {
  stylistId: string;
  name: string;
  specialization: string | null;
  available: boolean;
  completedAppointments: number;
  confirmedAppointments: number;
  revenueMxn: number;
  averageRating: number | null;
  reviewCount: number;
  portfolioCount: number;
}

export interface PortfolioItem {
  id: string;
  stylistId: string;
  imageUrl: string;
  caption: string | null;
}

async function parseError(res: Response, fallback: string): Promise<string> {
  const body = (await res.json().catch(() => null)) as
    | { message?: string | string[]; error?: string }
    | null;
  if (Array.isArray(body?.message) && body.message.length > 0) return body.message[0];
  if (typeof body?.message === "string") return body.message;
  if (typeof body?.error === "string") return body.error;
  return fallback;
}

export async function obtenerUltimaCitaRepetible(): Promise<RepeatableBooking | null> {
  const res = await api("/api/client/appointments/last-repeatable", { cache: "no-store" });
  if (!res.ok) return null;
  const data = (await res.json()) as { repeatable: RepeatableBooking | null };
  return data.repeatable;
}

export async function crearResenaCita(payload: {
  appointmentId: string;
  rating: number;
  comment?: string;
}) {
  const res = await api("/api/reviews", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseError(res, "No se pudo guardar tu reseña."));
  return res.json();
}

export async function obtenerMapaSalones(): Promise<SalonMapPoint[]> {
  const res = await api("/api/salons/map", { cache: "no-store" });
  if (!res.ok) return [];
  const data = (await res.json()) as { salons: SalonMapPoint[] };
  return data.salons ?? [];
}

export async function obtenerPaseQrCita(bookingId: string): Promise<QrPassData> {
  const res = await api(`/api/bookings/${bookingId}/qr-pass`, { cache: "no-store" });
  if (!res.ok) throw new Error(await parseError(res, "No se pudo cargar el pase QR."));
  return res.json() as Promise<QrPassData>;
}

export async function registrarCheckinQr(checkinCode: string) {
  const res = await api("/api/business/appointments/check-in", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ checkinCode }),
  });
  if (!res.ok) throw new Error(await parseError(res, "No se pudo registrar el check-in."));
  return res.json() as Promise<{
    alreadyCheckedIn: boolean;
    appointment: {
      id: string;
      serviceName: string;
      status: string;
      checkedInAt: string;
      clientName: string;
    };
  }>;
}

export async function obtenerMetricasEstilistas(
  period: "week" | "month" = "month",
): Promise<StylistMetricItem[]> {
  const res = await api(`/api/business/stylists/metrics?period=${period}`, { cache: "no-store" });
  if (!res.ok) return [];
  const data = (await res.json()) as { stylists: StylistMetricItem[] };
  return data.stylists ?? [];
}

export async function bloquearDiaEstilista(stylistId: string, date: string, reason?: string) {
  const res = await api(`/api/business/stylists/${stylistId}/quick-block`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ date, reason }),
  });
  if (!res.ok) throw new Error(await parseError(res, "No se pudo bloquear el día."));
  return res.json();
}

export async function obtenerPortafolioEstilista(stylistId: string): Promise<PortfolioItem[]> {
  const res = await api(`/api/stylists/${stylistId}/portfolio`, { cache: "no-store" });
  if (!res.ok) return [];
  const data = (await res.json()) as { items: PortfolioItem[] };
  return data.items ?? [];
}

export async function agregarFotoPortafolio(
  stylistId: string,
  imageUrl: string,
  caption?: string,
) {
  const res = await api(`/api/business/stylists/${stylistId}/portfolio`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageUrl, caption }),
  });
  if (!res.ok) throw new Error(await parseError(res, "No se pudo agregar la foto al portafolio."));
  return res.json();
}

export async function eliminarFotoPortafolio(stylistId: string, itemId: string) {
  const res = await api(`/api/business/stylists/${stylistId}/portfolio/${itemId}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error(await parseError(res, "No se pudo eliminar la foto."));
  return res.json();
}
