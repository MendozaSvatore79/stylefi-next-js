import { api } from "@/lib/api";

export interface PayoutRecordItem {
  id: string;
  stripePayoutId: string;
  amountCents: number;
  currency: string;
  status: string;
  arrivalDate: string;
  failureCode: string | null;
  failureMessage: string | null;
}

export interface BusinessStripeStatus {
  businessId: string;
  stripeAccountId: string | null;
  stripeOnboardingCompleted: boolean;
  stripePayoutsEnabled: boolean;
  rfc: string | null;
  recentPayouts: PayoutRecordItem[];
}

export interface OnboardingResponse {
  stripeAccountId: string;
  onboardingUrl: string;
  payoutSchedule: {
    interval: "weekly";
    weeklyPayoutDays: ["monday"];
  };
}

export interface PayBookingResponse {
  paymentId: string;
  paymentIntentId: string;
  clientSecret: string;
  serviceAmountCents: number;
  grossAmountCents: number;
  platformFeeCents: number;
  netBusinessCents: number;
  currency: string;
}

export interface BookingPaymentStatusResponse {
  bookingId: string;
  bookingStatus: string;
  paymentStatus: string | null;
  stripePaymentIntentId: string | null;
  grossAmountCents: number | null;
  platformFeeCents: number | null;
  netBusinessCents: number | null;
  currency: string;
  paidAt: string | null;
}

export interface AdminFinanceOverview {
  summary: {
    totalSucceededPayments: number;
    grossVolumeCents: number;
    platformFeesCents: number;
    netToBusinessesCents: number;
    totalPaidOutCents: number;
    totalPaidOutCount: number;
    currency: string;
  };
  recentPayments: Array<{
    id: string;
    stripePaymentIntentId: string;
    grossAmountCents: number;
    platformFeeCents: number;
    netBusinessCents: number;
    currency: string;
    status: string;
    paidAt: string | null;
    createdAt: string;
    business: { id: string; name: string; rfc: string | null };
    booking: { id: string; serviceName: string; scheduledAt: string };
  }>;
  recentPayouts: Array<{
    id: string;
    stripePayoutId: string;
    stripeAccountId: string;
    amountCents: number;
    currency: string;
    status: string;
    arrivalDate: string;
    failureCode: string | null;
    failureMessage: string | null;
    business: {
      id: string;
      name: string;
      rfc: string | null;
      stripeAccountId: string | null;
    };
  }>;
}

export function formatearMxnCentavos(centavos: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(centavos / 100);
}

async function extraerError(res: Response, fallback: string): Promise<string> {
  const body = (await res.json().catch(() => null)) as
    | { message?: string | string[]; error?: string }
    | null;
  if (Array.isArray(body?.message) && body.message.length > 0) {
    return body.message[0];
  }
  if (typeof body?.message === "string") return body.message;
  if (typeof body?.error === "string") return body.error;
  return fallback;
}

export async function obtenerEstadoStripeConnect(
  businessId: string,
): Promise<BusinessStripeStatus> {
  const res = await api(`/api/businesses/${businessId}/stripe/status`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(
      await extraerError(res, "No se pudo consultar el estado de Stripe Connect."),
    );
  }
  return res.json() as Promise<BusinessStripeStatus>;
}

export async function iniciarOnboardingStripeConnect(
  businessId: string,
  payload?: { rfc?: string; returnUrl?: string; refreshUrl?: string },
): Promise<OnboardingResponse> {
  const res = await api(`/api/businesses/${businessId}/stripe/onboarding`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload ?? {}),
  });
  if (!res.ok) {
    throw new Error(
      await extraerError(res, "No se pudo iniciar la vinculación con Stripe."),
    );
  }
  return res.json() as Promise<OnboardingResponse>;
}

export async function crearEnlaceDashboardStripe(
  businessId: string,
): Promise<{ url: string }> {
  const res = await api(`/api/businesses/${businessId}/stripe/dashboard-link`, {
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(
      await extraerError(res, "No se pudo abrir el panel de depósitos en Stripe."),
    );
  }
  return res.json() as Promise<{ url: string }>;
}

export async function crearPagoCitaStripe(
  bookingId: string,
  customerEmail?: string,
): Promise<PayBookingResponse> {
  const res = await api(`/api/bookings/${bookingId}/pay`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(customerEmail ? { customerEmail } : {}),
  });
  if (!res.ok) {
    throw new Error(
      await extraerError(res, "No se pudo inicializar el pago de la cita."),
    );
  }
  return res.json() as Promise<PayBookingResponse>;
}

export async function consultarEstadoPagoCita(
  bookingId: string,
): Promise<BookingPaymentStatusResponse> {
  const res = await api(`/api/bookings/${bookingId}/payment-status`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(
      await extraerError(res, "No se pudo consultar el estado del pago."),
    );
  }
  return res.json() as Promise<BookingPaymentStatusResponse>;
}

export async function obtenerResumenFinanzasAdmin(
  limit = 50,
): Promise<AdminFinanceOverview> {
  const res = await api(`/api/admin/finance/overview?limit=${limit}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(
      await extraerError(res, "No se pudieron cargar las métricas financieras."),
    );
  }
  return res.json() as Promise<AdminFinanceOverview>;
}
