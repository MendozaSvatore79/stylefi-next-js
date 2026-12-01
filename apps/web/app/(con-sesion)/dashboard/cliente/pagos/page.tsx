import { redirect } from "next/navigation";

/**
 * Pagos se retiró con el monedero (decisión del 2026-12-01): las citas se pagan en el salón hasta que llegue el cobro
 * con Stripe Checkout. La ruta se conserva para que los enlaces viejos (favoritos, regresos de Stripe) lleguen al
 * inicio del panel en vez de a un 404.
 */
export default function PagosRetirados() {
  redirect("/dashboard/cliente");
}
