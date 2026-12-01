"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarClock,
  Scissors,
  Settings2,
  Users,
} from "lucide-react";

import PlatformOnboardingModal from "@/components/platform-onboarding-modal";
import { ErrorState, PageHeader, StatCard } from "@/components/ui/estado-interfaz";
import { api } from "@/lib/api";
import { avisoCitasPorCerrar } from "@/lib/citas-por-cerrar";
import { useLanguage } from "@/lib/language-context";

type Summary = {
  services: number;
  stylists: number;
  upcomingAppointments: number;
  monthlyRevenue: number;
  clients: number;
  branches: number;
  approvedBranches: number;
  citasPorCerrar?: number;
  hasRfc?: boolean;
  rfc?: string | null;
};

export default function NegocioDashboardPage() {
  const { t, language } = useLanguage();
  const en = language === "en";
  const [cargado, setCargado] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [summary, setSummary] = useState<Summary>({
    services: 0,
    stylists: 0,
    upcomingAppointments: 0,
    monthlyRevenue: 0,
    clients: 0,
    branches: 0,
    approvedBranches: 0,
  });
  const [showOnboarding, setShowOnboarding] = useState(false);

  const loadSummary = useCallback(async () => {
    setHasError(false);
    try {
      const [summaryResponse, onboardingResponse] = await Promise.all([
        api("/api/business/summary", { cache: "no-store" }),
        api("/api/onboarding", { cache: "no-store" }),
      ]);

      if (!summaryResponse.ok) {
        setHasError(true);
      } else {
        const payload = (await summaryResponse.json()) as { summary: Summary };
        setSummary(payload.summary);
      }

      if (onboardingResponse.ok) {
        const payload = (await onboardingResponse.json()) as { seen: boolean };
        setShowOnboarding(!payload.seen);
      }
    } catch {
      setHasError(true);
    } finally {
      setCargado(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [summaryResponse, onboardingResponse] = await Promise.all([
          api("/api/business/summary", { cache: "no-store" }),
          api("/api/onboarding", { cache: "no-store" }),
        ]);
        if (!active) return;

        if (!summaryResponse.ok) {
          setHasError(true);
        } else {
          const payload = (await summaryResponse.json()) as { summary: Summary };
          setSummary(payload.summary);
        }

        if (onboardingResponse.ok) {
          const payload = (await onboardingResponse.json()) as { seen: boolean };
          setShowOnboarding(!payload.seen);
        }
      } catch {
        if (active) setHasError(true);
      } finally {
        if (active) setCargado(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const closeOnboarding = async () => {
    try {
      await api("/api/onboarding", { method: "POST" });
    } catch {
      // No bloquea el cierre del modal
    } finally {
      setShowOnboarding(false);
    }
  };

  const avisoPorCerrar = cargado ? avisoCitasPorCerrar(summary.citasPorCerrar ?? 0, en ? "en" : "es") : null;
  const approvedLabel = en
    ? `${summary.approvedBranches} approved`
    : `${summary.approvedBranches} aprobada${summary.approvedBranches === 1 ? "" : "s"}`;

  const quickLinks = [
    { href: "/dashboard/negocio/citas", label: t("dashboard.business.reviewAppointments"), icon: CalendarClock },
    { href: "/dashboard/negocio/sucursales", label: t("dashboard.business.manageBranches"), icon: Building2 },
    { href: "/dashboard/negocio/servicios", label: t("dashboard.business.manageServices"), icon: Scissors },
    { href: "/dashboard/negocio/estilistas", label: t("dashboard.business.manageStylists"), icon: Users },
    { href: "/dashboard/negocio/configuracion", label: t("dashboard.business.configureSalon"), icon: Settings2 },
  ];

  return (
    <section className="space-y-6">
      <PageHeader
        meta={t("dashboard.business.summary")}
        title={t("dashboard.business.title")}
        description={t("dashboard.business.subtitle")}
        actions={
          <Link
            href="/dashboard/negocio/citas"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-zinc-900 px-3.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
          >
            {t("dashboard.business.reviewAppointments")}
            <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
          </Link>
        }
      />

      {hasError ? (
        <ErrorState
          title={en ? "Could not load business overview" : "No pudimos cargar el resumen del negocio"}
          onRetry={() => void loadSummary()}
        />
      ) : null}

      {avisoPorCerrar ? (
        <div role="status" data-aviso-por-cerrar className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" strokeWidth={1.5} aria-hidden="true" />
            <p>{avisoPorCerrar}</p>
          </div>
          <Link href="/dashboard/negocio/citas" className="text-xs font-medium text-amber-950 underline underline-offset-4">
            {en ? "Go to Appointments" : "Ir a Citas"}
          </Link>
        </div>
      ) : null}

      {cargado && summary.hasRfc === false ? (
        <div role="status" data-aviso-rfc className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" strokeWidth={1.5} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-amber-950">
                {en
                  ? "Online payments and bank withdrawals disabled (missing RFC)"
                  : "Pagos en línea y retiros bancarios deshabilitados (sin RFC)"}
              </p>
              <p className="mt-1 text-xs leading-5 text-amber-900">
                {en
                  ? "For SAT tax compliance, until you register your valid RFC in Settings, clients can only pay in cash at the branch and SPEI withdrawals remain locked."
                  : "Por cumplimiento fiscal ante el SAT, mientras no registres tu RFC en Configuración tus clientes solo podrán pagar en efectivo en sucursal y no podrás solicitar retiros SPEI."}
              </p>
              <Link
                href="/dashboard/negocio/configuracion"
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-amber-950 underline underline-offset-4"
              >
                {en ? "Register my RFC in Settings" : "Registrar mi RFC en Configuración"}
                <ArrowRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {cargado && summary.approvedBranches === 0 ? (
        <div role="status" data-aviso-visibilidad className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
          <p className="font-medium text-amber-950">
            {en ? "Your business is not visible in the catalog yet" : "Tu negocio todavía no aparece en el catálogo"}
          </p>
          <p className="mt-1 text-xs leading-5 text-amber-900">
            {summary.branches === 0
              ? en
                ? "Register your first branch; it will appear once approved by administration."
                : "Registra tu primera sucursal; aparecerá cuando la administración la apruebe."
              : en
                ? "It will appear once administration approves one of your branches."
                : "Aparecerá cuando la administración apruebe alguna de tus sucursales."}{" "}
            <Link href="/dashboard/negocio/sucursales" className="font-medium underline underline-offset-4">
              {en ? "Go to Branches" : "Ir a Sucursales"}
            </Link>
          </p>
        </div>
      ) : null}

      {/* Grilla balanceada 2x3: sin tarjetas huérfanas */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label={t("dashboard.business.upcoming")} value={summary.upcomingAppointments} loading={!cargado} />
        <StatCard label={t("dashboard.business.revenueMonth")} value={`$${summary.monthlyRevenue.toFixed(2)}`} accent loading={!cargado} />
        <StatCard label={t("dashboard.business.clients")} value={summary.clients} loading={!cargado} />
        <StatCard label={t("dashboard.business.branches")} value={summary.branches} detail={cargado ? approvedLabel : undefined} loading={!cargado} />
        <StatCard label={t("dashboard.business.services")} value={summary.services} loading={!cargado} />
        <StatCard label={t("dashboard.business.stylists")} value={summary.stylists} loading={!cargado} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <article className="rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <p className="text-xs font-medium text-zinc-500">{t("dashboard.business.quickActions")}</p>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {quickLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200/80 bg-zinc-50/50 px-3.5 py-3 text-sm font-medium text-zinc-800 transition-colors duration-150 hover:border-zinc-300 hover:bg-zinc-100/70"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="size-4 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
                    {item.label}
                  </span>
                  <ArrowRight className="size-3.5 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
                </Link>
              );
            })}
          </div>
        </article>

        <article className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-white">
          <div>
            <p className="text-xs font-medium text-zinc-400">{t("dashboard.business.monthlyPerformance")}</p>
            <p className="mt-3 font-mono text-3xl font-medium tracking-[-0.02em] text-white tabular-nums">
              ${summary.monthlyRevenue.toFixed(2)} <span className="text-sm text-zinc-400">MXN</span>
            </p>
            <p className="mt-2 text-xs leading-5 text-zinc-300">{t("dashboard.business.revenue")}</p>
          </div>
          <Link
            href="/dashboard/negocio/configuracion"
            className="mt-6 inline-flex h-9 w-fit items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-white/15"
          >
            {en ? "Review payouts & RFC" : "Revisar retiros y RFC"}
            <ArrowRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </article>
      </div>

      {showOnboarding ? <PlatformOnboardingModal accountType="negocio" onClose={() => void closeOnboarding()} /> : null}
    </section>
  );
}
