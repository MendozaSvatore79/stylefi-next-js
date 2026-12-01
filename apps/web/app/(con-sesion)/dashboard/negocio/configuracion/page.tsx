"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Landmark,
  ShieldCheck,
} from "lucide-react";

import AccountSecurityPanel from "@/components/account-security-panel";
import Campo from "@/components/campo";
import { EmptyState, PageHeader, SkeletonBlock, StatCard } from "@/components/ui/estado-interfaz";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/toast";
import { api } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";
import { errorTelefono, errorTexto, LIMITES, limpiarTelefono, primerError } from "@/lib/validacion";

type BusinessProfile = {
  business_name: string | null;
  phone: string | null;
  rfc?: string | null;
  has_rfc?: boolean;
  salon_name: string | null;
  description: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  latitude: string | null;
  longitude: string | null;
  website: string | null;
  image_url: string | null;
  opening_hours: string | null;
  closing_hours: string | null;
};

type PayoutRecord = {
  id: string;
  amount: string | number;
  bank_name: string;
  account_holder: string;
  clabe_masked: string;
  rfc: string;
  status: string;
  reference_code: string;
  notes: string | null;
  created_at: string;
};

type PayoutResponse = {
  hasRfc: boolean;
  rfc: string | null;
  legalStatusMessage?: string;
  balance?: {
    available: number;
    totalEarnedOnline: number;
    totalWithdrawn: number;
    currency: string;
  };
  bankAccount?: {
    bank_name: string;
    account_holder: string;
    clabe: string;
    updated_at?: string;
  } | null;
  payouts?: PayoutRecord[];
};

const BANCOS_ABM: Record<string, string> = {
  "002": "Citibanamex",
  "012": "BBVA México",
  "014": "Santander",
  "021": "HSBC",
  "030": "Banco del Bajío",
  "036": "Inbursa",
  "044": "Scotiabank",
  "058": "Banregio",
  "072": "Banorte",
  "127": "Banco Azteca",
  "137": "Bancoppel",
  "646": "STP (Sistema de Transferencias y Pagos)",
  "722": "Mercado Pago W",
};

function validarClabe18(clabeRaw: string, en: boolean): { valida: boolean; banco: string; error?: string } {
  const clabe = clabeRaw.replace(/\D/g, "");
  if (clabe.length !== 18) {
    return {
      valida: false,
      banco: "",
      error: en ? "CLABE must have exactly 18 digits." : "La CLABE interbancaria debe tener exactamente 18 dígitos.",
    };
  }
  const pesos = [3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7];
  let suma = 0;
  for (let i = 0; i < 17; i++) {
    suma += (Number(clabe[i]) * pesos[i]) % 10;
  }
  const digitoControl = (10 - (suma % 10)) % 10;
  if (digitoControl !== Number(clabe[17])) {
    return {
      valida: false,
      banco: "",
      error: en
        ? "Invalid CLABE check digit (ABM Modulo 10)."
        : "El dígito verificador de la CLABE es inválido (Módulo 10 ABM).",
    };
  }
  const prefijo = clabe.slice(0, 3);
  return { valida: true, banco: BANCOS_ABM[prefijo] || (en ? `Bank (${prefijo})` : `Institución bancaria (${prefijo})`) };
}

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:opacity-60";

const T = {
  seccion: { es: "Configuración", en: "Settings" },
  titulo: { es: "Ajustes del negocio", en: "Business settings" },
  descripcion: {
    es: "Administra datos legales, RFC fiscal, seguridad de acceso y retiros bancarios SPEI.",
    en: "Manage legal business details, SAT tax ID (RFC), account security, and SPEI payouts.",
  },
  perfil: { es: "Perfil", en: "Profile" },
  seguridad: { es: "Seguridad", en: "Security" },
  facturacion: { es: "Retiros y CLABE", en: "Payouts & CLABE" },
  datosNegocio: { es: "Datos del negocio", en: "Business details" },
  porSucursal: {
    es: "El nombre público, dirección, horario y fotografía de cada establecimiento se editan en Sucursales.",
    en: "Public name, address, hours, and photo are managed per branch under Branches.",
  },
  principal: { es: "Sucursal principal", en: "Primary branch" },
  sinSucursales: { es: "Todavía no tienes sucursales registradas.", en: "You have no registered branches yet." },
  editarSucursales: { es: "Ir a Sucursales", en: "Go to Branches" },
  infoCuenta: { es: "Información fiscal y de contacto", en: "Tax and contact information" },
  nombreLegal: { es: "Nombre legal del negocio", en: "Legal business name" },
  telefonoContacto: { es: "Teléfono de contacto", en: "Contact phone" },
  telefonoPlaceholder: { es: "10 dígitos", en: "10 digits" },
  accesoSeguridad: { es: "Acceso y seguridad", en: "Access and security" },
  revisaFormulario: { es: "Revisa el formulario", en: "Check the form" },
  noSeGuardoPerfil: { es: "No se pudo guardar el perfil.", en: "Could not save profile." },
  perfilActualizado: { es: "Perfil actualizado", en: "Profile updated" },
  perfilActualizadoDesc: { es: "Tus datos de negocio se guardaron correctamente.", en: "Your business details were saved." },
  noSeGuardo: { es: "No se pudo guardar", en: "Could not save" },
  intentaDeNuevo: { es: "Intenta de nuevo", en: "Please try again" },
} as const;

export default function NegocioConfiguracionPage() {
  const { language } = useLanguage();
  const en = language === "en";
  const { showToast } = useToast();

  const [activeSection, setActiveSection] = useState<"profile" | "security" | "billing">("profile");
  const [isSaving, setIsSaving] = useState(false);
  const [primaryBranch, setPrimaryBranch] = useState<{
    id: string;
    branch_name: string;
    validation_status: string;
    address: string | null;
    city: string | null;
  } | null>(null);
  const [cargado, setCargado] = useState(false);
  const [telefonoGuardado, setTelefonoGuardado] = useState("");
  const [hasRfc, setHasRfc] = useState(false);
  const [payoutInfo, setPayoutInfo] = useState<PayoutResponse | null>(null);
  const [clabeForm, setClabeForm] = useState({ clabe: "", accountHolder: "", bankName: "" });
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [isSavingClabe, setIsSavingClabe] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [form, setForm] = useState({
    businessName: "",
    phone: "",
    rfc: "",
    salonName: "",
    description: "",
    address: "",
    city: "",
    state: "",
    postalCode: "",
    latitude: "",
    longitude: "",
    website: "",
    imageUrl: "",
    openingHours: "",
    closingHours: "",
  });

  const loadPayouts = useCallback(async (currentRfc?: string | null) => {
    try {
      const res = await api("/api/business/payouts", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as PayoutResponse;
        setPayoutInfo(data);
        if (data.bankAccount) {
          setClabeForm({
            clabe: data.bankAccount.clabe || "",
            accountHolder: data.bankAccount.account_holder || "",
            bankName: data.bankAccount.bank_name || "",
          });
        }
        return;
      }
    } catch {
      // Mantiene estado previo si falla temporalmente
    }
    const rfcVal = (currentRfc ?? "").trim().toUpperCase();
    setPayoutInfo((prev) =>
      prev ?? {
        hasRfc: rfcVal.length >= 12,
        rfc: rfcVal || null,
        balance: { available: 0, totalEarnedOnline: 0, totalWithdrawn: 0, currency: "MXN" },
        bankAccount: null,
        payouts: [],
      },
    );
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await api("/api/business/profile", { cache: "no-store" });
        if (!active) return;
        if (!response.ok) {
          showToast({
            type: "error",
            title: en ? "Could not load settings" : "No se pudo cargar la configuración",
          });
          setCargado(true);
          return;
        }

        const payload = (await response.json()) as { profile: BusinessProfile | null; primaryBranch?: typeof primaryBranch };
        setPrimaryBranch(payload.primaryBranch ?? null);
        setCargado(true);
        if (!payload.profile) return;

        const rfcLoaded = (payload.profile.rfc ?? "").trim().toUpperCase();
        setTelefonoGuardado(payload.profile.phone ?? "");
        setHasRfc(Boolean(payload.profile.has_rfc || rfcLoaded.length >= 12));
        setForm({
          businessName: payload.profile.business_name ?? "",
          phone: payload.profile.phone ?? "",
          rfc: rfcLoaded,
          salonName: payload.profile.salon_name ?? "",
          description: payload.profile.description ?? "",
          address: payload.profile.address ?? "",
          city: payload.profile.city ?? "",
          state: payload.profile.state ?? "",
          postalCode: payload.profile.postal_code ?? "",
          latitude: payload.profile.latitude ?? "",
          longitude: payload.profile.longitude ?? "",
          website: payload.profile.website ?? "",
          imageUrl: payload.profile.image_url ?? "",
          openingHours: payload.profile.opening_hours ?? "",
          closingHours: payload.profile.closing_hours ?? "",
        });
        await loadPayouts(rfcLoaded);
      } catch {
        if (active) {
          showToast({
            type: "error",
            title: en ? "Connection error" : "Error de conexión",
          });
          setCargado(true);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [en, loadPayouts, showToast]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const rfcClean = form.rfc.trim().toUpperCase();
    if (rfcClean && !/^[A-Z&Ñ]{3,4}\d{6}[A-Z0-9]{3}$/.test(rfcClean)) {
      showToast({
        type: "error",
        title: en ? "Invalid RFC" : "RFC inválido",
        message: en
          ? "Enter a valid 12 or 13 character Mexican tax ID (RFC)."
          : "Ingresa un RFC válido de 12 o 13 caracteres emitido por el SAT.",
      });
      return;
    }

    const errorDeCampos = primerError(
      errorTexto(form.businessName, { es: "El nombre legal del negocio", en: "The legal name" }, LIMITES.nombreLegal, language),
      form.phone === telefonoGuardado ? null : errorTelefono(form.phone, language),
    );
    if (errorDeCampos) {
      showToast({ type: "error", title: T.revisaFormulario[language], message: errorDeCampos });
      return;
    }
    setIsSaving(true);

    try {
      const response = await api("/api/business/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: form.businessName,
          phone: form.phone,
          rfc: rfcClean || null,
          salonName: form.salonName,
          description: form.description,
          address: form.address,
          city: form.city,
          state: form.state,
          postalCode: form.postalCode,
          latitude: form.latitude ? Number(form.latitude) : null,
          longitude: form.longitude ? Number(form.longitude) : null,
          website: form.website,
          imageUrl: form.imageUrl,
          openingHours: form.openingHours,
          closingHours: form.closingHours,
        }),
      });

      const payload = (await response.json()) as { error?: string; has_rfc?: boolean };
      if (!response.ok) throw new Error(payload.error ?? T.noSeGuardoPerfil[language]);

      const nuevoHasRfc = Boolean(payload.has_rfc ?? rfcClean.length >= 12);
      setHasRfc(nuevoHasRfc);
      setForm((prev) => ({ ...prev, rfc: rfcClean }));
      await loadPayouts(rfcClean);

      showToast({
        type: "success",
        title: T.perfilActualizado[language],
        message: nuevoHasRfc
          ? en
            ? "Business details and RFC saved. Online payments and CLABE payouts enabled."
            : "Datos del negocio y RFC fiscal guardados. Pagos en línea y retiros CLABE habilitados."
          : T.perfilActualizadoDesc[language],
      });
    } catch (error) {
      showToast({
        type: "error",
        title: T.noSeGuardo[language],
        message: error instanceof Error ? error.message : T.intentaDeNuevo[language],
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveClabe = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!hasRfc) {
      showToast({
        type: "error",
        title: en ? "RFC required" : "RFC requerido",
        message: en
          ? "Register your tax ID (RFC) in the Profile tab before linking a CLABE account."
          : "Registra tu RFC en la pestaña Perfil antes de vincular una cuenta CLABE.",
      });
      return;
    }
    const check = validarClabe18(clabeForm.clabe, en);
    if (!check.valida) {
      showToast({ type: "error", title: en ? "Invalid CLABE" : "CLABE inválida", message: check.error });
      return;
    }
    if (!clabeForm.accountHolder.trim()) {
      showToast({
        type: "error",
        title: en ? "Account holder required" : "Titular requerido",
        message: en ? "Enter the account holder's full name or legal name." : "Ingresa el nombre completo o razón social del titular.",
      });
      return;
    }

    setIsSavingClabe(true);
    try {
      const res = await api("/api/business/payouts/account", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clabe: clabeForm.clabe.replace(/\D/g, ""),
          accountHolder: clabeForm.accountHolder.trim(),
          bankName: clabeForm.bankName.trim() || check.banco,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(payload.error ?? T.noSeGuardo[language]);

      showToast({
        type: "success",
        title: en ? "CLABE account saved" : "Cuenta CLABE vinculada",
        message: en ? `Verified CLABE (${check.banco}) saved for SPEI payouts.` : `CLABE verificada (${check.banco}) guardada para tus retiros.`,
      });
      await loadPayouts(form.rfc);
    } catch (error) {
      showToast({
        type: "error",
        title: en ? "Could not save CLABE" : "No se pudo vincular CLABE",
        message: error instanceof Error ? error.message : T.intentaDeNuevo[language],
      });
    } finally {
      setIsSavingClabe(false);
    }
  };

  const handleWithdraw = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!hasRfc) {
      showToast({
        type: "error",
        title: en ? "Withdrawals locked (no RFC)" : "Retiros bloqueados (sin RFC)",
        message: en ? "Register your RFC in the Profile tab to enable payouts." : "Registra tu RFC en Perfil para habilitar retiros.",
      });
      return;
    }
    const amount = Number(withdrawAmount);
    if (!Number.isFinite(amount) || amount < 50) {
      showToast({
        type: "error",
        title: en ? "Invalid amount" : "Monto inválido",
        message: en ? "Minimum SPEI withdrawal is $50.00 MXN." : "El monto mínimo de retiro SPEI es de $50.00 MXN.",
      });
      return;
    }

    setIsWithdrawing(true);
    try {
      const res = await api("/api/business/payouts/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        payout?: { reference_code?: string };
      };
      if (!res.ok) throw new Error(payload.error ?? (en ? "Could not process withdrawal." : "No se pudo procesar el retiro."));

      setWithdrawAmount("");
      const ref = payload.payout?.reference_code ?? "SPEI";
      showToast({
        type: "success",
        title: en ? "SPEI payout processed" : "Retiro SPEI procesado",
        message: en
          ? `Transferred $${amount.toFixed(2)} MXN to your CLABE (${ref}).`
          : `Se transfirieron $${amount.toFixed(2)} MXN a tu cuenta CLABE (${ref}).`,
      });
      await loadPayouts(form.rfc);
    } catch (error) {
      showToast({
        type: "error",
        title: en ? "Withdrawal failed" : "No se pudo retirar",
        message: error instanceof Error ? error.message : T.intentaDeNuevo[language],
      });
    } finally {
      setIsWithdrawing(false);
    }
  };

  const available = Number(payoutInfo?.balance?.available ?? 0);
  const grossOnline = Number(payoutInfo?.balance?.totalEarnedOnline ?? 0);
  const withdrawn = Number(payoutInfo?.balance?.totalWithdrawn ?? 0);
  const payouts = payoutInfo?.payouts ?? [];
  const savedBank = payoutInfo?.bankAccount ?? null;

  const branchStatusLabel = (status: string) => {
    if (status === "approved") return en ? "Approved" : "Aprobada";
    if (status === "rejected") return en ? "Rejected" : "Rechazada";
    return en ? "Pending review" : "Pendiente de aprobación";
  };

  const fechaFormatter = new Intl.DateTimeFormat(en ? "en-US" : "es-MX", {
    timeZone: "America/Mexico_City",
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <section className="space-y-6">
      <PageHeader meta={T.seccion[language]} title={T.titulo[language]} description={T.descripcion[language]} />

      <div className="inline-flex flex-wrap rounded-lg bg-zinc-100 p-1">
        {(
          [
            { id: "profile", label: T.perfil[language], icon: Building2 },
            { id: "billing", label: T.facturacion[language], icon: CreditCard },
            { id: "security", label: T.seguridad[language], icon: ShieldCheck },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`inline-flex h-9 items-center gap-2 rounded-md px-3.5 text-sm font-medium transition-colors duration-150 ${
                active ? "bg-white text-zinc-900 shadow-[0_1px_2px_rgba(24,24,27,0.06)]" : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              <Icon className="size-4 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeSection === "profile" ? (
        <article className="space-y-6 rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <div>
            <h3 className="text-lg font-medium text-zinc-900">{T.datosNegocio[language]}</h3>
            <p className="mt-1 text-sm text-zinc-500">{T.porSucursal[language]}</p>
          </div>

          <div data-sucursal-principal className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-zinc-500">{T.principal[language]}</p>
              {!cargado ? (
                <SkeletonBlock className="mt-2 h-5 w-48" />
              ) : primaryBranch ? (
                <>
                  <p className="mt-1 text-sm font-medium text-zinc-900">{primaryBranch.branch_name}</p>
                  <p className="text-xs text-zinc-500">
                    {[primaryBranch.address, primaryBranch.city].filter(Boolean).join(" · ") || (en ? "No address" : "Sin dirección")}
                    {" · "}
                    {branchStatusLabel(primaryBranch.validation_status)}
                  </p>
                </>
              ) : (
                <p className="mt-1 text-sm text-zinc-500">{T.sinSucursales[language]}</p>
              )}
            </div>
            <Link
              href="/dashboard/negocio/sucursales"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 transition-colors duration-150 hover:bg-zinc-50"
            >
              {T.editarSucursales[language]}
              <ArrowRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>

          <form className="space-y-5" onSubmit={handleSubmit}>
            <div className="space-y-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-5">
              <p className="text-sm font-medium text-zinc-900">{T.infoCuenta[language]}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo etiqueta={T.nombreLegal[language]}>
                  <input
                    value={form.businessName}
                    onChange={(event) => setForm((current) => ({ ...current, businessName: event.target.value }))}
                    maxLength={LIMITES.nombreLegal}
                    placeholder={T.nombreLegal[language]}
                    className={INPUT_CLASS}
                  />
                </Campo>
                <Campo etiqueta={T.telefonoContacto[language]}>
                  <input
                    value={form.phone}
                    onChange={(event) => setForm((current) => ({ ...current, phone: limpiarTelefono(event.target.value) }))}
                    inputMode="numeric"
                    autoComplete="tel"
                    placeholder={T.telefonoPlaceholder[language]}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </Campo>
              </div>

              <div>
                <Campo
                  etiqueta={
                    en
                      ? "Tax ID (RFC) · Required for online Stripe payments and CLABE payouts"
                      : "RFC fiscal (SAT) · Requerido para pagos en línea y retiros CLABE"
                  }
                >
                  <input
                    value={form.rfc}
                    onChange={(event) => setForm((current) => ({ ...current, rfc: event.target.value.toUpperCase() }))}
                    maxLength={13}
                    placeholder="ABC210514XY9"
                    className={`${INPUT_CLASS} font-mono uppercase`}
                  />
                </Campo>

                {hasRfc ? (
                  <p className="mt-2 flex items-start gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
                    <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-700" strokeWidth={1.5} aria-hidden="true" />
                    <span>
                      {en
                        ? `Registered RFC (${form.rfc}). Clients can pay online and SPEI payouts are unlocked.`
                        : `RFC registrado (${form.rfc}). Tus clientes pueden pagar en línea y tienes habilitados los retiros SPEI.`}
                    </span>
                  </p>
                ) : (
                  <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs leading-5 text-amber-900">
                    <strong className="font-medium">{en ? "Tax notice (SAT):" : "Aviso fiscal (SAT):"}</strong>{" "}
                    {en
                      ? "Without a registered RFC, clients can only pay in cash at your branch and bank withdrawals remain disabled."
                      : "Sin RFC registrado, tus clientes solo podrán pagar en efectivo en sucursal y los retiros bancarios permanecerán deshabilitados."}
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-zinc-900 px-5 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving ? (en ? "Saving..." : "Guardando...") : en ? "Save changes" : "Guardar cambios"}
            </button>
          </form>
        </article>
      ) : null}

      {activeSection === "billing" ? (
        <div className="space-y-6">
          {!hasRfc ? (
            <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50/70 p-5 text-sm text-amber-900">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" strokeWidth={1.5} aria-hidden="true" />
                <div>
                  <p className="font-medium text-amber-950">
                    {en ? "Payouts locked until RFC is registered" : "Retiros bloqueados por falta de RFC fiscal"}
                  </p>
                  <p className="mt-1 text-xs leading-5">
                    {en
                      ? "Register your valid SAT tax ID (RFC) in the Profile tab to unlock online payments and CLABE withdrawals."
                      : "Registra un RFC válido en la pestaña Perfil para habilitar pagos en línea y vincular tu cuenta CLABE."}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveSection("profile")}
                    className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
                  >
                    {en ? "Go to Profile to add RFC" : "Ir a Perfil para registrar RFC"}
                    <ArrowRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label={en ? "Available for payout" : "Disponible para retiro"} value={`$${available.toFixed(2)}`} accent loading={!cargado} />
            <StatCard label={en ? "Online revenue (MXN)" : "Ingresos en línea (MXN)"} value={`$${grossOnline.toFixed(2)}`} loading={!cargado} />
            <StatCard label={en ? "Total withdrawn (MXN)" : "Total retirado (MXN)"} value={`$${withdrawn.toFixed(2)}`} loading={!cargado} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleSaveClabe}
              className="space-y-4 rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]"
            >
              <div>
                <h3 className="text-base font-medium text-zinc-900">
                  {en ? "CLABE bank account (18 digits)" : "Cuenta bancaria CLABE (18 dígitos)"}
                </h3>
                <p className="mt-1 text-xs text-zinc-500">
                  {en ? "Validated with Banxico ABM Modulo 10 checksum." : "Validada con dígito verificador Módulo 10 ABM."}
                </p>
              </div>

              <Campo etiqueta={en ? "18-digit CLABE" : "CLABE interbancaria (18 dígitos)"}>
                <input
                  value={clabeForm.clabe}
                  disabled={!hasRfc}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 18);
                    const pref = digits.slice(0, 3);
                    setClabeForm((prev) => ({
                      ...prev,
                      clabe: digits,
                      bankName: BANCOS_ABM[pref] || prev.bankName,
                    }));
                  }}
                  inputMode="numeric"
                  maxLength={18}
                  placeholder="012180001234567899"
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </Campo>

              {clabeForm.clabe.length === 18 ? (
                (() => {
                  const v = validarClabe18(clabeForm.clabe, en);
                  return v.valida ? (
                    <p className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-medium text-emerald-900">
                      <CheckCircle2 className="size-3.5 shrink-0 text-emerald-700" strokeWidth={1.5} aria-hidden="true" />
                      {en ? `Verified CLABE · Bank: ${v.banco}` : `CLABE verificada · Banco: ${v.banco}`}
                    </p>
                  ) : (
                    <p className="rounded-lg border border-red-200 bg-red-50/70 px-3 py-2 text-xs font-medium text-red-800">
                      {v.error}
                    </p>
                  );
                })()
              ) : null}

              <Campo etiqueta={en ? "Bank institution" : "Institución bancaria"}>
                <input
                  value={clabeForm.bankName}
                  disabled={!hasRfc}
                  onChange={(e) => setClabeForm((prev) => ({ ...prev, bankName: e.target.value }))}
                  placeholder={en ? "e.g. BBVA México" : "Ej. BBVA México"}
                  className={INPUT_CLASS}
                />
              </Campo>

              <Campo etiqueta={en ? "Account holder (name or legal entity)" : "Titular de la cuenta (nombre o razón social)"}>
                <input
                  value={clabeForm.accountHolder}
                  disabled={!hasRfc}
                  onChange={(e) => setClabeForm((prev) => ({ ...prev, accountHolder: e.target.value }))}
                  placeholder={en ? "Full name or business name" : "Nombre completo o razón social"}
                  className={INPUT_CLASS}
                />
              </Campo>

              <button
                type="submit"
                disabled={!hasRfc || isSavingClabe}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSavingClabe ? (en ? "Saving CLABE..." : "Guardando CLABE...") : en ? "Save CLABE account" : "Guardar cuenta CLABE"}
              </button>
            </form>

            <form
              onSubmit={handleWithdraw}
              className="flex flex-col justify-between space-y-4 rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]"
            >
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-medium text-zinc-900">
                    {en ? "Request SPEI payout" : "Solicitar retiro SPEI"}
                  </h3>
                  <p className="mt-1 text-xs text-zinc-500">
                    {en ? "Transfer available online earnings directly to your saved CLABE." : "Transfiere tu saldo disponible directamente a tu cuenta CLABE."}
                  </p>
                </div>

                <Campo etiqueta={en ? "Amount to withdraw in MXN (min. $50.00)" : "Monto a retirar en MXN (mín. $50.00)"}>
                  <input
                    type="number"
                    min={50}
                    step="0.01"
                    disabled={!hasRfc || !savedBank}
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    placeholder="500.00"
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </Campo>

                <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3.5 text-xs text-zinc-600">
                  {savedBank ? (
                    <div className="flex items-start gap-2.5">
                      <Landmark className="mt-0.5 size-4 shrink-0 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
                      <div>
                        <p className="font-medium text-zinc-900">
                          {savedBank.bank_name} · <span className="font-mono">••••{savedBank.clabe.slice(-4)}</span>
                        </p>
                        <p className="mt-0.5 text-zinc-500">{savedBank.account_holder}</p>
                      </div>
                    </div>
                  ) : (
                    <p>{en ? "Save your 18-digit CLABE account on the left first." : "Primero guarda tu cuenta CLABE de 18 dígitos en el formulario de la izquierda."}</p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={!hasRfc || !savedBank || isWithdrawing}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#b45309] px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#92400e] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isWithdrawing ? (en ? "Processing SPEI..." : "Procesando SPEI...") : en ? "Withdraw to CLABE" : "Retirar fondos a mi CLABE"}
              </button>
            </form>
          </div>

          {/* Historial de retiros SPEI (ahora visible y conectado al backend) */}
          <article className="rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-medium text-zinc-900">
                {en ? "SPEI payout history" : "Historial de retiros SPEI"}
              </h3>
              <span className="font-mono text-xs text-zinc-500 tabular-nums">{payouts.length}</span>
            </div>

            <div className="mt-4">
              {payouts.length === 0 ? (
                <EmptyState
                  icon={Landmark}
                  title={en ? "No withdrawals yet" : "Sin retiros registrados"}
                  description={
                    en
                      ? "Your completed SPEI transfers and reference codes will appear here."
                      : "Tus transferencias SPEI realizadas y sus códigos de referencia aparecerán aquí."
                  }
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{en ? "Reference" : "Referencia"}</TableHead>
                      <TableHead>{en ? "Destination" : "Destino"}</TableHead>
                      <TableHead>{en ? "Date" : "Fecha"}</TableHead>
                      <TableHead>{en ? "Status" : "Estado"}</TableHead>
                      <TableHead className="text-right">{en ? "Amount" : "Monto"}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payouts.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="font-mono text-xs font-medium text-zinc-900">{item.reference_code}</TableCell>
                        <TableCell className="text-xs">
                          <span className="font-medium text-zinc-800">{item.bank_name}</span>{" "}
                          <span className="font-mono text-zinc-500">{item.clabe_masked}</span>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-zinc-500 tabular-nums">
                          {fechaFormatter.format(new Date(item.created_at))}
                        </TableCell>
                        <TableCell>
                          <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                            {item.status === "completed" ? (en ? "Completed" : "Completado") : item.status}
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm font-medium text-zinc-900 tabular-nums">
                          ${Number(item.amount).toFixed(2)} MXN
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </article>
        </div>
      ) : null}

      {activeSection === "security" ? <AccountSecurityPanel title={T.accesoSeguridad[language]} /> : null}
    </section>
  );
}
