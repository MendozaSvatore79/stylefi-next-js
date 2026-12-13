"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Heart, MapPin, Search, Store } from "lucide-react";

import SalonModal from "@/components/salon-modal";
import { EmptyState, ErrorState, PageHeader, SkeletonBlock } from "@/components/ui/estado-interfaz";
import { useToast } from "@/components/toast";
import { useLanguage } from "@/lib/language-context";
import { esReservable, motivoNoReservable } from "@/lib/salon-reservable";
import { api, urlArchivo } from "@/lib/api";

type Business = {
  id: string;
  branch_id?: string | null;
  is_primary?: boolean;
  business_name: string;
  first_name: string;
  last_name: string;
  salon_name: string;
  description: string;
  address?: string | null;
  city: string;
  state?: string | null;
  image_url: string;
  reservable?: boolean;
  /** El salón tiene su cuenta de Stripe activa: sin ella no se puede reservar (solo se paga con tarjeta). */
  acepta_tarjeta?: boolean;
};

type FavoriteBusiness = {
  business_user_id: string;
  business_name: string;
  first_name: string;
  last_name: string;
  salon_name: string;
  description: string;
  address?: string | null;
  city: string;
  state?: string | null;
  image_url: string;
};

const TEXTOS_FILTROS = {
  es: {
    buscar: "Buscar por nombre o ciudad",
    todos: "Todos",
    reservables: "Disponibles hoy",
    soloFavoritos: "Favoritos",
    errorCarga: "No pudimos cargar el directorio de salones.",
    errorFav: "No se pudo actualizar favoritos.",
    sinResultados: "Sin coincidencias para este filtro",
    sinResultadosDesc: "Prueba con otra búsqueda o muestra todos los salones verificados.",
    limpiar: "Mostrar todos",
  },
  en: {
    buscar: "Search by name or city",
    todos: "All",
    reservables: "Bookable",
    soloFavoritos: "Favorites",
    errorCarga: "We could not load the salon directory.",
    errorFav: "Could not update favorites.",
    sinResultados: "No salons match this filter",
    sinResultadosDesc: "Try another search term or view all verified salons.",
    limpiar: "Show all",
  },
} as const;

export default function SalonesPage() {
  const { t, language } = useLanguage();
  const { showToast } = useToast();
  const filtrosCopy = TEXTOS_FILTROS[language];

  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [favorites, setFavorites] = useState<FavoriteBusiness[]>([]);
  const [selectedBusiness, setSelectedBusiness] = useState<string | null>(null);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [favoriteLoadingId, setFavoriteLoadingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [query, setQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "bookable" | "favorites">("all");

  useEffect(() => {
    let active = true;
    const fetchInitialData = async () => {
      try {
        const [businessesRes, favoritesRes, onboardingRes] = await Promise.all([
          api("/api/businesses", { cache: "no-store" }),
          api("/api/client/favorites", { cache: "no-store" }),
          api("/api/client/onboarding", { cache: "no-store" }),
        ]);

        if (!active) return;

        if (!businessesRes.ok) {
          setHasError(true);
        } else {
          const data = (await businessesRes.json()) as { businesses: Business[] };
          setBusinesses(data.businesses ?? []);
        }

        if (favoritesRes.ok) {
          const data = (await favoritesRes.json()) as { favorites: FavoriteBusiness[] };
          setFavorites(data.favorites ?? []);
        }

        if (onboardingRes.ok) {
          const data = (await onboardingRes.json()) as { seen: boolean };
          setShowOnboarding(!data.seen);
        }
      } catch {
        if (active) setHasError(true);
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void fetchInitialData();
    return () => {
      active = false;
    };
  }, []);

  const favoriteIds = useMemo(() => new Set(favorites.map((item) => item.business_user_id)), [favorites]);

  const filteredBusinesses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return businesses.filter((business) => {
      if (filterMode === "bookable" && !esReservable(business)) return false;
      if (filterMode === "favorites" && !favoriteIds.has(business.id)) return false;
      if (!q) return true;
      const haystack = `${business.salon_name} ${business.business_name} ${business.city} ${business.state ?? ""} ${business.address ?? ""}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [businesses, favoriteIds, filterMode, query]);

  const getLocationSummary = (location: { city?: string | null; state?: string | null; address?: string | null }) => {
    const city = location.city?.trim();
    const state = location.state?.trim();
    const address = location.address?.trim();

    if (city && state) return `${city}, ${state}`;
    if (city) return city;
    if (state) return state;
    if (address) return address.length > 42 ? `${address.slice(0, 42)}…` : address;
    return t("salons.cityUnknown");
  };

  const toggleFavorite = async (businessId: string) => {
    try {
      setFavoriteLoadingId(businessId);
      const isFavorite = favoriteIds.has(businessId);

      const response = await api("/api/client/favorites", {
        method: isFavorite ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessUserId: businessId }),
      });

      if (!response.ok) {
        showToast({ type: "error", title: t("salons.favorites"), message: filtrosCopy.errorFav });
        return;
      }

      if (isFavorite) {
        setFavorites((current) => current.filter((item) => item.business_user_id !== businessId));
      } else {
        const business = businesses.find((item) => item.id === businessId);
        if (!business) return;
        setFavorites((current) => [
          {
            business_user_id: business.id,
            business_name: business.business_name,
            first_name: business.first_name,
            last_name: business.last_name,
            salon_name: business.salon_name,
            description: business.description,
            address: business.address,
            city: business.city,
            state: business.state,
            image_url: business.image_url,
          },
          ...current,
        ]);
      }
    } catch {
      showToast({ type: "error", title: t("salons.favorites"), message: filtrosCopy.errorFav });
    } finally {
      setFavoriteLoadingId(null);
    }
  };

  const completeOnboarding = async () => {
    try {
      await api("/api/client/onboarding", { method: "POST" });
    } catch {
      // No bloqueamos el cierre del tour si falla la persistencia
    } finally {
      setShowOnboarding(false);
    }
  };

  return (
    <section className="space-y-6">
      <PageHeader
        meta={t("salons.badge")}
        title={t("salons.title")}
        description={t("salons.subtitle")}
        actions={
          <span className="inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-700 tabular-nums">
            <Store className="size-3.5 text-zinc-500" strokeWidth={1.5} aria-hidden="true" />
            {businesses.length} {t("salons.available")}
          </span>
        }
      />

      {/* Barra de búsqueda y filtro */}
      <div className="flex flex-col gap-3 rounded-xl border border-zinc-200/85 bg-white p-3.5 shadow-[0_1px_2px_rgba(24,24,27,0.04)] sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={filtrosCopy.buscar}
            aria-label={filtrosCopy.buscar}
            className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50/70 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-zinc-900 focus:bg-white"
          />
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 p-1">
          {(
            [
              { id: "all", label: filtrosCopy.todos },
              { id: "bookable", label: filtrosCopy.reservables },
              { id: "favorites", label: `${filtrosCopy.soloFavoritos} (${favorites.length})` },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setFilterMode(option.id)}
              className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 ${
                filterMode === option.id ? "bg-white text-zinc-900 shadow-[0_1px_2px_rgba(24,24,27,0.06)]" : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {hasError ? <ErrorState title={filtrosCopy.errorCarga} onRetry={() => window.location.reload()} /> : null}

      {favorites.length > 0 && filterMode === "all" && !query.trim() ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-zinc-900">{t("salons.favorites")}</h3>
            <span className="font-mono text-xs text-zinc-500 tabular-nums">
              {favorites.length} {t("salons.saved")}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {favorites.slice(0, 3).map((favorite) => (
              <button
                key={favorite.business_user_id}
                type="button"
                onClick={() => {
                  setSelectedBranchId(null);
                  setSelectedBusiness(favorite.business_user_id);
                }}
                className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200/85 bg-white px-4 py-3 text-left transition-colors duration-150 hover:border-zinc-300 hover:bg-zinc-50/70"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-900">{favorite.salon_name || favorite.business_name}</p>
                  <p className="mt-0.5 truncate text-xs text-zinc-500">{getLocationSummary(favorite)}</p>
                </div>
                <Heart className="size-4 shrink-0 fill-[#b45309] text-[#b45309]" strokeWidth={1.5} aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="overflow-hidden rounded-xl border border-zinc-200/85 bg-white p-4">
              <SkeletonBlock className="h-44 w-full" />
              <SkeletonBlock className="mt-4 h-4 w-2/3" />
              <SkeletonBlock className="mt-2 h-3 w-full" />
              <SkeletonBlock className="mt-4 h-8 w-28" />
            </div>
          ))}
        </div>
      ) : businesses.length === 0 ? (
        <EmptyState icon={Store} title={t("salons.noAvailable")} description={t("salons.noAvailableDesc")} />
      ) : filteredBusinesses.length === 0 ? (
        <EmptyState
          icon={Search}
          title={filtrosCopy.sinResultados}
          description={filtrosCopy.sinResultadosDesc}
          action={
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setFilterMode("all");
              }}
              className="h-9 rounded-lg border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-800 transition-colors duration-150 hover:bg-zinc-50"
            >
              {filtrosCopy.limpiar}
            </button>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredBusinesses.map((business) => {
            const isFav = favoriteIds.has(business.id);
            return (
              <article
                key={business.branch_id ?? business.id}
                className="group relative flex flex-col overflow-hidden rounded-xl border border-zinc-200/85 bg-white shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-colors duration-150 hover:border-zinc-300"
              >
                <button
                  type="button"
                  onClick={() => void toggleFavorite(business.id)}
                  className={`absolute left-3 top-3 z-10 inline-flex size-8 items-center justify-center rounded-lg border border-white/20 bg-zinc-950/60 text-white backdrop-blur-xs transition-colors duration-150 hover:bg-zinc-950/80 ${
                    favoriteLoadingId === business.id ? "opacity-60" : ""
                  }`}
                  aria-label={t("salons.favLabel")}
                  aria-pressed={isFav}
                >
                  <Heart
                    className={`size-4 ${isFav ? "fill-[#f59e0b] text-[#f59e0b]" : "text-white"}`}
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                </button>

                <span className="absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-md border border-white/20 bg-zinc-950/60 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                  <CheckCircle2 className="size-3 text-emerald-400" strokeWidth={1.5} aria-hidden="true" />
                  {t("salons.verified")}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedBranchId(business.branch_id ?? null);
                    setSelectedBusiness(business.id);
                  }}
                  className="flex flex-1 flex-col text-left"
                >
                  <div className="relative h-44 w-full overflow-hidden bg-zinc-100">
                    {business.image_url ? (
                      // La foto la sube el negocio y puede venir de cualquier host https: se mantiene <img>.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={urlArchivo(business.image_url)} alt={business.salon_name} className="size-full object-cover" />
                    ) : (
                      <div className="flex size-full items-center justify-center text-zinc-400">
                        <Store className="size-8" strokeWidth={1.5} aria-hidden="true" />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="text-base font-medium text-zinc-900">{business.salon_name || business.business_name}</h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-zinc-500">
                      {business.description || t("salons.descriptionFallback")}
                    </p>

                    <div className="mt-3 flex items-center gap-1.5 text-xs text-zinc-600">
                      <MapPin className="size-3.5 shrink-0 text-zinc-400" strokeWidth={1.5} aria-hidden="true" />
                      <span className="truncate">{getLocationSummary(business)}</span>
                    </div>

                    {motivoNoReservable(business) ? (
                      <p className="mt-3 w-fit rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                        {motivoNoReservable(business) === "sin-stripe" ? t("salons.noOnlineBooking") : t("salons.noSchedule")}
                      </p>
                    ) : null}

                    <div className="mt-auto flex items-center justify-between border-t border-zinc-100 pt-4 text-xs font-medium text-zinc-900">
                      <span>{t("salons.viewServices")}</span>
                      <ArrowRight className="size-3.5 text-zinc-500 transition-transform duration-150 group-hover:translate-x-0.5" strokeWidth={1.5} aria-hidden="true" />
                    </div>
                  </div>
                </button>
              </article>
            );
          })}
        </div>
      )}

      {selectedBusiness ? (
        <SalonModal
          businessId={selectedBusiness}
          initialBranchId={selectedBranchId}
          noReservable={motivoNoReservable(businesses.find((b) => b.id === selectedBusiness))}
          onClose={() => {
            setSelectedBusiness(null);
            setSelectedBranchId(null);
          }}
        />
      ) : null}

      {showOnboarding ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 px-4 backdrop-blur-[2px]">
          <div className="enter-soft w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_12px_32px_rgba(24,24,27,0.12)] sm:p-7">
            <p className="text-xs font-medium text-[#b45309]">{t("salons.welcomeBrand")}</p>
            <h3 className="mt-1 text-2xl font-medium tracking-[-0.02em] text-zinc-900">{t("salons.welcomeTitle")}</h3>
            <p className="mt-2 text-sm leading-6 text-zinc-600">{t("salons.welcomeSubtitle")}</p>

            <ul className="mt-5 space-y-2.5 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 text-sm text-zinc-700">
              {[t("salons.welcome1"), t("salons.welcome2"), t("salons.welcome3")].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#b45309]" strokeWidth={1.5} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowOnboarding(false)}
                className="h-10 rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50"
              >
                {t("salons.later")}
              </button>
              <button
                type="button"
                onClick={() => void completeOnboarding()}
                className="h-10 rounded-lg bg-zinc-900 px-5 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
              >
                {t("salons.start")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
