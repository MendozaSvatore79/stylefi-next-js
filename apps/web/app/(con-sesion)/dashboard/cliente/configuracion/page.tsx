"use client";

import { useState } from "react";
import { Clock, Globe, Settings2, ShieldCheck } from "lucide-react";

import AccountSecurityPanel from "@/components/account-security-panel";
import { PageHeader } from "@/components/ui/estado-interfaz";
import { useLanguage } from "@/lib/language-context";

const TEXTOS = {
  es: {
    seccion: "Preferencias",
    generalDesc: "Selecciona el idioma de la interfaz y consulta la zona horaria de referencia.",
    zonaNota: "Todas las citas y disponibilidad se coordinan con la hora del centro de México.",
  },
  en: {
    seccion: "Preferences",
    generalDesc: "Choose your interface language and review the reference timezone.",
    zonaNota: "All appointments and availability are coordinated in central Mexico time.",
  },
} as const;

export default function ClienteConfiguracionPage() {
  const { language, setLanguage, t } = useLanguage();
  const copy = TEXTOS[language];
  const [activeSection, setActiveSection] = useState<"general" | "security">("general");

  const sections = [
    { id: "general" as const, label: t("settings.general"), icon: Settings2, description: t("settings.general.desc") },
    { id: "security" as const, label: t("settings.security"), icon: ShieldCheck, description: t("settings.security.desc") },
  ];

  return (
    <section className="space-y-6">
      <PageHeader meta={copy.seccion} title={t("settings.title")} description={t("settings.description")} />

      <div className="inline-flex rounded-lg bg-zinc-100 p-1">
        {sections.map((section) => {
          const SectionIcon = section.icon;
          const active = activeSection === section.id;
          return (
            <button
              key={section.id}
              type="button"
              onClick={() => setActiveSection(section.id)}
              className={`inline-flex h-9 items-center gap-2 rounded-md px-3.5 text-sm font-medium transition-colors duration-150 ${
                active ? "bg-white text-zinc-900 shadow-[0_1px_2px_rgba(24,24,27,0.06)]" : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              <SectionIcon className="size-4 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
              <span>{section.label}</span>
            </button>
          );
        })}
      </div>

      {activeSection === "general" ? (
        <article className="rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <h3 className="text-lg font-medium text-zinc-900">{t("settings.general")}</h3>
          <p className="mt-1 text-sm text-zinc-500">{copy.generalDesc}</p>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4">
              <label htmlFor="ajustes-idioma" className="flex items-center gap-2 text-xs font-medium text-zinc-600">
                <Globe className="size-3.5 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
                {t("general.language")}
              </label>
              <select
                id="ajustes-idioma"
                value={language}
                onChange={(e) => setLanguage(e.target.value as "es" | "en")}
                className="mt-2 h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none transition-colors duration-150 focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10"
              >
                <option value="es">{t("general.language.es")}</option>
                <option value="en">{t("general.language.en")}</option>
              </select>
            </div>

            <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4">
              <p className="flex items-center gap-2 text-xs font-medium text-zinc-600">
                <Clock className="size-3.5 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
                {t("general.timezone")}
              </p>
              <p className="mt-2.5 font-mono text-sm font-medium text-zinc-900">{t("general.timezone.mx")}</p>
              <p className="mt-1 text-xs leading-5 text-zinc-500">{copy.zonaNota}</p>
            </div>
          </div>
        </article>
      ) : (
        <AccountSecurityPanel title={t("security.title")} />
      )}
    </section>
  );
}
