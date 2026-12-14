"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Scissors } from "lucide-react";

import AsignarSucursal from "@/components/asignar-sucursal";
import Campo from "@/components/campo";
import ConfirmarEliminar from "@/components/confirmar-eliminar";
import EditarServicio from "@/components/editar-servicio";
import { EmptyState, PageHeader, SkeletonBlock } from "@/components/ui/estado-interfaz";
import { useToast } from "@/components/toast";
import { api } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";
import { MONTO_MINIMO_TARJETA } from "@/lib/cobro-de-cita";
import {
  DURACION_MAXIMA,
  DURACION_MINIMA,
  errorPrecioDeServicio,
  errorRango,
  errorTexto,
  errorUrl,
  LIMITES,
  PRECIO_MAXIMO,
  primerError,
} from "@/lib/validacion";

type Service = {
  id: string;
  service_name: string;
  description: string | null;
  price: string;
  duration_minutes: number | null;
  image_url: string | null;
  branch_id: string | null;
  branch_name: string | null;
};

type Branch = {
  id: string;
  branch_name: string;
};

const INPUT_CLASS =
  "h-10 w-full min-w-0 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10";

export default function NegocioServiciosPage() {
  const { showToast } = useToast();
  const { t, language } = useLanguage();
  const en = language === "en";

  const [services, setServices] = useState<Service[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const [form, setForm] = useState({
    branchId: "",
    serviceName: "",
    description: "",
    price: "",
    durationMinutes: "",
    imageUrl: "",
  });

  const loadServices = useCallback(async () => {
    const response = await api("/api/business/services", { cache: "no-store" });
    if (!response.ok) return;
    const payload = (await response.json()) as { services: Service[] };
    setServices(payload.services ?? []);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [servicesRes, branchesRes] = await Promise.all([
          api("/api/business/services", { cache: "no-store" }),
          api("/api/business/branches", { cache: "no-store" }),
        ]);
        if (!active) return;

        if (servicesRes.ok) {
          const payload = (await servicesRes.json()) as { services: Service[] };
          setServices(payload.services ?? []);
        } else {
          showToast({
            type: "error",
            title: en ? "Could not load services" : "No se pudieron cargar los servicios",
          });
        }

        if (branchesRes.ok) {
          const payload = (await branchesRes.json()) as { branches: Branch[] };
          setBranches(payload.branches ?? []);
        }
      } catch {
        if (active) {
          showToast({
            type: "error",
            title: en ? "Connection error" : "Error de conexión",
            message: en ? "Could not load your catalog." : "No pudimos cargar tu catálogo.",
          });
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [en, showToast]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errorDeCampos = primerError(
      errorTexto(form.serviceName, { es: "El nombre del servicio", en: "The service name" }, LIMITES.nombreCorto, language, { obligatorio: true }),
      errorTexto(form.description, { es: "La descripción", en: "The description" }, LIMITES.descripcion, language, { multilinea: true }),
      errorPrecioDeServicio(form.price, language),
      errorRango(form.durationMinutes, { es: "La duración", en: "The duration" }, DURACION_MINIMA, DURACION_MAXIMA, language, { entero: true }),
      errorUrl(form.imageUrl, { es: "La URL de la imagen", en: "The image URL" }, language, { soloHttps: true }),
    );
    if (errorDeCampos) {
      showToast({ type: "error", title: en ? "Check the form" : "Revisa el formulario", message: errorDeCampos });
      return;
    }
    setIsSubmitting(true);

    try {
      const response = await api("/api/business/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: form.branchId,
          serviceName: form.serviceName,
          description: form.description,
          price: Number(form.price),
          durationMinutes: Number(form.durationMinutes || 0),
          imageUrl: form.imageUrl,
        }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? t("business.services.errorAdd"));

      showToast({
        type: "success",
        title: t("business.services.successAdd"),
        message: en ? "Your service was registered." : "Tu servicio se registró correctamente.",
      });

      setForm({ branchId: "", serviceName: "", description: "", price: "", durationMinutes: "", imageUrl: "" });
      await loadServices();
    } catch (error) {
      showToast({
        type: "error",
        title: t("business.services.errorAdd"),
        message: error instanceof Error ? error.message : en ? "Try again" : "Intenta de nuevo",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const asignarSucursal = async (service: Service, branchId: string) => {
    // Asignar la sucursal guarda el servicio completo: con un precio viejo de menos de $10, primero hay que editarlo
    const errorDePrecio = errorPrecioDeServicio(String(service.price), language);
    if (errorDePrecio) {
      showToast({
        type: "error",
        title: en ? "Could not assign the branch" : "No se pudo asignar la sucursal",
        message: `${errorDePrecio} ${en ? "Edit the service to change it." : "Edita el servicio para cambiarlo."}`,
      });
      return;
    }
    try {
      const response = await api("/api/business/services", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: service.id,
          serviceName: service.service_name,
          description: service.description ?? "",
          price: service.price,
          durationMinutes: service.duration_minutes ?? "",
          imageUrl: service.image_url ?? "",
          branchId,
        }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? (en ? "Try again" : "Intenta de nuevo"));
      }
      showToast({ type: "success", title: en ? "Branch assigned" : "Sucursal asignada" });
      await loadServices();
    } catch (error) {
      showToast({
        type: "error",
        title: en ? "Could not assign the branch" : "No se pudo asignar la sucursal",
        message: error instanceof Error ? error.message : undefined,
      });
    }
  };

  const handleDelete = async (id: string): Promise<string | null> => {
    const response = await api("/api/business/services", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      return payload.error ?? (en ? "Could not delete. Try again." : "No se pudo eliminar. Intenta de nuevo.");
    }

    showToast({ type: "success", title: t("business.services.successDelete") });
    await loadServices();
    return null;
  };

  return (
    <section className="space-y-6">
      <PageHeader
        meta={en ? "Catalog" : "Catálogo"}
        title={t("business.services.title")}
        description={
          en
            ? "Define services, prices, and duration per branch."
            : "Define los servicios, precios y duración disponibles en cada sucursal."
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]">
        <article className="@container min-w-0 rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <h3 className="text-lg font-medium text-zinc-900">{en ? "Create service" : "Crear servicio"}</h3>

          <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
            <Campo etiqueta={en ? "Branch" : "Sucursal"}>
              <select
                value={form.branchId}
                onChange={(event) => setForm((current) => ({ ...current, branchId: event.target.value }))}
                className={INPUT_CLASS}
              >
                <option value="">{en ? "Select a branch" : "Selecciona una sucursal"}</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.branch_name}
                  </option>
                ))}
              </select>
            </Campo>
            <p className="-mt-2 text-xs text-zinc-500">
              {en
                ? "Each service belongs to one branch. If you operate several, create it in each one."
                : "Cada servicio pertenece a una sucursal. Si operas varias, créalo en cada una."}
            </p>

            <Campo etiqueta={en ? "Service name" : "Nombre del servicio"}>
              <input
                value={form.serviceName}
                onChange={(event) => setForm((current) => ({ ...current, serviceName: event.target.value }))}
                maxLength={LIMITES.nombreCorto}
                placeholder={en ? "e.g. Classic haircut" : "Ej. Corte clásico"}
                className={INPUT_CLASS}
              />
            </Campo>

            <Campo etiqueta={en ? "Description" : "Descripción"}>
              <textarea
                value={form.description}
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                rows={3}
                maxLength={LIMITES.descripcion}
                placeholder={en ? "What the service includes" : "Qué incluye el servicio"}
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10"
              />
            </Campo>

            <div className="grid gap-3 @sm:grid-cols-2">
              <Campo etiqueta={en ? "Price (MXN)" : "Precio (MXN)"}>
                <input
                  type="number"
                  min={MONTO_MINIMO_TARJETA}
                  max={PRECIO_MAXIMO}
                  step="0.01"
                  value={form.price}
                  onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))}
                  placeholder="250.00"
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </Campo>
              <Campo etiqueta={en ? "Duration (min)" : "Duración (min)"}>
                <input
                  type="number"
                  min={DURACION_MINIMA}
                  max={DURACION_MAXIMA}
                  step="1"
                  value={form.durationMinutes}
                  onChange={(event) => setForm((current) => ({ ...current, durationMinutes: event.target.value }))}
                  placeholder="45"
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </Campo>
            </div>

            <Campo etiqueta={en ? "Image URL (optional)" : "URL de imagen (opcional)"}>
              <input
                value={form.imageUrl}
                onChange={(event) => setForm((current) => ({ ...current, imageUrl: event.target.value }))}
                maxLength={LIMITES.url}
                placeholder="https://..."
                className={INPUT_CLASS}
              />
            </Campo>

            <button
              type="submit"
              disabled={isSubmitting || branches.length === 0 || !form.branchId}
              className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-zinc-900 px-5 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 @md:w-auto"
            >
              {isSubmitting ? (en ? "Saving..." : "Guardando...") : en ? "Save service" : "Guardar servicio"}
            </button>
          </form>
        </article>

        <article className="@container min-w-0 rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-medium text-zinc-900">{en ? "Your catalog" : "Tu catálogo"}</h3>
            <span className="font-mono text-xs text-zinc-500 tabular-nums">{services.length}</span>
          </div>

          <div className="mt-5 space-y-3">
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((row) => (
                  <SkeletonBlock key={row} className="h-24 w-full" />
                ))}
              </div>
            ) : services.length === 0 ? (
              <EmptyState
                icon={Scissors}
                title={en ? "No services yet" : "Aún no has agregado servicios"}
                description={
                  branches.length === 0
                    ? en
                      ? "First register at least one branch in Branches to link services."
                      : "Primero registra al menos una sucursal en Sucursales para vincular servicios."
                    : en
                      ? "Add your first service using the form on the left."
                      : "Registra tu primer servicio con el formulario de la izquierda."
                }
              />
            ) : (
              services.map((service) => (
                <div key={service.id} className="rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4">
                  <div className="flex flex-col gap-3 @sm:flex-row @sm:items-start @sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-900">{service.service_name}</p>
                      {service.description ? <p className="mt-1 text-xs leading-5 text-zinc-500">{service.description}</p> : null}
                      {service.branch_id ? (
                        <p className="mt-1.5 text-xs text-zinc-600">
                          {en ? "Branch:" : "Sucursal:"} <span className="font-medium text-zinc-800">{service.branch_name}</span>
                        </p>
                      ) : (
                        <AsignarSucursal sucursales={branches} idioma={language} onAsignar={(branchId) => asignarSucursal(service, branchId)} />
                      )}
                      <div className="mt-2 flex items-center gap-3 font-mono text-xs tabular-nums">
                        <span className="font-medium text-zinc-900">${Number(service.price).toFixed(2)} MXN</span>
                        {service.duration_minutes ? <span className="text-zinc-500">{service.duration_minutes} min</span> : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 self-start @sm:shrink-0 @sm:flex-col @sm:items-end">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmando(null);
                          setEditando(editando === service.id ? null : service.id);
                        }}
                        aria-expanded={editando === service.id}
                        className="h-8 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50"
                      >
                        {en ? "Edit" : "Editar"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditando(null);
                          setConfirmando(service.id);
                        }}
                        className="h-8 rounded-md border border-red-200 bg-white px-2.5 text-xs font-medium text-red-700 transition-colors duration-150 hover:bg-red-50"
                      >
                        {en ? "Delete" : "Eliminar"}
                      </button>
                    </div>
                  </div>

                  {editando === service.id ? (
                    <EditarServicio
                      servicio={service}
                      sucursales={branches}
                      idioma={language}
                      onCancelar={() => setEditando(null)}
                      onGuardado={async () => {
                        setEditando(null);
                        await loadServices();
                      }}
                    />
                  ) : null}

                  {confirmando === service.id ? (
                    <ConfirmarEliminar
                      nombre={service.service_name}
                      idioma={language}
                      onCancelar={() => setConfirmando(null)}
                      onConfirmar={async () => {
                        const error = await handleDelete(service.id);
                        if (error) return error;
                        setConfirmando(null);
                      }}
                    />
                  ) : null}
                </div>
              ))
            )}

            {!isLoading && branches.length === 0 ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                {en
                  ? "First register at least one branch in the Branches section to link services."
                  : "Primero registra al menos una sucursal en la sección de Sucursales para vincular servicios."}
              </p>
            ) : null}
          </div>
        </article>
      </div>
    </section>
  );
}
