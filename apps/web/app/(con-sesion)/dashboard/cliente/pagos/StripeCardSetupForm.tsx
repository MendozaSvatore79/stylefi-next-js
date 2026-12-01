"use client";

import { useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import { CardElement, Elements, useElements, useStripe } from "@stripe/react-stripe-js";

import { api } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";

/** Llave pública de Stripe desde entorno; sin valor devuelve null para degradar sin llamar a loadStripe. */
export function llavePublicaDeStripe(valor: string | undefined): string | null {
  const llave = valor?.trim();
  return llave ? llave : null;
}

const LLAVE_PUBLICA = llavePublicaDeStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY);
const stripePromise = LLAVE_PUBLICA ? loadStripe(LLAVE_PUBLICA) : null;

const TEXTOS = {
  es: {
    stripeNoListo: "Stripe aún no está listo. Inténtalo de nuevo.",
    errorInicializar: "No se pudo inicializar el formulario de tarjeta.",
    errorSetup: "No se pudo iniciar la configuración segura de tarjeta.",
    errorGuardar: "Error al guardar la tarjeta.",
    errorCuenta: "No se pudo guardar la tarjeta en tu cuenta.",
    titularLabel: "Titular de la tarjeta (opcional)",
    titularPlaceholder: "Nombre como aparece en la tarjeta",
    tarjetaLabel: "Datos de la tarjeta",
    predeterminado: "Usar como método predeterminado",
    guardando: "Guardando...",
    guardar: "Guardar tarjeta",
    sinLlave: "Agregar tarjeta no está disponible por ahora. Puedes usar tu saldo o pagar en efectivo en el salón.",
  },
  en: {
    stripeNoListo: "Stripe is not ready yet. Please try again.",
    errorInicializar: "Could not initialize the card form.",
    errorSetup: "Could not start secure card setup.",
    errorGuardar: "Could not save the card.",
    errorCuenta: "Could not save the card to your account.",
    titularLabel: "Cardholder name (optional)",
    titularPlaceholder: "Name on card",
    tarjetaLabel: "Card details",
    predeterminado: "Set as default payment method",
    guardando: "Saving...",
    guardar: "Save card",
    sinLlave: "Adding a card is unavailable right now. You can use your balance or pay in cash at the salon.",
  },
} as const;

function CardSetupForm({ onSuccess }: { onSuccess?: () => void | Promise<void> }) {
  const stripe = useStripe();
  const elements = useElements();
  const { language } = useLanguage();
  const copy = TEXTOS[language];

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [holderName, setHolderName] = useState("");
  const [isDefault, setIsDefault] = useState(true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (!stripe || !elements) {
      setError(copy.stripeNoListo);
      setLoading(false);
      return;
    }

    const cardElement = elements.getElement(CardElement);
    if (!cardElement) {
      setError(copy.errorInicializar);
      setLoading(false);
      return;
    }

    try {
      const res = await api("/api/client/payment-methods/setup-intent", { method: "POST" });
      const setupPayload = (await res.json()) as { clientSecret?: string; error?: string };

      if (!res.ok || !setupPayload.clientSecret) {
        setError(setupPayload.error ?? copy.errorSetup);
        setLoading(false);
        return;
      }

      const result = await stripe.confirmCardSetup(setupPayload.clientSecret, {
        payment_method: {
          card: cardElement,
          billing_details: {
            name: holderName.trim() || undefined,
          },
        },
      });

      if (result.error || !result.setupIntent?.payment_method) {
        setError(result.error?.message || copy.errorGuardar);
        setLoading(false);
        return;
      }

      const saveRes = await api("/api/client/payment-methods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentMethodId: result.setupIntent.payment_method,
          isDefault,
        }),
      });

      const savePayload = (await saveRes.json()) as { error?: string };

      if (!saveRes.ok) {
        setError(savePayload.error ?? copy.errorCuenta);
        setLoading(false);
        return;
      }

      setHolderName("");
      setIsDefault(true);
      setLoading(false);
      if (onSuccess) {
        await onSuccess();
      }
    } catch {
      setError(copy.errorCuenta);
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-zinc-600">{copy.titularLabel}</span>
        <input
          value={holderName}
          onChange={(event) => setHolderName(event.target.value)}
          placeholder={copy.titularPlaceholder}
          className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10"
        />
      </label>

      <div>
        <span className="mb-1.5 block text-xs font-medium text-zinc-600">{copy.tarjetaLabel}</span>
        <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2.5">
          <CardElement
            options={{
              hidePostalCode: true,
              style: {
                base: {
                  fontSize: "14px",
                  color: "#18181b",
                  "::placeholder": { color: "#a1a1aa" },
                },
              },
            }}
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-zinc-700">
        <input
          type="checkbox"
          checked={isDefault}
          onChange={(event) => setIsDefault(event.target.checked)}
          className="size-4 rounded border-zinc-300 accent-zinc-900"
        />
        <span>{copy.predeterminado}</span>
      </label>

      {error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={!stripe || loading}
        className="inline-flex h-10 items-center justify-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? copy.guardando : copy.guardar}
      </button>
    </form>
  );
}

export default function StripeCardSetupForm(props: { onSuccess?: () => void | Promise<void> }) {
  const { language } = useLanguage();
  if (!stripePromise) {
    // Sin llave pública: el resto de la página (monedero, otros métodos) sigue funcionando
    return (
      <p role="status" className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-sm text-amber-900">
        {TEXTOS[language].sinLlave}
      </p>
    );
  }
  return (
    <Elements stripe={stripePromise}>
      <CardSetupForm {...props} />
    </Elements>
  );
}
