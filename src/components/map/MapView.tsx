"use client";
import { useState, useMemo, useRef, useCallback, useEffect } from "react";
import { APIProvider } from "@vis.gl/react-google-maps";
import { SlidersHorizontal, TriangleAlert, UtensilsCrossed, Search } from "lucide-react";
import { trpc } from "@/client/trpc";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/lib/i18n";
import { useLocation } from "@/client/hooks/useLocation";
import { useCloseOnScrollGesture } from "@/client/hooks/useCloseOnScrollGesture";
import { RestaurantMap } from "./RestaurantMap";
import { MapRestaurantList } from "./MapRestaurantList";
import { FilterSheet, defaultFilterState, type FilterState } from "@/components/discover/FilterBar";
import { SearchDialog } from "@/components/discover/SearchDialog";
import { QuickChips } from "@/components/discover/QuickChips";
import { cn } from "@/lib/utils";
import { GlassCircleButton } from "@/components/layout/GlassCircleButton";
import { ImportDialog } from "@/components/bookmark/ImportDialog";
import { districtToRegion } from "@/lib/district-zh";
import { getPersistedMapFilters, setPersistedMapFilters } from "@/lib/mapFilters";
import { useSafeAreaTop } from "@/lib/useSafeAreaTop";
import type { Restaurant } from "@/shared/types/restaurant";

interface MapViewProps {
  apiKey: string;
}

// Map gets the smaller share so the restaurant list below it has room to be
// useful; tune here if the split feels off in practice.

export function MapView({ apiKey }: MapViewProps) {
  // PageShell header = h-11 (44px) content + top safe-area inset
  // PageShell header = h-14 (56px) + top safe-area inset
  const HEADER_PX = 56 + useSafeAreaTop();
  const { t } = useTranslation();
  const location = useLocation();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ target: { lat: number; lng: number }; token: number } | null>(null);
  const focusTokenRef = useRef(0);
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const filterPanelRef = useRef<HTMLDivElement>(null);
  const closeFilterPanel = useCallback(() => setFilterPanelOpen(false), []);
  useCloseOnScrollGesture(filterPanelOpen, filterPanelRef, closeFilterPanel);
  const [filters, setFilters] = useState<FilterState>(
    () =>
      getPersistedMapFilters() ?? defaultFilterState()
  );

  useEffect(() => {
    setPersistedMapFilters(filters);
  }, [filters]);

  const query = trpc.restaurants.list.useQuery(
    {
      search: filters.search || undefined,
      open_now: filters.open_now || undefined,
      sort: filters.sort,
      lat: location.lat ?? undefined,
      lng: location.lng ?? undefined,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      limit: 500,
    },
    {}
  );

  const allRestaurants = useMemo(
    () => (query.data?.items ?? []).filter((r) => r.lat && r.lng),
    [query.data]
  );

  const availableColors = useMemo(() => {
    const set = new Set<string>();
    const source = filters.region
      ? allRestaurants.filter((r) => districtToRegion(r.district) === filters.region)
      : allRestaurants;
    for (const r of source)
      for (const c of r.color_tags ?? []) set.add(c);
    return set;
  }, [allRestaurants, filters.region]);

  const districtCounts = useMemo(() => {
    const counts = new Map<string, number>();
    const source = filters.region
      ? allRestaurants.filter((r) => districtToRegion(r.district) === filters.region)
      : allRestaurants;
    for (const r of source)
      if (r.district) counts.set(r.district, (counts.get(r.district) ?? 0) + 1);
    return counts;
  }, [allRestaurants, filters.region]);

  const restaurants = useMemo(() => {
    let result = allRestaurants;
    if (filters.region)
      result = result.filter((r) => districtToRegion(r.district) === filters.region);
    if (filters.districts.length > 0)
      result = result.filter((r) => r.district != null && filters.districts.includes(r.district));
    if (filters.noColor) {
      result = result.filter((r) => (r.color_tags ?? []).length === 0);
    } else {
      if (filters.includeColors.length > 0)
        result = result.filter((r) => (r.color_tags ?? []).some((c) => filters.includeColors.includes(c)));
      if (filters.excludeColors.length > 0)
        result = result.filter((r) => !(r.color_tags ?? []).some((c) => filters.excludeColors.includes(c)));
    }
    return result;
  }, [allRestaurants, filters.region, filters.districts, filters.noColor, filters.includeColors, filters.excludeColors]);

  useEffect(() => {
    if (filters.districts.some((d) => !districtCounts.has(d)))
      setFilters((f) => ({ ...f, districts: f.districts.filter((d) => districtCounts.has(d)) }));
  }, [districtCounts, filters.districts]);

  useEffect(() => {
    setFilters((f) => {
      const nextInclude = f.includeColors.filter((c) => availableColors.has(c));
      const nextExclude = f.excludeColors.filter((c) => availableColors.has(c));
      if (nextInclude.length === f.includeColors.length && nextExclude.length === f.excludeColors.length) return f;
      return { ...f, includeColors: nextInclude, excludeColors: nextExclude };
    });
  }, [availableColors]);

  // Zoom map to bounding box of filtered region; zoom out when region cleared
  const hasColorFilter = filters.noColor || filters.includeColors.length > 0 || filters.excludeColors.length > 0;
  const targetBounds = useMemo(() => {
    const source = filters.region || filters.districts.length > 0 || hasColorFilter
      ? restaurants
      : null; // no region/district/color filter → don't override map position
    if (!source || source.length === 0) return null;
    const lats = source.map((r) => parseFloat(r.lat!));
    const lngs = source.map((r) => parseFloat(r.lng!));
    return {
      north: Math.max(...lats),
      south: Math.min(...lats),
      east: Math.max(...lngs),
      west: Math.min(...lngs),
    };
  }, [filters.region, filters.districts, hasColorFilter, restaurants]);

  // Selecting from the list also pans the map to it — a pin tap is already
  // on screen, so that path just sets selectedId without a pan.
  const selectFromList = useCallback((id: string) => {
    setSelectedId(id);
    const r = restaurants.find((x) => x.id === id);
    if (r?.lat && r?.lng) {
      focusTokenRef.current += 1;
      setFocusRequest({ target: { lat: parseFloat(r.lat), lng: parseFloat(r.lng) }, token: focusTokenRef.current });
    }
  }, [restaurants]);

  if (query.isLoading) {
    return (
      <Skeleton className="w-full" style={{ height: `calc(100dvh - ${HEADER_PX}px)` }} />
    );
  }

  if (query.isError) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
        <div className="w-14 h-14 rounded-full bg-destructive/8 flex items-center justify-center mb-4">
          <TriangleAlert className="w-7 h-7 text-destructive/60" />
        </div>
        <p className="font-medium text-foreground">{t("list_load_error_title")}</p>
        <p className="text-sm mt-1">{t("list_load_error_body")}</p>
        <button onClick={() => query.refetch()} className="mt-4 text-sm text-primary font-medium">
          {t("retry")}
        </button>
      </div>
    );
  }

  if (allRestaurants.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
        <div className="w-14 h-14 rounded-full bg-primary/8 flex items-center justify-center mb-4">
          <UtensilsCrossed className="w-7 h-7 text-primary/60" />
        </div>
        <p className="font-medium text-foreground">{t("no_restaurants_title")}</p>
        <p className="text-sm mt-1">{t("no_restaurants_body")}</p>
      </div>
    );
  }

  return (
    <APIProvider apiKey={apiKey}>
      <div className="flex flex-col" style={{ height: `calc(100dvh - ${HEADER_PX}px)` }}>
        <div className="px-4 pt-1 pb-2 space-y-2 shrink-0">
          <SearchDialog
            value={filters.search}
            onSubmit={(search) => setFilters((f) => ({ ...f, search }))}
            renderTrigger={
              <button
                type="button"
                className={cn(
                  "glass w-full h-10 rounded-full px-3 flex items-center gap-1.5 text-[17px] text-left",
                  filters.search ? "text-foreground" : "text-muted-foreground"
                )}
              />
            }
            triggerContent={
              <>
                <Search className="w-[18px] h-[18px] shrink-0" strokeWidth={2.2} />
                <span className="truncate">{filters.search || t("search_placeholder")}</span>
              </>
            }
          />
          <QuickChips
            filters={filters}
            onChange={setFilters}
            hasLocation={location.lat != null}
            onRequestLocation={location.request}
          />
        </div>

        <div className="relative flex-1 min-h-0">
          <div className="absolute inset-0">
            <RestaurantMap
              restaurants={restaurants}
              selectedId={selectedId}
              onSelect={setSelectedId}
              targetBounds={targetBounds}
              focusRequest={focusRequest}
              onInteractingChange={(interacting) => { if (interacting) setFilterPanelOpen(false); }}
            />
          </div>

          {/* Nearby list: a glass sheet over the lower part of the map */}
          <div className="glass-sheet absolute inset-x-2 bottom-0 h-[56%] rounded-t-[28px] flex flex-col overflow-hidden">
            <div aria-hidden="true" className="mx-auto mt-1.5 h-[5px] w-9 rounded-full bg-[#D3C5A8] shrink-0" />
            <div className="px-5 pt-1.5 pb-1 flex items-baseline justify-between shrink-0">
              <h2 className="text-[20px] font-bold">{t("chip_nearby")}</h2>
              <span className="text-[13px] text-muted-foreground">{restaurants.length}</span>
            </div>
            <div className="flex-1 min-h-0">
              <MapRestaurantList
                restaurants={restaurants as Restaurant[]}
                selectedId={selectedId}
                onSelect={selectFromList}
              />
            </div>
          </div>
        </div>
      </div>

      {filterPanelOpen && (
        <>
          <div
            className="fixed inset-0 z-[55] bg-[#2B1A10]/25"
            onClick={() => setFilterPanelOpen(false)}
            aria-hidden="true"
          />
          <FilterSheet
            panelRef={filterPanelRef}
            filters={filters}
            onChange={setFilters}
            onClose={() => setFilterPanelOpen(false)}
            hasLocation={location.lat != null}
            availableColors={availableColors}
            districtCounts={districtCounts}
          />
        </>
      )}

      <GlassCircleButton
        side="left"
        active={filterPanelOpen}
        aria-label={t("filters_show")}
        aria-pressed={filterPanelOpen}
        onClick={() => setFilterPanelOpen((v) => !v)}
      >
        <SlidersHorizontal className="w-5 h-5" />
      </GlassCircleButton>

      <ImportDialog
        iconOnly
        renderTrigger={<GlassCircleButton side="right" variant="primary" aria-label={t("add_restaurant")} />}
      />
    </APIProvider>
  );
}
