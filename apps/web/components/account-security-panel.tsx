"use client";

import { useClerk } from "@clerk/nextjs";
import { useEffect, useState, type FormEvent } from "react";
import { KeyRound, ShieldAlert } from "lucide-react";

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
import { SkeletonBlock } from "@/components/ui/estado-interfaz";
import { useToast } from "@/components/toast";
import { useLanguage } from "@/lib/language-context";
import { useCerrarSesion } from "@/lib/sesion-cliente";
import { api } from "@/lib/api";

type AccountSecurity = {
  email: string;
  accountType: "cliente" | "negocio" | "admin";
  hasGoogle: boolean;
};

type SecurityApiResponse = { error?: string; message?: string };

const ACCESO = {
  es: {
    titulo: "Contraseña y métodos de acceso",
    texto: "Tu contraseña, correo principal y acceso con Google se administran desde tu perfil seguro.",
    boton: "Administrar acceso",
    confirmarTitulo: "Confirmar eliminación de cuenta",
    confirmarBoton: "Eliminar cuenta",
    cancelar: "Cancelar",
    enviando: "Enviando...",
    correoLabel: "Correo de confirmación",
    tokenLabel: "Código de 6 dígitos",
  },
  en: {
    titulo: "Password and sign-in methods",
    texto: "Your password, primary email, and Google sign-in are managed from your secure access profile.",
    boton: "Manage access",
    confirmarTitulo: "Confirm account deletion",
    confirmarBoton: "Delete account",
    cancelar: "Cancel",
    enviando: "Sending...",
    correoLabel: "Confirmation email",
    tokenLabel: "6-digit code",
  },
} as const;

/**
 * Seguridad de la cuenta. Contraseña, correo y métodos de acceso: perfil de Clerk (openUserProfile).
 * Eliminar la cuenta: correo escrito + token por correo (lo valida /api/account/security).
 */
export default function AccountSecurityPanel({ title }: { title: string }) {
  const { showToast } = useToast();
  const { t, language } = useLanguage();
  const { openUserProfile } = useClerk();
  const cerrarSesion = useCerrarSesion();
  const acceso = ACCESO[language === "en" ? "en" : "es"];
  const [security, setSecurity] = useState<AccountSecurity | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSendingDeleteToken, setIsSendingDeleteToken] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteForm, setDeleteForm] = useState({ confirmation: "", token: "" });

  useEffect(() => {
    let active = true;

    async function fetchSecurity() {
      try {
        const response = await api("/api/account/security", { cache: "no-store" });
        const payload = (await response.json()) as AccountSecurity & { error?: string };
        if (!active) return;
        if (!response.ok) {
          throw new Error(payload.error ?? t("security.cantLoad"));
        }
        setSecurity(payload);
      } catch (error) {
        if (!active) return;
        showToast({
          type: "error",
          title: t("security.loadErrorTitle"),
          message: error instanceof Error ? error.message : t("security.cantLoad"),
        });
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void fetchSecurity();
    return () => {
      active = false;
    };
  }, [showToast, t]);

  const handleDeleteSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!security) return;
    setConfirmOpen(true);
  };

  const executeDeleteAccount = async () => {
    if (!security) return;
    setIsDeleting(true);
    try {
      const response = await api("/api/account/security", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: deleteForm.confirmation, token: deleteForm.token }),
      });
      const payload = (await response.json()) as SecurityApiResponse;
      if (!response.ok) {
        throw new Error(payload.error ?? t("security.cantLoad"));
      }
      showToast({ type: "success", title: t("security.deleteSuccessTitle"), message: t("security.deleteSuccessMsg") });
      await cerrarSesion("/");
    } catch (error) {
      showToast({
        type: "error",
        title: t("security.deleteErrorTitle"),
        message: error instanceof Error ? error.message : t("security.cantLoad"),
      });
      setIsDeleting(false);
    }
  };

  const handleRequestDeleteToken = async () => {
    if (!security) return;
    if (deleteForm.confirmation.trim().toLowerCase() !== security.email.toLowerCase()) {
      showToast({ type: "error", title: t("security.confirmEmail"), message: t("security.confirmEmailText") });
      return;
    }
    setIsSendingDeleteToken(true);
    try {
      const response = await api("/api/account/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: deleteForm.confirmation }),
      });
      const payload = (await response.json()) as SecurityApiResponse;
      if (!response.ok) {
        throw new Error(payload.error ?? t("security.sendTokenError"));
      }
      showToast({ type: "success", title: t("security.tokenSentTitle"), message: payload.message ?? t("security.tokenSentMsg") });
    } catch (error) {
      showToast({
        type: "error",
        title: t("security.tokenErrorTitle"),
        message: error instanceof Error ? error.message : t("security.cantLoad"),
      });
    } finally {
      setIsSendingDeleteToken(false);
    }
  };

  return (
    <article className="rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
      <p className="text-xs font-medium text-zinc-500">{t("settings.security")}</p>
      <h2 className="mt-1 text-xl font-medium tracking-[-0.015em] text-zinc-900">{title}</h2>

      {isLoading ? (
        <div className="mt-5 space-y-3">
          <SkeletonBlock className="h-16 w-full" />
          <SkeletonBlock className="h-24 w-full" />
        </div>
      ) : null}

      {security ? (
        <div className="mt-5 space-y-5">
          <dl className="grid gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-zinc-500">{t("security.email")}</dt>
              <dd className="mt-1 font-medium text-zinc-900">{security.email}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-zinc-500">{t("security.accessMethod")}</dt>
              <dd className="mt-1 font-medium text-zinc-900">
                {security.hasGoogle ? t("security.accessGoogle") : t("security.accessPassword")}
              </dd>
            </div>
          </dl>

          <div className="rounded-xl border border-zinc-200/80 bg-white p-4">
            <div className="flex items-start gap-3">
              <KeyRound className="mt-0.5 size-4 shrink-0 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-zinc-900">{acceso.titulo}</p>
                <p className="mt-1 text-xs leading-5 text-zinc-500">{acceso.texto}</p>
                <button
                  type="button"
                  onClick={() => openUserProfile()}
                  className="mt-3 inline-flex h-9 items-center justify-center rounded-lg bg-zinc-900 px-4 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800 active:scale-[0.98]"
                >
                  {acceso.boton}
                </button>
              </div>
            </div>
          </div>

          <form className="space-y-4 rounded-xl border border-red-200/90 bg-red-50/40 p-4" onSubmit={handleDeleteSubmit}>
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-red-700" strokeWidth={1.5} aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-red-900">{t("security.dangerZone")}</p>
                <p className="mt-1 text-xs leading-5 text-red-800">{t("security.dangerText")}</p>
              </div>
            </div>

            <Campo etiqueta={acceso.correoLabel}>
              <input
                value={deleteForm.confirmation}
                onChange={(event) => setDeleteForm((current) => ({ ...current, confirmation: event.target.value }))}
                placeholder={security.email}
                className="h-10 w-full rounded-lg border border-red-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-red-600 focus:ring-2 focus:ring-red-500/15"
              />
            </Campo>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleRequestDeleteToken}
                disabled={isSendingDeleteToken}
                className="inline-flex h-9 items-center justify-center rounded-lg border border-red-200 bg-white px-3.5 text-xs font-medium text-red-800 transition-colors duration-150 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSendingDeleteToken ? acceso.enviando : t("security.sendDeleteToken")}
              </button>
              <p className="text-xs text-red-800">{t("security.deleteTokenHint")}</p>
            </div>

            <Campo etiqueta={acceso.tokenLabel}>
              <input
                value={deleteForm.token}
                onChange={(event) => setDeleteForm((current) => ({ ...current, token: event.target.value }))}
                inputMode="numeric"
                maxLength={6}
                placeholder={t("security.deleteTokenPlaceholder")}
                className="h-10 w-full rounded-lg border border-red-200 bg-white px-3 font-mono text-sm tracking-widest text-zinc-900 placeholder:font-sans placeholder:tracking-normal placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-red-600 focus:ring-2 focus:ring-red-500/15"
              />
            </Campo>

            <button
              type="submit"
              disabled={isDeleting}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-red-700 px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-red-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isDeleting ? t("security.deleting") : t("security.deleteForever")}
            </button>
          </form>

          <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{acceso.confirmarTitulo}</AlertDialogTitle>
                <AlertDialogDescription>{t("security.deleteConfirm")}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{acceso.cancelar}</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-red-700 text-white hover:bg-red-800"
                  onClick={() => void executeDeleteAccount()}
                >
                  {acceso.confirmarBoton}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      ) : null}
    </article>
  );
}
