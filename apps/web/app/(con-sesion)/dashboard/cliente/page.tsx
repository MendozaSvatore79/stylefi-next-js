"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarCheck2, Check, CreditCard, Store } from "lucide-react";

import PlatformOnboardingModal from "@/components/platform-onboarding-modal";
import { EmptyState, ErrorState, PageHeader, SkeletonBlock, StatCard } from "@/components/ui/estado-interfaz";
import { useToast } from "@/components/toast";
import { colorEstado, etiquetaEstado, fechaHoraCita } from "@stylefi/shared";
import { useLanguage } from "@/lib/language-context";
import { api } from "@/lib/api";
import { AVISO_PAGOS, pagosEnLineaDe } from "@/lib/pagos-en-linea";

type Appointment = {
  id: string;
  service_name: string;
  scheduled_at: string;
  status: string;
  total_amount: string;
};

type PaymentMethod = {
  id: string;
  provider: string;
  is_default: boolean;
};

const TEXTOS = {
  es: {
    explorar: "Explorar salones",
    nuevaCita: "Agendar cita",
    verTodas: "Ver todas",
    errorCarga: "No pudimos cargar el resumen de tu cuenta.",
    sinActividad: "Sin reservas registradas todavía.",
  },
  en: {
    explorar: "Browse salons",
    nuevaCita: "Book appointment",
    verTodas: "View all",
    errorCarga: "We could not load your account overview.",
    sinActividad: "No bookings recorded yet.",
  },
} as const;

export default function ClienteDashboardPage() {
  const { t, language } = useLanguage();
  const { showToast } = useToast();
  const copy = TEXTOS[language];
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [pagosEnLinea, setPagosEnLinea] = useState<boolean | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const loadOverview = useCallback(async () => {
    setIsLoading(true);
    setHasError(false);
    try {
      const [appointmentsResponse, methodsResponse, onboardingResponse] = await Promise.all([
        api("/api/client/appointments", { cache: "no-store" }),
        api("/api/client/payment-methods", { cache: "no-store" }),
        api("/api/onboarding", { cache: "no-store" }),
      ]);

      if (!appointmentsResponse.ok && !methodsResponse.ok) {
        setHasError(true);
      }

      if (appointmentsResponse.ok) {
        const payload = (await appointmentsResponse.json()) as { appointments: Appointment[] };
        setAppointments(payload.appointments ?? []);
      }

      if (methodsResponse.ok) {
        const payload = (await methodsResponse.json()) as { methods: PaymentMethod[]; pagosEnLinea?: unknown };
        setMethods(payload.methods ?? []);
        setPagosEnLinea(pagosEnLineaDe(payload));
      }

      if (onboardingResponse.ok) {
        const payload = (await onboardingResponse.json()) as { seen: boolean };
        setShowOnboarding(!payload.seen);
      }
    } catch {
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [appointmentsResponse, methodsResponse, onboardingResponse] = await Promise.all([
          api("/api/client/appointments", { cache: "no-store" }),
          api("/api/client/payment-methods", { cache: "no-store" }),
          api("/api/onboarding", { cache: "no-store" }),
        ]);

        if (!active) return;

        if (!appointmentsResponse.ok && !methodsResponse.ok) {
          setHasError(true);
        }

        if (appointmentsResponse.ok) {
          const payload = (await appointmentsResponse.json()) as { appointments: Appointment[] };
          setAppointments(payload.appointments ?? []);
        }

        if (methodsResponse.ok) {
          const payload = (await methodsResponse.json()) as { methods: PaymentMethod[]; pagosEnLinea?: unknown };
          setMethods(payload.methods ?? []);
          setPagosEnLinea(pagosEnLineaDe(payload));
        }

        if (onboardingResponse.ok) {
          const payload = (await onboardingResponse.json()) as { seen: boolean };
          setShowOnboarding(!payload.seen);
        }
      } catch {
        if (active) setHasError(true);
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const closeOnboarding = async () => {
    try {
      const response = await api("/api/onboarding", { method: "POST" });
      if (!response.ok) {
        showToast({ type: "error", title: t("dashboard.client.welcome"), message: copy.errorCarga });
      }
    } catch {
      showToast({ type: "error", title: t("dashboard.client.welcome"), message: copy.errorCarga });
    } finally {
      setShowOnboarding(false);
    }
  };

  const totals = useMemo(() => {
    const pending = appointments.filter((item) => item.status === "pending").length;
    const confirmed = appointments.filter((item) => item.status === "confirmed").length;
    const spent = appointments
      .filter((item) => item.status === "completed")
      .reduce((sum, item) => sum + Number(item.total_amount), 0);

    return {
      appointments: appointments.length,
      pending,
      confirmed,
      methods: methods.length,
      spent,
    };
  }, [appointments, methods]);

  const defaultMethod = methods.find((item) => item.is_default);

  return (
    <section className="space-y-6">
      <PageHeader
        title={t("dashboard.client.welcome")}
        description={t("dashboard.client.subtitle")}
        actions={
          <>
            <Link
              href="/dashboard/cliente/salones"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 text-sm font-medium text-zinc-800 transition-colors duration-150 hover:bg-zinc-50"
            >
              <Store className="size-4 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
              {copy.explorar}
            </Link>
            <Link
              href="/dashboard/cliente/citas"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-zinc-900 px-3.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
            >
              {copy.nuevaCita}
              <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </>
        }
      />

      {hasError ? <ErrorState title={copy.errorCarga} onRetry={() => void loadOverview()} /> : null}

      <div className={`grid gap-4 sm:grid-cols-2 ${pagosEnLinea ? "xl:grid-cols-5" : "xl:grid-cols-4"}`}>
        <StatCard label={t("dashboard.client.totalAppointments")} value={totals.appointments} loading={isLoading} />
        <StatCard label={t("dashboard.client.pending")} value={totals.pending} loading={isLoading} />
        <StatCard label={t("dashboard.client.confirmed")} value={totals.confirmed} loading={isLoading} />
        {pagosEnLinea ? (
          <StatCard label={t("dashboard.client.methods")} value={totals.methods} loading={isLoading} />
        ) : null}
        <StatCard label={t("dashboard.client.spent")} value={`$${totals.spent.toFixed(2)}`} accent loading={isLoading} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <article className="rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-zinc-500">{t("dashboard.client.upcoming")}</p>
                <h3 className="mt-0.5 text-lg font-medium text-zinc-900">{t("dashboard.client.agenda")}</h3>
              </div>
              <Link
                href="/dashboard/cliente/citas"
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 transition-colors duration-150 hover:text-zinc-900"
              >
                {copy.verTodas}
                <ArrowRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-5">
              {isLoading ? (
                <div className="space-y-2.5">
                  {[1, 2, 3].map((row) => (
                    <SkeletonBlock key={row} className="h-14 w-full" />
                  ))}
                </div>
              ) : appointments.length === 0 ? (
                <EmptyState
                  icon={CalendarCheck2}
                  title={t("dashboard.client.noUpcoming")}
                  description={t("dashboard.client.noUpcomingDesc")}
                  action={
                    <Link
                      href="/dashboard/cliente/salones"
                      className="inline-flex h-9 items-center rounded-lg bg-zinc-900 px-3.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
                    >
                      {copy.explorar}
                    </Link>
                  }
                />
              ) : (
                <div className="divide-y divide-zinc-200/75 rounded-xl border border-zinc-200/80">
                  {appointments.slice(0, 5).map((appointment, index) => (
                    <div
                      key={appointment.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors duration-150 hover:bg-zinc-50/80"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="w-6 shrink-0 font-mono text-xs text-zinc-400 tabular-nums">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-zinc-900">{appointment.service_name}</p>
                          <p className="font-mono text-xs text-zinc-500 tabular-nums">
                            {fechaHoraCita(appointment.scheduled_at, language)}
                          </p>
                        </div>
                      </div>
                      <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${colorEstado(appointment.status)}`}>
                        {etiquetaEstado(appointment.status, language)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </article>

          <article className="rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
            <p className="text-xs font-medium text-zinc-500">{t("dashboard.client.activity")}</p>
            <h3 className="mt-0.5 text-lg font-medium text-zinc-900">{t("dashboard.client.latest")}</h3>

            <div className="mt-4">
              {isLoading ? (
                <div className="space-y-2">
                  <SkeletonBlock className="h-11 w-full" />
                  <SkeletonBlock className="h-11 w-full" />
                </div>
              ) : appointments.length === 0 ? (
                <p className="text-sm text-zinc-500">{copy.sinActividad}</p>
              ) : (
                <div className="divide-y divide-zinc-200/75 rounded-xl border border-zinc-200/80">
                  {appointments.slice(0, 3).map((appointment) => (
                    <div key={appointment.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                      <p className="truncate font-medium text-zinc-800">{appointment.service_name}</p>
                      <p className="shrink-0 font-mono text-sm font-medium text-zinc-900 tabular-nums">
                        ${Number(appointment.total_amount).toFixed(2)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </article>
        </div>

        <div className="space-y-6">
          {pagosEnLinea === false ? (
            <article role="status" className="rounded-xl border border-amber-200 bg-amber-50/70 p-5 text-sm leading-6 text-amber-900">
              {AVISO_PAGOS[language === "en" ? "en" : "es"]}
            </article>
          ) : null}

          {pagosEnLinea ? (
            <>
              <article className="rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-white">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-zinc-400">{t("dashboard.client.activeMethod")}</p>
                  <CreditCard className="size-4 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
                </div>
                <h3 className="mt-1 text-lg font-medium text-white">{t("dashboard.client.fastPay")}</h3>

                {defaultMethod ? (
                  <div className="mt-5 rounded-lg border border-white/10 bg-white/[0.04] p-3.5">
                    <p className="text-xs text-zinc-400">{t("dashboard.client.methodType")}</p>
                    <p className="mt-1 font-mono text-sm font-medium text-white">{defaultMethod.provider}</p>
                  </div>
                ) : (
                  <div className="mt-5 rounded-lg border border-dashed border-white/20 p-4 text-center">
                    <p className="text-xs text-zinc-300">{t("dashboard.client.noMethod")}</p>
                  </div>
                )}
              </article>

              <article className="rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
                <p className="text-xs font-medium text-zinc-500">{t("dashboard.client.savedMethods")}</p>
                <p className="mt-2 font-mono text-3xl font-medium text-zinc-900 tabular-nums">{totals.methods}</p>
                <p className="mt-2 text-xs leading-5 text-zinc-500">
                  {totals.methods > 0 ? t("dashboard.client.methodsActive") : t("dashboard.client.noMethodDesc")}
                </p>
              </article>
            </>
          ) : null}

          <article className="rounded-xl border border-zinc-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
            <p className="text-sm font-medium text-zinc-900">{t("dashboard.client.steps")}</p>
            <ul className="mt-3 space-y-2.5 text-xs leading-5 text-zinc-600">
              {[t("dashboard.client.step1"), t("dashboard.client.step2"), t("dashboard.client.step3")].map((step) => (
                <li key={step} className="flex items-start gap-2">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-[#b45309]" strokeWidth={1.5} aria-hidden="true" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </article>
        </div>
      </div>

      {showOnboarding ? <PlatformOnboardingModal accountType="cliente" onClose={() => void closeOnboarding()} /> : null}
    </section>
  );
}
