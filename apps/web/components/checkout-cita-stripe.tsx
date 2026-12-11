"use client";

import { type FormEvent, useEffect, useState } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";

import {
  crearPagoCitaStripe,
  formatearMxnCentavos,
  type PayBookingResponse,
} from "@/lib/stripe-connect";

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";
const stripePromise = publishableKey ? loadStripe(publishableKey) : null;

interface CheckoutCitaStripeProps {
  bookingId: string;
  customerEmail?: string;
  returnUrl: string;
  onSuccess?: (paymentIntentId: string) => void;
}

function FormularioPagoCita({
  payment,
  returnUrl,
  onSuccess,
}: {
  payment: PayBookingResponse;
  returnUrl: string;
  onSuccess?: (paymentIntentId: string) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!stripe || !elements) return;

    setSubmitting(true);
    setErrorMessage(null);

    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: returnUrl },
      redirect: "if_required",
    });

    if (error) {
      setErrorMessage(error.message ?? "No se pudo completar el pago.");
      setSubmitting(false);
      return;
    }

    if (paymentIntent?.id) {
      onSuccess?.(paymentIntent.id);
    }
    setSubmitting(false);
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-4 rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]"
    >
      <div className="space-y-2 border-b border-zinc-100 pb-3 text-sm">
        <div className="flex items-center justify-between text-zinc-600">
          <span>Importe de la cita</span>
          <span className="font-mono tabular-nums">
            {formatearMxnCentavos(payment.serviceAmountCents)}
          </span>
        </div>
        <div className="flex items-center justify-between text-zinc-600">
          <span>Comisiones de servicio y procesamiento</span>
          <span className="font-mono tabular-nums">
            {formatearMxnCentavos(payment.platformFeeCents)}
          </span>
        </div>
        <div className="flex items-center justify-between border-t border-zinc-100 pt-2">
          <span className="font-medium text-zinc-900">Total a pagar en línea</span>
          <span className="font-mono text-lg font-semibold text-zinc-900 tabular-nums">
            {formatearMxnCentavos(payment.grossAmountCents)}
          </span>
        </div>
      </div>

      <PaymentElement options={{ layout: "tabs" }} />

      {errorMessage ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {errorMessage}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={!stripe || submitting}
        className="h-10 w-full rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-60"
      >
        {submitting
          ? "Procesando pago..."
          : `Pagar ${formatearMxnCentavos(payment.grossAmountCents)}`}
      </button>
    </form>
  );
}

export default function CheckoutCitaStripe({
  bookingId,
  customerEmail,
  returnUrl,
  onSuccess,
}: CheckoutCitaStripeProps) {
  const [payment, setPayment] = useState<PayBookingResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    crearPagoCitaStripe(bookingId, customerEmail)
      .then((res) => {
        if (active) setPayment(res);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Error al iniciar el pago.");
        }
      });
    return () => {
      active = false;
    };
  }, [bookingId, customerEmail]);

  if (!stripePromise) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        Falta configurar NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY en el entorno web.
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {error}
      </div>
    );
  }

  if (!payment) {
    return <p className="text-sm text-zinc-500">Preparando checkout seguro...</p>;
  }

  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret: payment.clientSecret,
        appearance: { theme: "stripe" },
        locale: "es-419",
      }}
    >
      <FormularioPagoCita
        payment={payment}
        returnUrl={returnUrl}
        onSuccess={onSuccess}
      />
    </Elements>
  );
}
