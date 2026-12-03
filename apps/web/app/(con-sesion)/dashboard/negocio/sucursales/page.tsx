"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Building2, Clock, Crosshair, ExternalLink, FileText, MapPin, Phone } from "lucide-react";

import Campo from "@/components/campo";
import ConfirmarEliminar from "@/components/confirmar-eliminar";
import EditarSucursal from "@/components/editar-sucursal";
import HorarioSemanal from "@/components/horario-semanal";
import { EmptyState, PageHeader, SkeletonBlock } from "@/components/ui/estado-interfaz";
import { useToast } from "@/components/toast";
import { abrirArchivoPrivado, api, urlArchivo } from "@/lib/api";
import { diasInvalidos, horarioAnterior, horarioPorOmision, leerHorario, resumenHorario, type DiaHorario } from "@/lib/horario";
import { useLanguage } from "@/lib/language-context";
import { aplicarDireccion, coordenadasValidas, leerJson, mensajeErrorUbicacion, obtenerPosicion } from "@/lib/ubicacion";
import { errorCodigoPostal, errorTelefono, errorTexto, errorUrl, LIMITES, limpiarCodigoPostal, limpiarTelefono, primerError } from "@/lib/validacion";

type Branch = {
  id: string;
  branch_name: string;
  description: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  latitude: string | null;
  longitude: string | null;
  phone: string | null;
  website: string | null;
  image_url: string | null;
  ownership_proof_url: string | null;
  validation_status: "pending" | "approved" | "rejected";
  validation_notes: string | null;
  verified_at: string | null;
  opening_hours: string | null;
  closing_hours: string | null;
  weekly_hours: unknown;
  is_primary: boolean;
};

const INPUT_CLASS =
  "h-10 w-full min-w-0 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10";

export default function NegocioSucursalesPage() {
  const { showToast } = useToast();
  const { language, t } = useLanguage();
  const en = language === "en";

  const [branches, setBranches] = useState<Branch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isResolvingAddress, setIsResolvingAddress] = useState(false);
  const [weeklyHours, setWeeklyHours] = useState<DiaHorario[]>(horarioPorOmision);
  const [editandoHorario, setEditandoHorario] = useState<{ id: string; horario: DiaHorario[] } | null>(null);
  const [guardandoHorario, setGuardandoHorario] = useState(false);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const [dependientes, setDependientes] = useState<{ id: string; servicios: number; estilistas: number } | { id: string; error: true } | null>(null);
  const [estadoUbicacion, setEstadoUbicacion] = useState<{ tipo: "cargando" | "error" | "exito"; texto: string } | null>(null);
  const [branchImageFile, setBranchImageFile] = useState<File | null>(null);
  const [ownershipProofFile, setOwnershipProofFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    branchName: "",
    description: "",
    address: "",
    city: "",
    state: "",
    postalCode: "",
    latitude: "",
    longitude: "",
    phone: "",
    website: "",
    imageUrl: "",
    isPrimary: false,
  });

  const loadBranches = useCallback(async () => {
    const response = await api("/api/business/branches", { cache: "no-store" });
    if (!response.ok) return;
    const payload = (await response.json()) as { branches: Branch[] };
    setBranches(payload.branches ?? []);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await api("/api/business/branches", { cache: "no-store" });
        if (!active) return;
        if (!response.ok) {
          showToast({
            type: "error",
            title: en ? "Could not load branches" : "No se pudieron cargar las sucursales",
          });
          return;
        }
        const payload = (await response.json()) as { branches: Branch[] };
        setBranches(payload.branches ?? []);
      } catch {
        if (active) {
          showToast({
            type: "error",
            title: en ? "Connection error" : "Error de conexión",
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

  const resolveAddressFromCoordinates = async (latitude: number, longitude: number): Promise<string | null> => {
    setIsResolvingAddress(true);
    setEstadoUbicacion({ tipo: "cargando", texto: en ? "Looking up the address..." : "Buscando la dirección..." });
    try {
      const response = await api(`/api/geocode/reverse?lat=${latitude}&lng=${longitude}`, { method: "GET", cache: "no-store" });
      const datos = await leerJson(response);
      if (!response.ok) {
        return typeof datos.error === "string" && datos.error ? datos.error : en ? "Could not get the address." : "No se pudo obtener la dirección.";
      }
      if (aplicarDireccion(form, datos).llenados === 0) {
        return en ? "We could not find an address for those coordinates." : "No encontramos una dirección para esas coordenadas.";
      }
      setForm((current) => aplicarDireccion(current, datos).form);
      return null;
    } catch {
      return en ? "Could not reach the server to get the address." : "No se pudo contactar al servidor para obtener la dirección.";
    } finally {
      setIsResolvingAddress(false);
    }
  };

  const avisar = (tipo: "error" | "exito", texto: string) => {
    setEstadoUbicacion({ tipo, texto });
    showToast({
      type: tipo === "exito" ? "success" : "error",
      title: tipo === "exito" ? (en ? "Location updated" : "Ubicación actualizada") : en ? "Location" : "Ubicación",
      message: texto,
    });
  };

  const requestCurrentLocation = async () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      avisar("error", en ? "Your browser does not support geolocation. Enter the coordinates manually." : "Tu navegador no soporta geolocalización. Escribe las coordenadas manualmente.");
      return;
    }

    setIsLocating(true);
    setEstadoUbicacion({ tipo: "cargando", texto: en ? "Detecting your location..." : "Detectando tu ubicación..." });
    let position: GeolocationPosition;
    try {
      position = await obtenerPosicion(navigator.geolocation);
    } catch (error) {
      setIsLocating(false);
      avisar("error", mensajeErrorUbicacion((error as GeolocationPositionError | undefined)?.code, window.isSecureContext, language));
      return;
    }
    setIsLocating(false);

    const latitude = position.coords.latitude.toFixed(8);
    const longitude = position.coords.longitude.toFixed(8);
    setForm((current) => ({ ...current, latitude, longitude }));

    const error = await resolveAddressFromCoordinates(Number(latitude), Number(longitude));
    if (error) {
      avisar("error", en ? `Latitude and longitude were filled, but: ${error}` : `Se llenaron latitud y longitud, pero: ${error}`);
    } else {
      avisar("exito", en ? "Latitude, longitude, and address were filled." : "Se llenaron latitud, longitud y dirección.");
    }
  };

  const autocompleteAddress = async () => {
    const coordenadas = coordenadasValidas(form.latitude, form.longitude);
    if (!coordenadas) {
      avisar(
        "error",
        en
          ? "Enter a valid latitude (-90 to 90) and longitude (-180 to 180), or press Update location."
          : "Escribe una latitud (-90 a 90) y longitud (-180 a 180) válidas, o pulsa Actualizar ubicación.",
      );
      return;
    }
    const error = await resolveAddressFromCoordinates(coordenadas.latitude, coordenadas.longitude);
    if (error) avisar("error", error);
    else avisar("exito", en ? "The address was filled from the coordinates." : "Se llenó la dirección con las coordenadas.");
  };

  const remaining = useMemo(() => Math.max(0, 3 - branches.length), [branches.length]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (branches.length >= 3) {
      showToast({
        type: "error",
        title: en ? "Limit reached" : "Límite alcanzado",
        message: en ? "You can only register up to 3 branches." : "Solo puedes registrar hasta 3 sucursales.",
      });
      return;
    }

    const errorDeCampos = primerError(
      errorTexto(form.branchName, { es: "El nombre de la sucursal", en: "The branch name" }, LIMITES.nombreCorto, language, { obligatorio: true }),
      errorTexto(form.description, { es: "La descripción", en: "The description" }, LIMITES.descripcion, language, { multilinea: true }),
      errorTexto(form.address, { es: "La dirección", en: "The address" }, LIMITES.direccion, language),
      errorTexto(form.city, { es: "La ciudad", en: "The city" }, LIMITES.ciudad, language),
      errorTexto(form.state, { es: "El estado", en: "The state" }, LIMITES.estado, language),
      errorCodigoPostal(form.postalCode, language),
      errorTelefono(form.phone, language),
      errorUrl(form.website, { es: "El sitio web", en: "The website" }, language),
    );
    if (errorDeCampos) {
      showToast({ type: "error", title: en ? "Check the form" : "Revisa el formulario", message: errorDeCampos });
      return;
    }

    if (diasInvalidos(weeklyHours).length > 0) {
      showToast({
        type: "error",
        title: en ? "Check the hours" : "Revisa el horario",
        message: en ? "On each open day, opening must be before closing." : "En cada día abierto, la apertura debe ser antes del cierre.",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await api("/api/business/branches", {
        method: "POST",
        body: (() => {
          const payload = new FormData();
          payload.append("branchName", form.branchName);
          payload.append("description", form.description);
          payload.append("address", form.address);
          payload.append("city", form.city);
          payload.append("state", form.state);
          payload.append("postalCode", form.postalCode);
          payload.append("latitude", form.latitude);
          payload.append("longitude", form.longitude);
          payload.append("phone", form.phone);
          payload.append("website", form.website);
          payload.append("imageUrl", form.imageUrl);
          payload.append("weeklyHours", JSON.stringify(weeklyHours));
          payload.append("isPrimary", form.isPrimary ? "true" : "false");
          if (branchImageFile) payload.append("branchImage", branchImageFile);
          if (ownershipProofFile) payload.append("ownershipProof", ownershipProofFile);
          return payload;
        })(),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? t("business.branches.errorAdd"));

      showToast({
        type: "success",
        title: t("business.branches.successAdd"),
        message: en ? "Branch registered and submitted for review." : "Sucursal registrada y enviada a revisión.",
      });

      setForm({
        branchName: "",
        description: "",
        address: "",
        city: "",
        state: "",
        postalCode: "",
        latitude: "",
        longitude: "",
        phone: "",
        website: "",
        imageUrl: "",
        isPrimary: false,
      });
      setWeeklyHours(horarioPorOmision());
      setBranchImageFile(null);
      setOwnershipProofFile(null);

      await loadBranches();
    } catch (error) {
      showToast({
        type: "error",
        title: t("business.branches.errorAdd"),
        message: error instanceof Error ? error.message : en ? "Try again" : "Intenta de nuevo",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const hacerPrincipal = async (id: string) => {
    try {
      const response = await api("/api/business/branches/principal", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const datos = await leerJson(response);
      if (!response.ok) {
        throw new Error(typeof datos.error === "string" && datos.error ? datos.error : en ? "Try again" : "Intenta de nuevo");
      }
      showToast({ type: "success", title: en ? "Primary branch updated" : "Sucursal principal actualizada" });
      await loadBranches();
    } catch (error) {
      showToast({
        type: "error",
        title: en ? "Could not change the primary branch" : "No se pudo cambiar la sucursal principal",
        message: error instanceof Error ? error.message : undefined,
      });
    }
  };

  const guardarHorario = async () => {
    if (!editandoHorario) return;
    if (diasInvalidos(editandoHorario.horario).length > 0) {
      showToast({
        type: "error",
        title: en ? "Check the hours" : "Revisa el horario",
        message: en ? "On each open day, opening must be before closing." : "En cada día abierto, la apertura debe ser antes del cierre.",
      });
      return;
    }
    setGuardandoHorario(true);
    try {
      const response = await api("/api/business/branches/horario", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editandoHorario.id, weeklyHours: editandoHorario.horario }),
      });
      const datos = await leerJson(response);
      if (!response.ok) {
        throw new Error(typeof datos.error === "string" && datos.error ? datos.error : en ? "Could not save the hours." : "No se pudo guardar el horario.");
      }
      showToast({ type: "success", title: en ? "Hours saved" : "Horario guardado" });
      setEditandoHorario(null);
      await loadBranches();
    } catch (error) {
      showToast({
        type: "error",
        title: en ? "Could not save the hours" : "No se pudo guardar el horario",
        message: error instanceof Error ? error.message : en ? "Try again" : "Intenta de nuevo",
      });
    } finally {
      setGuardandoHorario(false);
    }
  };

  const pedirConfirmacion = async (id: string) => {
    setEditando(null);
    setEditandoHorario(null);
    setConfirmando(id);
    setDependientes(null);
    try {
      const pedirLista = async (ruta: string) => {
        const response = await api(ruta, { cache: "no-store" });
        if (!response.ok) throw new Error(String(response.status));
        return leerJson(response);
      };
      const [servicios, estilistas] = await Promise.all([pedirLista("/api/business/services"), pedirLista("/api/business/stylists")]);
      const deLaSucursal = (lista: unknown) =>
        Array.isArray(lista) ? lista.filter((x) => (x as { branch_id?: string }).branch_id === id).length : 0;
      setDependientes({ id, servicios: deLaSucursal(servicios.services), estilistas: deLaSucursal(estilistas.stylists) });
    } catch {
      setDependientes({ id, error: true });
    }
  };

  const avisoDeSucursal = () => {
    if (!dependientes || dependientes.id !== confirmando) return en ? "Checking what depends on this branch..." : "Revisando qué depende de esta sucursal...";
    if ("error" in dependientes) {
      return en
        ? "We could not check its services and stylists; if it has any, they will be left without a branch."
        : "No pudimos revisar sus servicios y estilistas; si tiene, quedarán sin sucursal.";
    }
    const { servicios, estilistas } = dependientes;
    if (servicios === 0 && estilistas === 0) return en ? "It has no services or stylists." : "No tiene servicios ni estilistas.";
    const partes = [
      servicios > 0 ? (en ? `${servicios} service${servicios === 1 ? "" : "s"}` : `${servicios} servicio${servicios === 1 ? "" : "s"}`) : null,
      estilistas > 0 ? (en ? `${estilistas} stylist${estilistas === 1 ? "" : "s"}` : `${estilistas} estilista${estilistas === 1 ? "" : "s"}`) : null,
    ].filter(Boolean);
    const lista = partes.join(en ? " and " : " y ");
    return en
      ? `Its ${lista} will be left without a branch and will no longer be visible to clients.`
      : `Sus ${lista} quedarán sin sucursal y dejarán de verse para los clientes.`;
  };

  const handleDelete = async (id: string): Promise<string | null> => {
    const response = await api("/api/business/branches", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      return payload.error ?? (en ? "Could not delete. Try again." : "No se pudo eliminar. Intenta de nuevo.");
    }

    showToast({ type: "success", title: t("business.branches.successDelete") });
    await loadBranches();
    return null;
  };

  return (
    <section className="space-y-6">
      <PageHeader
        meta={t("business.branches")}
        title={t("business.branches.title")}
        description={
          en
            ? "Register up to 3 branches with ownership proof, weekly hours, and location."
            : "Registra hasta 3 sucursales con comprobante de domicilio, horario semanal y ubicación."
        }
        actions={
          <div data-cupo-sucursales className="rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-right">
            <p className="font-mono text-sm font-medium text-zinc-900 tabular-nums">
              {branches.length} <span className="font-sans text-xs text-zinc-500">{en ? "of 3 branches" : "de 3 sucursales"}</span>
            </p>
            <p className="text-[11px] text-zinc-500">
              {remaining === 0
                ? en
                  ? "Limit reached"
                  : "Límite alcanzado"
                : en
                  ? `${remaining} remaining`
                  : `Puedes agregar ${remaining} más`}
            </p>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <article className="@container min-w-0 rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <h3 className="text-lg font-medium text-zinc-900">{en ? "Branch registration" : "Alta de sucursal"}</h3>

          <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
            <Campo etiqueta={en ? "Branch name" : "Nombre de la sucursal"}>
              <input
                value={form.branchName}
                onChange={(event) => setForm((current) => ({ ...current, branchName: event.target.value }))}
                maxLength={LIMITES.nombreCorto}
                placeholder={en ? "Branch name" : "Nombre de la sucursal"}
                className={INPUT_CLASS}
              />
            </Campo>

            <Campo etiqueta={en ? "Brief description" : "Descripción breve"}>
              <textarea
                value={form.description}
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                rows={3}
                maxLength={LIMITES.descripcion}
                placeholder={en ? "Brief description" : "Descripción breve"}
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10"
              />
            </Campo>

            <Campo etiqueta={en ? "Address" : "Dirección"}>
              <input
                value={form.address}
                onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
                maxLength={LIMITES.direccion}
                placeholder={en ? "Street and number" : "Calle y número"}
                className={INPUT_CLASS}
              />
            </Campo>

            <div className="grid gap-3 @sm:grid-cols-2 @lg:grid-cols-3">
              <Campo etiqueta={en ? "City" : "Ciudad"}>
                <input
                  value={form.city}
                  onChange={(event) => setForm((current) => ({ ...current, city: event.target.value }))}
                  maxLength={LIMITES.ciudad}
                  placeholder={en ? "City" : "Ciudad"}
                  className={INPUT_CLASS}
                />
              </Campo>
              <Campo etiqueta={en ? "State" : "Estado"}>
                <input
                  value={form.state}
                  onChange={(event) => setForm((current) => ({ ...current, state: event.target.value }))}
                  maxLength={LIMITES.estado}
                  placeholder={en ? "State" : "Estado"}
                  className={INPUT_CLASS}
                />
              </Campo>
              <Campo etiqueta={en ? "ZIP" : "CP"} className="@sm:col-span-2 @lg:col-span-1">
                <input
                  value={form.postalCode}
                  onChange={(event) => setForm((current) => ({ ...current, postalCode: limpiarCodigoPostal(event.target.value) }))}
                  inputMode="numeric"
                  placeholder="06700"
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </Campo>
            </div>

            <div className="grid gap-3 @sm:grid-cols-2">
              <Campo etiqueta={en ? "Phone" : "Teléfono"}>
                <input
                  value={form.phone}
                  onChange={(event) => setForm((current) => ({ ...current, phone: limpiarTelefono(event.target.value) }))}
                  inputMode="numeric"
                  autoComplete="tel"
                  placeholder="5512345678"
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </Campo>
              <Campo etiqueta={en ? "Website" : "Sitio web"}>
                <input
                  value={form.website}
                  onChange={(event) => setForm((current) => ({ ...current, website: event.target.value }))}
                  maxLength={LIMITES.url}
                  placeholder="https://..."
                  className={INPUT_CLASS}
                />
              </Campo>
            </div>

            <div className="grid gap-3 @sm:grid-cols-2">
              <Campo etiqueta={en ? "Latitude" : "Latitud"}>
                <input
                  value={form.latitude}
                  onChange={(event) => setForm((current) => ({ ...current, latitude: event.target.value }))}
                  placeholder="19.4326"
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </Campo>
              <Campo etiqueta={en ? "Longitude" : "Longitud"}>
                <input
                  value={form.longitude}
                  onChange={(event) => setForm((current) => ({ ...current, longitude: event.target.value }))}
                  placeholder="-99.1332"
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </Campo>
            </div>

            <div className="space-y-2 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 text-xs text-zinc-600">
              <div className="flex flex-col gap-3 @lg:flex-row @lg:items-center @lg:justify-between">
                <p className="min-w-0 leading-5">
                  {en
                    ? "Use Update location to fill coordinates and address automatically."
                    : "Usa Actualizar ubicación para llenar coordenadas y dirección automáticamente."}
                </p>
                <div className="flex flex-wrap gap-2 @lg:shrink-0">
                  <button
                    type="button"
                    onClick={() => void requestCurrentLocation()}
                    disabled={isLocating || isResolvingAddress}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800 disabled:opacity-50"
                  >
                    <Crosshair className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                    {isLocating ? (en ? "Detecting..." : "Detectando...") : en ? "Update location" : "Actualizar ubicación"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void autocompleteAddress()}
                    disabled={isLocating || isResolvingAddress}
                    className="inline-flex h-8 items-center rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50 disabled:opacity-50"
                  >
                    {isResolvingAddress ? (en ? "Looking up..." : "Buscando...") : en ? "Autocomplete address" : "Autocompletar dirección"}
                  </button>
                </div>
              </div>
              <p
                role="status"
                aria-live="polite"
                data-estado-ubicacion={estadoUbicacion?.tipo ?? "vacio"}
                className={
                  estadoUbicacion?.tipo === "error"
                    ? "rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 font-medium text-red-700"
                    : estadoUbicacion?.tipo === "exito"
                      ? "rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-medium text-emerald-800"
                      : estadoUbicacion
                        ? "px-1 text-zinc-600"
                        : "sr-only"
                }
              >
                {estadoUbicacion?.texto ?? ""}
              </p>
            </div>

            <HorarioSemanal valor={weeklyHours} onChange={setWeeklyHours} idioma={language} />

            <Campo etiqueta={en ? "Image URL (optional)" : "URL de imagen (opcional)"}>
              <input
                value={form.imageUrl}
                onChange={(event) => setForm((current) => ({ ...current, imageUrl: event.target.value }))}
                maxLength={LIMITES.url}
                placeholder="https://..."
                className={INPUT_CLASS}
              />
            </Campo>

            <p className="text-xs leading-5 text-zinc-500">
              {en
                ? "Image: JPG, PNG, or WebP. Ownership proof: PDF or image (up to 4 MB each). Only you and administration can view the proof."
                : "Imagen: JPG, PNG o WebP. Comprobante: PDF o imagen (hasta 4 MB cada uno). Solo tú y la administración pueden ver el comprobante."}
            </p>

            <div className="grid gap-3 @sm:grid-cols-2">
              {[
                {
                  etiqueta: en ? "Branch image" : "Imagen de sucursal",
                  accept: "image/jpeg,image/png,image/webp",
                  archivo: branchImageFile,
                  elegir: setBranchImageFile,
                  required: false,
                },
                {
                  etiqueta: en ? "Ownership proof *" : "Comprobante de propiedad *",
                  accept: "application/pdf,image/jpeg,image/png,image/webp",
                  archivo: ownershipProofFile,
                  elegir: setOwnershipProofFile,
                  required: true,
                },
              ].map((campo) => (
                <label key={campo.etiqueta} className="min-w-0 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 text-sm text-zinc-700">
                  <span className="mb-2 block text-xs font-medium text-zinc-600">{campo.etiqueta}</span>
                  <input
                    type="file"
                    accept={campo.accept}
                    onChange={(event) => campo.elegir(event.target.files?.[0] ?? null)}
                    className="block w-full min-w-0 text-xs text-transparent file:mr-0 file:cursor-pointer file:rounded-lg file:border-0 file:bg-zinc-900 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-zinc-800"
                    required={campo.required}
                  />
                  <span data-archivo-elegido className="mt-1 block truncate text-xs text-zinc-500" title={campo.archivo?.name ?? undefined}>
                    {campo.archivo?.name ?? (en ? "No file chosen" : "Ningún archivo seleccionado")}
                  </span>
                </label>
              ))}
            </div>

            <div className="flex flex-col gap-4 border-t border-zinc-200/80 pt-4">
              <label className="flex items-center gap-2 min-h-6 text-sm font-medium text-zinc-700">
                <input
                  type="checkbox"
                  checked={form.isPrimary || branches.length === 0}
                  disabled={branches.length === 0}
                  onChange={(event) => setForm((current) => ({ ...current, isPrimary: event.target.checked }))}
                  className="h-5 w-5 shrink-0 rounded border-zinc-300 accent-zinc-900"
                />
                {branches.length === 0
                  ? en
                    ? "Primary branch (your first branch always is)"
                    : "Sucursal principal (la primera siempre lo es)"
                  : en
                    ? "Mark as primary branch"
                    : "Marcar como sucursal principal"}
              </label>

              <button
                type="submit"
                disabled={isSubmitting || branches.length >= 3}
                className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-zinc-900 px-5 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 @md:w-auto"
              >
                {branches.length >= 3
                  ? en
                    ? "3-branch limit reached"
                    : "Límite de 3 alcanzado"
                  : isSubmitting
                    ? en
                      ? "Saving..."
                      : "Guardando..."
                    : en
                      ? "Save branch"
                      : "Guardar sucursal"}
              </button>
            </div>
          </form>
        </article>

        <article className="@container min-w-0 rounded-xl border border-zinc-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-medium text-zinc-900">{en ? "Your branches" : "Tus sucursales"}</h3>
            <span className="font-mono text-xs text-zinc-500 tabular-nums">{branches.length}/3</span>
          </div>

          {branches.length > 0 && !branches.some((b) => b.validation_status === "approved") ? (
            <p role="status" data-aviso-visibilidad className="mt-3 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-900">
              {en
                ? "Your business is not visible in the catalog until administration approves one of your branches."
                : "Tu negocio no aparece en el catálogo hasta que la administración apruebe alguna de tus sucursales."}
            </p>
          ) : null}

          <div className="mt-5 space-y-3">
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2].map((row) => (
                  <SkeletonBlock key={row} className="h-32 w-full" />
                ))}
              </div>
            ) : branches.length === 0 ? (
              <EmptyState
                icon={Building2}
                title={en ? "No branches registered yet" : "Todavía no registras sucursales"}
                description={
                  en
                    ? "Register your first branch with its address and ownership proof to appear in the directory."
                    : "Registra tu primera sucursal con su dirección y comprobante para aparecer en el directorio."
                }
              />
            ) : (
              branches.map((branch) => (
                <div key={branch.id} className="rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4">
                  <div className="flex flex-col gap-3 @sm:flex-row @sm:items-start @sm:justify-between">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="min-w-0 text-sm font-medium wrap-break-word text-zinc-900">{branch.branch_name}</p>
                        {branch.is_primary ? (
                          <span className="rounded-md border border-zinc-200 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-white">
                            {en ? "Primary" : "Principal"}
                          </span>
                        ) : null}
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                            branch.validation_status === "approved"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : branch.validation_status === "rejected"
                                ? "border-red-200 bg-red-50 text-red-800"
                                : "border-amber-200 bg-amber-50 text-amber-800"
                          }`}
                        >
                          {branch.validation_status === "approved"
                            ? en
                              ? "Approved"
                              : "Aprobada"
                            : branch.validation_status === "rejected"
                              ? en
                                ? "Rejected"
                                : "Rechazada"
                              : en
                                ? "Pending"
                                : "Pendiente"}
                        </span>
                      </div>

                      <p className="flex items-start gap-1.5 text-xs text-zinc-600">
                        <MapPin className="mt-0.5 size-3.5 shrink-0 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
                        <span>
                          {branch.address || (en ? "No address" : "Sin dirección")}
                          {branch.city ? ` · ${branch.city}` : ""}
                        </span>
                      </p>

                      {branch.phone ? (
                        <p className="flex items-center gap-1.5 font-mono text-xs text-zinc-500 tabular-nums">
                          <Phone className="size-3.5 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
                          {branch.phone}
                        </p>
                      ) : null}

                      {(() => {
                        const horario = leerHorario(branch.weekly_hours);
                        if (horario) {
                          return (
                            <div data-horario-sucursal className="pt-1">
                              <ul className="space-y-0.5 font-mono text-xs text-zinc-600 tabular-nums">
                                {resumenHorario(horario, language).map((linea) => (
                                  <li key={linea} className="flex items-center gap-1.5">
                                    <Clock className="size-3 shrink-0 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
                                    <span>{linea}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          );
                        }
                        const anterior = horarioAnterior(branch.opening_hours, branch.closing_hours);
                        return anterior ? (
                          <p data-horario-anterior className="flex items-center gap-1.5 pt-1 font-mono text-xs text-zinc-500">
                            <Clock className="size-3 shrink-0 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
                            {en ? "Previous hours:" : "Horario anterior:"} {anterior}
                          </p>
                        ) : null;
                      })()}

                      {branch.validation_notes ? (
                        <p className="text-xs text-zinc-500">
                          {en ? "Notes:" : "Notas:"} {branch.validation_notes}
                        </p>
                      ) : null}

                      <div className="flex flex-wrap gap-1.5 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            const abierta = editando === branch.id;
                            setEditandoHorario(null);
                            setConfirmando(null);
                            setEditando(abierta ? null : branch.id);
                          }}
                          aria-expanded={editando === branch.id}
                          className="h-7 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50"
                        >
                          {en ? "Edit" : "Editar"}
                        </button>
                        {!branch.is_primary ? (
                          <button
                            type="button"
                            onClick={() => void hacerPrincipal(branch.id)}
                            className="h-7 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50"
                          >
                            {en ? "Make primary" : "Hacer principal"}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            setEditando(null);
                            setConfirmando(null);
                            setEditandoHorario(
                              editandoHorario?.id === branch.id
                                ? null
                                : { id: branch.id, horario: leerHorario(branch.weekly_hours) ?? horarioPorOmision() },
                            );
                          }}
                          aria-expanded={editandoHorario?.id === branch.id}
                          className="h-7 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50"
                        >
                          {en ? "Edit hours" : "Editar horario"}
                        </button>
                        {branch.image_url ? (
                          <a
                            href={urlArchivo(branch.image_url)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50"
                          >
                            <ExternalLink className="size-3 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
                            {en ? "View image" : "Ver imagen"}
                          </a>
                        ) : null}
                        {branch.ownership_proof_url ? (
                          <button
                            type="button"
                            onClick={() => {
                              const url = branch.ownership_proof_url;
                              if (url) {
                                void abrirArchivoPrivado(url).catch(() =>
                                  showToast({
                                    type: "error",
                                    title: en ? "Could not open proof" : "No se pudo abrir el comprobante",
                                    message: en ? "Please try again." : "Intenta nuevamente.",
                                  }),
                                );
                              }
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50"
                          >
                            <FileText className="size-3 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
                            {en ? "View proof" : "Ver comprobante"}
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void pedirConfirmacion(branch.id)}
                      className="h-8 self-start rounded-md border border-red-200 bg-white px-2.5 text-xs font-medium text-red-700 transition-colors duration-150 hover:bg-red-50 @sm:shrink-0"
                    >
                      {en ? "Delete" : "Eliminar"}
                    </button>
                  </div>

                  {editando === branch.id ? (
                    <EditarSucursal
                      sucursal={branch}
                      idioma={language}
                      onCancelar={() => setEditando(null)}
                      onGuardada={async () => {
                        setEditando(null);
                        await loadBranches();
                      }}
                    />
                  ) : null}

                  {confirmando === branch.id ? (
                    <ConfirmarEliminar
                      nombre={branch.branch_name}
                      aviso={
                        <>
                          <p>{avisoDeSucursal()}</p>
                          {branch.is_primary && branches.length > 1 ? (
                            <p className="mt-1">
                              {en
                                ? "It is your primary branch: the oldest approved one (or oldest) will become primary."
                                : "Es tu sucursal principal: pasará a serlo la aprobada más antigua (o la más antigua)."}
                            </p>
                          ) : null}
                        </>
                      }
                      idioma={language}
                      onCancelar={() => setConfirmando(null)}
                      onConfirmar={async () => {
                        const error = await handleDelete(branch.id);
                        if (error) return error;
                        setConfirmando(null);
                      }}
                    />
                  ) : null}

                  {editandoHorario?.id === branch.id ? (
                    <div className="mt-3 space-y-3 border-t border-zinc-200/80 pt-3">
                      <HorarioSemanal
                        valor={editandoHorario.horario}
                        onChange={(horario) => setEditandoHorario({ id: branch.id, horario })}
                        idioma={language}
                      />
                      <div className="flex flex-col gap-2 @sm:flex-row @sm:justify-end">
                        <button
                          type="button"
                          onClick={() => setEditandoHorario(null)}
                          disabled={guardandoHorario}
                          className="h-9 rounded-lg border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50 disabled:opacity-50"
                        >
                          {en ? "Cancel" : "Cancelar"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void guardarHorario()}
                          disabled={guardandoHorario}
                          className="h-9 rounded-lg bg-zinc-900 px-3.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800 disabled:opacity-50"
                        >
                          {guardandoHorario ? (en ? "Saving..." : "Guardando...") : en ? "Save hours" : "Guardar horario"}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </article>
      </div>
    </section>
  );
}
