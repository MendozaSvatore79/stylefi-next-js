"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Check, CreditCard, Info, Trash2, Wallet as WalletIcon } from "lucide-react";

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
import { EmptyState, PageHeader, SkeletonBlock } from "@/components/ui/estado-interfaz";
import { useToast } from "@/components/toast";
import { api } from "@/lib/api";
import { estadoDeMovimiento, intentoDeRecarga, type Intento } from "@/lib/intento-recarga";
import { useLanguage } from "@/lib/language-context";
import { AVISO_PAGOS, pagosEnLineaDe } from "@/lib/pagos-en-linea";
import StripeCardSetupForm from "./StripeCardSetupForm";

type PaymentMethod = {
  id: string;
  provider: "card" | "transfer" | "cash" | "wallet" | "paypal";
  card_brand: string | null;
  card_last4: string | null;
  holder_name: string | null;
  paypal_email: string | null;
  is_default: boolean;
};

type Wallet = {
  id: string;
  balance: string;
  currency: string;
};

type WalletTransaction = {
  id: string;
  transaction_type: "recharge" | "debit" | "refund";
  amount: string;
  payment_provider: string | null;
  status: "pending" | "completed" | "failed";
  notes: string | null;
  created_at: string;
  cobro_directo?: boolean;
};

const TEXTOS = {
  es: {
    titulo: "Pagos y monedero",
    subtitulo: "Administra tus tarjetas guardadas, saldo disponible e historial de movimientos.",
    pasarela: "Tarjetas con Stripe",
    vincularTitulo: "Vincular tarjeta",
    vincularDesc: "Guarda una tarjeta de crédito o débito de forma segura con Stripe para recargar tu saldo.",
    modalidadesTitulo: "Formas de pago en Stylehub",
    modalidadLineaTitulo: "Saldo de cuenta (Stripe):",
    modalidadLineaDesc:
      "Recarga tu saldo con tarjeta guardada o Stripe Checkout y paga tus citas en salones con RFC registrado.",
    modalidadEfectivoTitulo: "Efectivo en sucursal:",
    modalidadEfectivoDesc: "Liquida directamente en el establecimiento al concluir tu cita.",
    saldoEtiqueta: "Saldo disponible",
    saldoTitulo: "Monedero Stylehub",
    saldoNota: "Las recargas se acreditan en cuanto Stripe confirma el cargo.",
    montoLabel: "Monto a recargar en MXN (mín. $10)",
    montoPlaceholder: "100.00",
    tarjetaLabel: "Método de recarga",
    tarjetaNueva: "Tarjeta nueva · Abrir Stripe Checkout",
    grupoGuardadas: "Tarjetas guardadas (cobro directo)",
    avisoDirecto: "Se cobrará directamente con Stripe sin volver a capturar la tarjeta.",
    avisoCheckout: "Se abrirá Stripe Checkout para ingresar los datos de la tarjeta nueva.",
    procesando: "Procesando...",
    cobrarGuardada: "Recargar con tarjeta guardada",
    abrirCheckout: "Abrir Stripe Checkout",
    tarjetasTitulo: "Tarjetas guardadas",
    predeterminada: "Predeterminada",
    editar: "Editar",
    eliminar: "Eliminar",
    eliminando: "Eliminando...",
    sinTitular: "Tarjeta vinculada con Stripe",
    titularLabel: "Titular de la tarjeta",
    marcarPredeterminada: "Usar como predeterminada",
    guardar: "Guardar",
    guardando: "Guardando...",
    cancelar: "Cancelar",
    sinTarjetas: "No tienes tarjetas guardadas",
    sinTarjetasDesc: "Vincula una tarjeta o utiliza Stripe Checkout al realizar una recarga.",
    movimientosTitulo: "Movimientos del monedero",
    limpiarRecargas: "Limpiar recargas",
    limpiando: "Limpiando...",
    sinMovimientos: "Sin movimientos registrados todavía.",
    proveedor: "Proveedor",
    sinProveedor: "Sin proveedor",
    estado: "Estado",
    sinNotas: "Sin notas",
    confirmarLimpiarTitulo: "Limpiar historial de recargas",
    confirmarLimpiarDesc: "Se eliminarán los registros de recarga del historial. Tu saldo disponible no cambia.",
    errorCarga: "No se pudieron cargar los métodos de pago.",
    errorConfirmar: "No se pudo confirmar la recarga.",
    recargaYaConfirmada: "La recarga ya estaba acreditada en tu monedero.",
    recargaAcreditada: "Tu recarga fue confirmada y acreditada a tu monedero.",
    recargaEnProceso: "Recarga en proceso",
    recargaCompletada: "Recarga completada",
    recargaAgregada: (monto: string) => `Se agregaron $${monto} MXN a tu monedero.`,
    stripeDeshabilitado: "Recarga en línea no disponible: Stripe no está configurado en el servidor.",
    metodoActualizado: "Tarjeta actualizada",
    metodoActualizadoDesc: "Los cambios se guardaron correctamente.",
    errorEditar: "No se pudo actualizar la tarjeta.",
    metodoEliminado: "Tarjeta eliminada",
    metodoEliminadoDesc: "La tarjeta se eliminó de tu cuenta.",
    errorEliminar: "No se pudo eliminar la tarjeta.",
    registrosLimpiados: "Historial limpiado",
    registrosEliminados: (n: number) => `Se eliminaron ${n} registros de recarga.`,
    errorLimpiar: "No se pudieron limpiar los registros.",
    tipoMovimiento: { recharge: "Recarga", debit: "Cargo", refund: "Reembolso" },
  },
  en: {
    titulo: "Payments and wallet",
    subtitulo: "Manage saved cards, available balance, and wallet transactions.",
    pasarela: "Stripe cards",
    vincularTitulo: "Link a card",
    vincularDesc: "Save a credit or debit card securely with Stripe to top up your wallet balance.",
    modalidadesTitulo: "Payment options in Stylehub",
    modalidadLineaTitulo: "Wallet balance (Stripe):",
    modalidadLineaDesc:
      "Top up with a saved card or Stripe Checkout to pay online at salons with a verified tax ID (RFC).",
    modalidadEfectivoTitulo: "Cash at the salon:",
    modalidadEfectivoDesc: "Pay directly in cash at the establishment when your appointment finishes.",
    saldoEtiqueta: "Available balance",
    saldoTitulo: "Stylehub wallet",
    saldoNota: "Top-ups are credited as soon as Stripe confirms payment.",
    montoLabel: "Amount to top up in MXN (min. $10)",
    montoPlaceholder: "100.00",
    tarjetaLabel: "Top-up method",
    tarjetaNueva: "New card · Open Stripe Checkout",
    grupoGuardadas: "Saved cards (direct charge)",
    avisoDirecto: "Charged directly through Stripe without re-entering card details.",
    avisoCheckout: "Stripe Checkout will open to enter a new card.",
    procesando: "Processing...",
    cobrarGuardada: "Charge saved card",
    abrirCheckout: "Open Stripe Checkout",
    tarjetasTitulo: "Saved cards",
    predeterminada: "Default",
    editar: "Edit",
    eliminar: "Delete",
    eliminando: "Deleting...",
    sinTitular: "Card linked with Stripe",
    titularLabel: "Cardholder name",
    marcarPredeterminada: "Set as default card",
    guardar: "Save",
    guardando: "Saving...",
    cancelar: "Cancel",
    sinTarjetas: "No saved cards yet",
    sinTarjetasDesc: "Link a card or use Stripe Checkout when topping up your balance.",
    movimientosTitulo: "Wallet activity",
    limpiarRecargas: "Clear top-ups",
    limpiando: "Clearing...",
    sinMovimientos: "No wallet transactions yet.",
    proveedor: "Provider",
    sinProveedor: "Unspecified",
    estado: "Status",
    sinNotas: "No notes",
    confirmarLimpiarTitulo: "Clear top-up history",
    confirmarLimpiarDesc: "This removes recharge records from your history without changing your available balance.",
    errorCarga: "Could not load payment methods.",
    errorConfirmar: "Could not confirm top-up.",
    recargaYaConfirmada: "This top-up was already credited to your wallet.",
    recargaAcreditada: "Your top-up was confirmed and credited to your wallet.",
    recargaEnProceso: "Top-up processing",
    recargaCompletada: "Top-up completed",
    recargaAgregada: (monto: string) => `Added $${monto} MXN to your wallet.`,
    stripeDeshabilitado: "Online top-ups unavailable: Stripe is not configured on the server.",
    metodoActualizado: "Card updated",
    metodoActualizadoDesc: "Changes were saved.",
    errorEditar: "Could not update card.",
    metodoEliminado: "Card removed",
    metodoEliminadoDesc: "The card was removed from your account.",
    errorEliminar: "Could not remove card.",
    registrosLimpiados: "History cleared",
    registrosEliminados: (n: number) => `Removed ${n} recharge records.`,
    errorLimpiar: "Could not clear recharge records.",
    tipoMovimiento: { recharge: "Top-up", debit: "Charge", refund: "Refund" },
  },
} as const;

export default function ClientePagosPage() {
  const { showToast } = useToast();
  const { t, language } = useLanguage();
  const copy = TEXTOS[language];

  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  // null mientras carga: no se ofrece recargar ni guardar tarjetas hasta saberlo
  const [pagosEnLinea, setPagosEnLinea] = useState<boolean | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRecharging, setIsRecharging] = useState(false);
  const [isSavingMethod, setIsSavingMethod] = useState(false);
  const [deletingMethodId, setDeletingMethodId] = useState<string | null>(null);
  const [editingMethodId, setEditingMethodId] = useState<string | null>(null);
  const [editHolderName, setEditHolderName] = useState("");
  const [editIsDefault, setEditIsDefault] = useState(false);
  const [isClearingRecharges, setIsClearingRecharges] = useState(false);
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [confirmedSessionId, setConfirmedSessionId] = useState<string | null>(null);
  const confirmandoSesionRef = useRef<string | null>(null);
  const [recharge, setRecharge] = useState({ amount: "", paymentMethodId: "" });
  const intentoRef = useRef<Intento | null>(null);

  const loadMethods = useCallback(async () => {
    try {
      const response = await api("/api/client/payment-methods", { cache: "no-store" });
      const payload = (await response.json()) as {
        methods?: PaymentMethod[];
        wallet?: Wallet;
        transactions?: WalletTransaction[];
        pagosEnLinea?: boolean;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error ?? "No se pudieron cargar los métodos de pago.");
      }

      const cardMethods = (payload.methods ?? []).filter((m) => m.provider === "card");
      setMethods(cardMethods);
      setWallet(payload.wallet ?? null);
      const enLinea = pagosEnLineaDe(payload);
      setPagosEnLinea(enLinea);
      setTransactions(payload.transactions ?? []);
    } catch (error) {
      showToast({
        type: "error",
        title: "No se pudieron cargar los métodos de pago.",
        message: error instanceof Error ? error.message : "Intenta de nuevo.",
      });
      setMethods([]);
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void Promise.resolve().then(() => loadMethods());
  }, [loadMethods]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rechargeStatus = params.get("recharge");
    const sessionId = params.get("session_id");

    if (rechargeStatus !== "success" || !sessionId || confirmedSessionId === sessionId) return;
    if (confirmandoSesionRef.current === sessionId) {
      return;
    }
    confirmandoSesionRef.current = sessionId;

    const confirmRecharge = async () => {
      try {
        const response = await api("/api/client/wallet/recharge/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });

        const payload = (await response.json()) as { error?: string; alreadyCompleted?: boolean };
        if (!response.ok) throw new Error(payload.error ?? "No se pudo confirmar la recarga.");

        setConfirmedSessionId(sessionId);
        await loadMethods();

        showToast({
          type: "success",
          title: t("payments.successRecharge"),
          message: payload.alreadyCompleted
            ? t("payments.rechargeAlreadyCredited")
            : t("payments.rechargeCredited"),
        });

        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("recharge");
        cleanUrl.searchParams.delete("session_id");
        window.history.replaceState({}, "", cleanUrl.toString());
      } catch (error) {
        showToast({
          type: "error",
          title: t("payments.errorRecharge"),
          message: error instanceof Error ? error.message : t("payments.errorRecharge.desc"),
        });
      }
    };

    void confirmRecharge();
  }, [confirmedSessionId, loadMethods, showToast, t]);

  const handleRecharge = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsRecharging(true);

    try {
      const amount = Number(recharge.amount);
      const intento = intentoDeRecarga(intentoRef.current, amount, recharge.paymentMethodId);
      intentoRef.current = intento;
      const response = await api("/api/client/wallet/recharge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          paymentMethodId: recharge.paymentMethodId || undefined,
          requestId: intento.id,
        }),
      });

      const payload = (await response.json()) as {
        error?: string;
        message?: string;
        checkoutUrl?: string;
        mode?: "mock" | "stripe-direct" | "stripe" | "stripe-processing";
      };

      if (!response.ok) {
        if (response.status === 409) intentoRef.current = null;
        throw new Error(payload.error ?? t("payments.errorRecharge"));
      }
      intentoRef.current = null;

      if (payload.mode === "stripe-processing") {
        showToast({ type: "info", title: copy.recargaEnProceso, message: payload.message ?? "" });
        setRecharge({ amount: "", paymentMethodId: "" });
        await loadMethods();
        return;
      }

      if (payload.mode === "stripe-direct" || payload.mode === "mock") {
        showToast({
          type: "success",
          title: copy.recargaCompletada,
          message: copy.recargaAgregada(amount.toFixed(2)),
        });
        setRecharge({ amount: "", paymentMethodId: "" });
        await loadMethods();
        return;
      }

      if (payload.checkoutUrl) {
        window.location.href = payload.checkoutUrl;
        return;
      }

      throw new Error(t("payments.errorRecharge"));
    } catch (error) {
      const message = error instanceof Error ? error.message : t("payments.errorLoadRetry");
      showToast({
        type: "error",
        title: t("payments.errorRecharge"),
        message:
          message.includes("STRIPE_SECRET_KEY") || message.includes("Stripe no configurados")
            ? copy.stripeDeshabilitado
            : message,
      });
    } finally {
      setIsRecharging(false);
    }
  };

  const startEditMethod = (method: PaymentMethod) => {
    setEditingMethodId(method.id);
    setEditHolderName(method.holder_name || "");
    setEditIsDefault(method.is_default);
  };

  const cancelEditMethod = () => {
    setEditingMethodId(null);
    setEditHolderName("");
    setEditIsDefault(false);
  };

  const saveEditMethod = async (methodId: string) => {
    setIsSavingMethod(true);
    try {
      const response = await api("/api/client/payment-methods", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ methodId, holderName: editHolderName, isDefault: editIsDefault }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? copy.errorEditar);

      showToast({ type: "success", title: copy.metodoActualizado, message: copy.metodoActualizadoDesc });
      cancelEditMethod();
      await loadMethods();
    } catch (error) {
      showToast({
        type: "error",
        title: copy.errorEditar,
        message: error instanceof Error ? error.message : t("payments.errorLoadRetry"),
      });
    } finally {
      setIsSavingMethod(false);
    }
  };

  const deleteMethod = async (methodId: string) => {
    setDeletingMethodId(methodId);
    try {
      const response = await api("/api/client/payment-methods", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ methodId }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? copy.errorEliminar);

      showToast({ type: "success", title: copy.metodoEliminado, message: copy.metodoEliminadoDesc });
      if (editingMethodId === methodId) cancelEditMethod();
      await loadMethods();
    } catch (error) {
      showToast({
        type: "error",
        title: copy.errorEliminar,
        message: error instanceof Error ? error.message : t("payments.errorLoadRetry"),
      });
    } finally {
      setDeletingMethodId(null);
    }
  };

  const executeClearRechargeRecords = async () => {
    setIsClearingRecharges(true);
    try {
      const response = await api("/api/client/wallet/recharges", { method: "DELETE" });
      const payload = (await response.json()) as { error?: string; deletedCount?: number };
      if (!response.ok) throw new Error(payload.error ?? copy.errorLimpiar);

      showToast({
        type: "success",
        title: copy.registrosLimpiados,
        message: copy.registrosEliminados(payload.deletedCount ?? 0),
      });
      await loadMethods();
    } catch (error) {
      showToast({
        type: "error",
        title: copy.errorLimpiar,
        message: error instanceof Error ? error.message : t("payments.errorLoadRetry"),
      });
    } finally {
      setIsClearingRecharges(false);
    }
  };

  const savedCards = methods.filter((m) => m.provider === "card");
  const selectedSavedCard = savedCards.find((m) => m.id === recharge.paymentMethodId);

  return (
    <section className="space-y-6">
      <PageHeader title={copy.titulo} description={copy.subtitulo} />

      <div className="grid gap-6 xl:grid-cols-[1.05fr_1fr]">
        {/* Columna izquierda: Vincular tarjeta (solo si pagosEnLinea está activo) + reglas de pago */}
        <div className="space-y-6">
          <article className="rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
            <p className="text-xs font-medium text-zinc-500">{copy.pasarela}</p>
            <h3 className="mt-1 text-lg font-medium text-zinc-900">{copy.vincularTitulo}</h3>
            <p className="mt-1 text-sm text-zinc-500">{copy.vincularDesc}</p>

            <div className="mt-5">
              {isLoading || pagosEnLinea === null ? (
                <div className="space-y-3">
                  <SkeletonBlock className="h-10 w-full" />
                  <SkeletonBlock className="h-10 w-full" />
                  <SkeletonBlock className="h-10 w-36" />
                </div>
              ) : pagosEnLinea === false ? (
                <div role="status" className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
                  <Info className="mt-0.5 size-4 shrink-0 text-amber-700" strokeWidth={1.5} aria-hidden="true" />
                  <span>{language === "en" ? AVISO_PAGOS.en : AVISO_PAGOS.es}</span>
                </div>
              ) : (
                <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-4">
                  <p className="text-sm font-medium text-zinc-900">{t("payments.secureCardTitle")}</p>
                  <p className="mt-0.5 mb-4 text-xs text-zinc-500">{t("payments.secureCardDesc")}</p>
                  <StripeCardSetupForm
                    onSuccess={async () => {
                      showToast({
                        type: "success",
                        title: t("payments.cardSaved"),
                        message: t("payments.cardSavedDesc"),
                      });
                      await loadMethods();
                    }}
                  />
                </div>
              )}
            </div>

            <div className="mt-5 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4 text-xs leading-5 text-zinc-600">
              <p className="font-medium text-zinc-900">{copy.modalidadesTitulo}</p>
              <ul className="mt-2 space-y-1.5">
                <li>
                  <strong className="font-medium text-zinc-800">{copy.modalidadLineaTitulo}</strong>{" "}
                  {copy.modalidadLineaDesc}
                </li>
                <li>
                  <strong className="font-medium text-zinc-800">{copy.modalidadEfectivoTitulo}</strong>{" "}
                  {copy.modalidadEfectivoDesc}
                </li>
              </ul>
            </div>
          </article>

          {/* Tarjetas guardadas */}
          {pagosEnLinea ? (
            <article className="rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-medium text-zinc-900">{copy.tarjetasTitulo}</h3>
                <span className="font-mono text-xs text-zinc-500 tabular-nums">{savedCards.length}</span>
              </div>

              <div className="mt-4 space-y-3">
                {savedCards.map((method) => (
                  <div key={method.id} className="rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <CreditCard className="size-4 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
                        <p className="font-mono text-sm font-medium text-zinc-900 tabular-nums">
                          {(method.card_brand || "CARD").toUpperCase()} •••• {method.card_last4 || "0000"}
                        </p>
                        {method.is_default ? (
                          <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                            {copy.predeterminada}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEditMethod(method)}
                          className="h-8 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50"
                        >
                          {copy.editar}
                        </button>
                        <button
                          type="button"
                          disabled={deletingMethodId === method.id}
                          onClick={() => void deleteMethod(method.id)}
                          className="h-8 rounded-md border border-red-200 bg-white px-2.5 text-xs font-medium text-red-700 transition-colors duration-150 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {deletingMethodId === method.id ? copy.eliminando : copy.eliminar}
                        </button>
                      </div>
                    </div>

                    <p className="mt-1.5 text-xs text-zinc-500">{method.holder_name || copy.sinTitular}</p>

                    {editingMethodId === method.id ? (
                      <div className="mt-3 space-y-3 rounded-lg border border-zinc-200 bg-white p-3.5">
                        <Campo etiqueta={copy.titularLabel}>
                          <input
                            value={editHolderName}
                            onChange={(event) => setEditHolderName(event.target.value)}
                            placeholder={copy.titularLabel}
                            className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-zinc-900"
                          />
                        </Campo>
                        <label className="flex items-center gap-2 text-xs text-zinc-700">
                          <input
                            type="checkbox"
                            checked={editIsDefault}
                            onChange={(event) => setEditIsDefault(event.target.checked)}
                            className="size-4 rounded border-zinc-300 accent-zinc-900"
                          />
                          {copy.marcarPredeterminada}
                        </label>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isSavingMethod}
                            onClick={() => void saveEditMethod(method.id)}
                            className="h-8 rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800 disabled:opacity-50"
                          >
                            {isSavingMethod ? copy.guardando : copy.guardar}
                          </button>
                          <button
                            type="button"
                            onClick={cancelEditMethod}
                            className="h-8 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50"
                          >
                            {copy.cancelar}
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ))}

                {savedCards.length === 0 ? (
                  <EmptyState icon={CreditCard} title={copy.sinTarjetas} description={copy.sinTarjetasDesc} />
                ) : null}
              </div>
            </article>
          ) : null}
        </div>

        {/* Columna derecha: Momento visual del Monedero + Recarga + Movimientos */}
        <div className="space-y-6">
          <article className="rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
            {/* Tarjeta material sobria del monedero (momento visual Unslop) */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5 text-white">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">{copy.saldoEtiqueta}</span>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[11px] text-zinc-300">
                  <WalletIcon className="size-3 text-amber-400" strokeWidth={1.5} aria-hidden="true" />
                  {wallet?.currency ?? "MXN"}
                </span>
              </div>

              {isLoading ? (
                <div className="mt-4 h-9 w-36 rounded-md bg-zinc-800" />
              ) : (
                <p className="mt-3 font-mono text-3xl font-medium tracking-[-0.02em] text-white tabular-nums">
                  ${Number(wallet?.balance ?? 0).toFixed(2)}
                </p>
              )}

              <p className="mt-3 text-xs text-zinc-400">{copy.saldoNota}</p>
            </div>

            <div className="mt-5">
              {pagosEnLinea === false ? (
                <div role="status" className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
                  {language === "en" ? AVISO_PAGOS.en : AVISO_PAGOS.es}
                </div>
              ) : null}

              {pagosEnLinea ? (
                <form className="space-y-4 rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-4" onSubmit={handleRecharge}>
                  <Campo etiqueta={copy.montoLabel}>
                    <input
                      type="number"
                      min={10}
                      max={10000}
                      step="0.01"
                      value={recharge.amount}
                      onChange={(event) => setRecharge((current) => ({ ...current, amount: event.target.value }))}
                      placeholder={copy.montoPlaceholder}
                      className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 tabular-nums"
                    />
                  </Campo>

                  <Campo etiqueta={copy.tarjetaLabel}>
                    <select
                      value={recharge.paymentMethodId}
                      onChange={(event) => setRecharge((current) => ({ ...current, paymentMethodId: event.target.value }))}
                      className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10"
                    >
                      <option value="">{copy.tarjetaNueva}</option>
                      {savedCards.length > 0 ? (
                        <optgroup label={copy.grupoGuardadas}>
                          {savedCards.map((method) => (
                            <option key={method.id} value={method.id}>
                              {`${(method.card_brand || "Tarjeta").toUpperCase()} •••• ${method.card_last4 || "0000"}`}
                            </option>
                          ))}
                        </optgroup>
                      ) : null}
                    </select>
                  </Campo>

                  {selectedSavedCard ? (
                    <p className="flex items-start gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-emerald-700" strokeWidth={1.5} aria-hidden="true" />
                      <span>{copy.avisoDirecto}</span>
                    </p>
                  ) : (
                    <p className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-600">
                      {copy.avisoCheckout}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isRecharging}
                    className="inline-flex h-10 items-center justify-center rounded-lg bg-[#b45309] px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#92400e] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isRecharging
                      ? copy.procesando
                      : selectedSavedCard
                        ? copy.cobrarGuardada
                        : copy.abrirCheckout}
                  </button>
                </form>
              ) : null}
            </div>
          </article>

          {/* Movimientos */}
          <article className="rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-medium text-zinc-900">{copy.movimientosTitulo}</h3>
              {transactions.some((tx) => tx.transaction_type === "recharge") ? (
                <button
                  type="button"
                  onClick={() => setClearDialogOpen(true)}
                  disabled={isClearingRecharges}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                  {isClearingRecharges ? copy.limpiando : copy.limpiarRecargas}
                </button>
              ) : null}
            </div>

            <div className="mt-4">
              {isLoading ? (
                <div className="space-y-2">
                  <SkeletonBlock className="h-14 w-full" />
                  <SkeletonBlock className="h-14 w-full" />
                </div>
              ) : transactions.length === 0 ? (
                <p className="text-sm text-zinc-500">{copy.sinMovimientos}</p>
              ) : (
                <div className="divide-y divide-zinc-200/75 rounded-xl border border-zinc-200/80">
                  {transactions.map((transaction) => (
                    <div key={transaction.id} className="px-4 py-3 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium text-zinc-900">
                          {copy.tipoMovimiento[transaction.transaction_type]}
                        </p>
                        <p className="font-mono font-medium text-zinc-900 tabular-nums">
                          ${Number(transaction.amount).toFixed(2)}
                        </p>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {copy.proveedor}: {transaction.payment_provider || copy.sinProveedor} · {copy.estado}:{" "}
                        {estadoDeMovimiento(transaction, language)}
                      </p>
                      {transaction.notes ? <p className="mt-0.5 text-xs text-zinc-500">{transaction.notes}</p> : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </article>
        </div>
      </div>

      <AlertDialog open={clearDialogOpen} onOpenChange={setClearDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{copy.confirmarLimpiarTitulo}</AlertDialogTitle>
            <AlertDialogDescription>{copy.confirmarLimpiarDesc}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{copy.cancelar}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-700 text-white hover:bg-red-800"
              onClick={() => void executeClearRechargeRecords()}
            >
              {copy.limpiarRecargas}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
