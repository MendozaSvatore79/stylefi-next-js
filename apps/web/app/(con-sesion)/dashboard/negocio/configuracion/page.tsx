"use client";

import Link from "next/link";
import { use, useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Building2, CreditCard, ShieldCheck } from "lucide-react";

import AccountSecurityPanel from "@/components/account-security-panel";
import Campo from "@/components/campo";
import CobrosConTarjeta from "@/components/cobros-con-tarjeta";
import { PageHeader, SkeletonBlock } from "@/components/ui/estado-interfaz";
import { useToast } from "@/components/toast";
import ZonaHorariaAjuste from "@/components/zona-horaria-ajuste";
import { api } from "@/lib/api";
import { regresoDeStripe } from "@/lib/cobros-con-tarjeta";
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

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:opacity-60";

const T = {
  seccion: { es: "Configuración", en: "Settings" },
  titulo: { es: "Ajustes del negocio", en: "Business settings" },
  descripcion: {
    es: "Administra los datos del negocio, la seguridad de acceso y los cobros.",
    en: "Manage your business details, account security, and payments.",
  },
  perfil: { es: "Perfil", en: "Profile" },
  seguridad: { es: "Seguridad", en: "Security" },
  facturacion: { es: "Facturación", en: "Billing" },
  proximamente: { es: "Próximamente", en: "Coming soon" },
  proximamenteDesc: { es: "Los planes y la facturación para negocios llegarán pronto.", en: "Plans and billing for businesses are coming soon." },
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
  rfc: { es: "RFC (opcional)", en: "Tax ID / RFC (optional)" },
  rfcEjemplo: { es: "Ej. ABC210514XY9", en: "e.g. ABC210514XY9" },
  rfcAyuda: {
    es: "12 caracteres si es persona moral, 13 si es persona física. Es opcional: los cobros con tarjeta no dependen de él.",
    en: "12 characters for a company, 13 for an individual. It's optional: card payments don't depend on it.",
  },
  rfcInvalido: {
    es: "El RFC debe tener 12 o 13 caracteres, como lo emite el SAT (ej. ABC210514XY9).",
    en: "The RFC must have 12 or 13 characters, as issued by the SAT (e.g. ABC210514XY9).",
  },
  accesoSeguridad: { es: "Acceso y seguridad", en: "Access and security" },
  revisaFormulario: { es: "Revisa el formulario", en: "Check the form" },
  noSeGuardoPerfil: { es: "No se pudo guardar el perfil.", en: "Could not save profile." },
  perfilActualizado: { es: "Perfil actualizado", en: "Profile updated" },
  perfilActualizadoDesc: { es: "Tus datos de negocio se guardaron correctamente.", en: "Your business details were saved." },
  noSeGuardo: { es: "No se pudo guardar", en: "Could not save" },
  intentaDeNuevo: { es: "Intenta de nuevo", en: "Please try again" },
} as const;

/** RFC del SAT: 3 letras (persona moral) o 4 (persona física), fecha AAMMDD y homoclave. */
const RFC_VALIDO = /^[A-Z&Ñ]{3,4}\d{6}[A-Z0-9]{3}$/;

export default function NegocioConfiguracionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const parametros = use(searchParams);
  // Stripe regresa aquí con ?stripe=volvio|reintentar, y el inicio del panel enlaza con ?seccion=cobros
  const regreso = regresoDeStripe(parametros.stripe);
  const { language } = useLanguage();
  const en = language === "en";
  const { showToast } = useToast();

  const [activeSection, setActiveSection] = useState<"profile" | "security" | "billing">(
    regreso || parametros.seccion === "cobros" ? "billing" : "profile",
  );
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
  }, [en, showToast]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const rfc = form.rfc.trim().toUpperCase();
    const errorDeCampos = primerError(
      errorTexto(form.businessName, { es: "El nombre legal del negocio", en: "The legal name" }, LIMITES.nombreLegal, language),
      form.phone === telefonoGuardado ? null : errorTelefono(form.phone, language),
      rfc && !RFC_VALIDO.test(rfc) ? T.rfcInvalido[language] : null,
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
          rfc: rfc || null,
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

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? T.noSeGuardoPerfil[language]);
      // En pantalla queda lo que se guardó (sin espacios y en mayúsculas)
      setForm((current) => ({ ...current, rfc }));

      showToast({
        type: "success",
        title: T.perfilActualizado[language],
        message: T.perfilActualizadoDesc[language],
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

  const branchStatusLabel = (status: string) => {
    if (status === "approved") return en ? "Approved" : "Aprobada";
    if (status === "rejected") return en ? "Rejected" : "Rechazada";
    return en ? "Pending review" : "Pendiente de aprobación";
  };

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

          <ZonaHorariaAjuste />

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

              {/* Opcional (decisión de producto): no condiciona los cobros con tarjeta, que pide Stripe en su alta */}
              <Campo etiqueta={T.rfc[language]}>
                <input
                  value={form.rfc}
                  onChange={(event) => setForm((current) => ({ ...current, rfc: event.target.value.toUpperCase() }))}
                  maxLength={13}
                  autoComplete="off"
                  aria-describedby="rfc-ayuda"
                  placeholder={T.rfcEjemplo[language]}
                  className={`${INPUT_CLASS} font-mono uppercase`}
                />
              </Campo>
              <span id="rfc-ayuda" className="-mt-2 block text-xs text-zinc-500">
                {T.rfcAyuda[language]}
              </span>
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
          {/* Decisión de producto (2026-12-01): el RFC ya no condiciona los cobros con tarjeta; lo pide Stripe en su
              alta. Esta tarjeta no aparece mientras los cobros sigan apagados. */}
          <CobrosConTarjeta regreso={regreso} />

          {/* Sin retiros a cuenta bancaria (decisión del 2026-11-25): se mostraban retiros «completados» sin transferencia
              real. Los cobros con tarjeta los deposita Stripe directo en la cuenta del salón. */}
          <div role="status" className="rounded-xl border border-zinc-200/85 bg-white p-6 text-center shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
            <p className="text-xs font-medium text-zinc-500">{T.proximamente[language]}</p>
            <p className="mt-1 text-sm text-zinc-700">{T.proximamenteDesc[language]}</p>
          </div>
        </div>
      ) : null}

      {activeSection === "security" ? <AccountSecurityPanel title={T.accesoSeguridad[language]} /> : null}
    </section>
  );
}
