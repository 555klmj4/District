"use client";
import { useState, useMemo, useRef, useCallback, useEffect } from "react";
import { APIProvider } from "@vis.gl/react-google-maps";
import { SlidersHorizontal, TriangleAlert, UtensilsCrossed, Search, ChevronLeft, X } from "lucide-react";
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
import { districtToRegion, districtZh, REGION_COLORS, type Region } from "@/lib/district-zh";
import { MapAreaBar } from "./MapAreaBar";
import { QuickAccessStack } from "@/components/layout/QuickAccessStack";
import { areaCounts } from "@/lib/colorFilter";
import { getPersistedMapFilters, setPersistedMapFilters } from "@/lib/mapFilters";
import { useSafeAreaTop } from "@/lib/useSafeAreaTop";
import type { Restaurant } from "@/shared/types/restaurant";

// What covers the bottom of the map: the list sheet (h-[56%]), or the
// bottom buttons (58px + offset) plus the colour and area bars and gaps.
const SHEET_INSET = { fraction: 0.56 };
const BAR_INSET = { px: 186 };
// Collapsed list: just the grabber and header, above the bottom buttons.
const SHEET_COLLAPSED_HEIGHT = "calc(134px + env(safe-area-inset-bottom, 0px))";
const SHEET_SWIPE_PX = 50;

interface MapViewProps {
  apiKey: string;
}

// Map gets the smaller share so the restaurant list below it has room to be
// useful; tune here if the split feels off in practice.

export function MapView({ apiKey }: MapViewProps) {
  // PageShell header = h-11 (44px) content + top safe-area inset
  // PageShell header = h-14 (56px) + top safe-area inset
  const HEADER_PX = 56 + useSafeAreaTop();
  const { t, lang } = useTranslation();
  const zh = lang === "zh-TW";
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
  const targetBounds = useMemo(() => {
    // Always fit what's shown: all pins on the full map, then the region,
    // then the district, so stepping back out zooms back out too.
    const source = restaurants;
    if (source.length === 0) return null;
    const lats = source.map((r) => parseFloat(r.lat!));
    const lngs = source.map((r) => parseFloat(r.lng!));
    return {
      north: Math.max(...lats),
      south: Math.min(...lats),
      east: Math.max(...lngs),
      west: Math.min(...lngs),
    };
  }, [restaurants]);

  // Drill-down: full map → region → district(s) → list.
  const listOpen = filters.districts.length > 0;
  // Swipe the list's header down to tuck it away, up to bring it back.
  const [sheetCollapsed, setSheetCollapsed] = useState(false);
  const [sheetDragY, setSheetDragY] = useState<number | null>(null);
  const sheetDragStart = useRef(0);
  const sheetDragDy = useRef(0);
  const districtsKey = filters.districts.join("|");
  useEffect(() => {
    // A new district always opens the list fully.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSheetCollapsed(false);
  }, [districtsKey]);
  const sheetHandlers = {
    onTouchStart: (e: React.TouchEvent) => {
      sheetDragStart.current = e.touches[0]!.clientY;
      sheetDragDy.current = 0;
      setSheetDragY(0);
    },
    onTouchMove: (e: React.TouchEvent) => {
      const raw = e.touches[0]!.clientY - sheetDragStart.current;
      const dy = sheetCollapsed ? Math.min(0, raw) : Math.max(0, raw);
      sheetDragDy.current = dy;
      setSheetDragY(dy);
    },
    onTouchEnd: () => {
      const dy = sheetDragDy.current;
      if (!sheetCollapsed && dy > SHEET_SWIPE_PX) setSheetCollapsed(true);
      else if (sheetCollapsed && dy < -SHEET_SWIPE_PX) setSheetCollapsed(false);
      setSheetDragY(null);
    },
  };
  const barCounts = useMemo(
    () => areaCounts(allRestaurants, filters, filters.region),
    [allRestaurants, filters]
  );
  const pickRegion = useCallback((region: Region | null) => {
    setSelectedId(null);
    setFilters((f) => ({ ...f, region: region ?? "", districts: [] }));
  }, []);
  const pickDistrict = useCallback((district: string) => {
    setFilters((f) => ({ ...f, districts: [district] }));
  }, []);
  // A pin tap jumps straight to that restaurant's district and opens the list.
  const selectFromPin = useCallback((id: string | null) => {
    setSelectedId(id);
    if (!id) return;
    const r = allRestaurants.find((x) => x.id === id);
    const region = districtToRegion(r?.district);
    if (r?.district && region) {
      setFilters((f) =>
        f.region === region && f.districts.includes(r.district!) ? f : { ...f, region, districts: [r.district!] }
      );
      // Show the list (it scrolls to the selected row) even if it was tucked away.
      setSheetCollapsed(false);
    }
    // Centre the pin in the visible map above the list.
    if (r?.lat && r?.lng) {
      focusTokenRef.current += 1;
      setFocusRequest({ target: { lat: parseFloat(r.lat), lng: parseFloat(r.lng) }, token: focusTokenRef.current });
    }
  }, [allRestaurants]);
  const listTitle =
    filters.districts.length === 1
      ? (zh ? districtZh(filters.districts[0]) ?? filters.districts[0]! : filters.districts[0]!)
      : t("map_districts_count").replace("{n}", String(filters.districts.length));
  const listTitleClass = filters.region ? REGION_COLORS[filters.region as Region]?.text ?? "" : "";


  // First tap on a list row: select it and centre its pin above the list.
  // (Tapping the selected row again opens it; see RestaurantCard.)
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
                  "glass w-full h-10 rounded-full px-3 flex items-center gap-1.5 text-base text-left",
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
        </div>

        <div className="relative flex-1 min-h-0">
          <div className="absolute inset-0">
            <RestaurantMap
              restaurants={restaurants}
              selectedId={selectedId}
              onSelect={selectFromPin}
              targetBounds={targetBounds}
              focusRequest={focusRequest}
              onInteractingChange={(interacting) => { if (interacting) setFilterPanelOpen(false); }}
              bottomInset={listOpen && !sheetCollapsed ? SHEET_INSET : BAR_INSET}
            />
          </div>

          {/* District list: slides up once a district is picked */}
          {listOpen && (
          <div
            className={cn(
              "glass-sheet absolute inset-x-2 bottom-0 rounded-t-[28px] flex flex-col overflow-hidden motion-safe:animate-[sheet-up_200ms_ease-out]",
              !sheetDragY && "motion-safe:transition-[height] motion-safe:duration-200"
            )}
            style={{
              height: sheetCollapsed ? SHEET_COLLAPSED_HEIGHT : "56%",
              transform: sheetDragY ? `translateY(${sheetDragY}px)` : undefined,
            }}
          >
            <div {...sheetHandlers} className="shrink-0 touch-none">
            <button
              type="button"
              onClick={() => setSheetCollapsed((c) => !c)}
              aria-label={sheetCollapsed ? t("map_list_show") : t("map_list_hide")}
              aria-expanded={!sheetCollapsed}
              className="block w-full pt-1.5 pb-1"
            >
              <span aria-hidden="true" className="block mx-auto h-[5px] w-9 rounded-full bg-[#D3C5A8]" />
            </button>
            <div className="pl-2 pr-3 pb-1 flex items-center gap-1">
              <button
                type="button"
                onClick={() => { setSelectedId(null); setFilters((f) => ({ ...f, districts: [] })); }}
                aria-label={t("back")}
                className="w-10 h-10 rounded-full flex items-center justify-center text-primary"
              >
                <ChevronLeft className="w-6 h-6" strokeWidth={2.4} />
              </button>
              <h2 className={cn("flex-1 truncate text-lg font-bold", listTitleClass)}>
                {listTitle} <span className="text-sm font-medium text-muted-foreground">· {restaurants.length}</span>
              </h2>
              <button
                type="button"
                onClick={() => pickRegion(null)}
                aria-label={t("map_all_regions")}
                className="glass w-9 h-9 rounded-full flex items-center justify-center text-muted-foreground"
              >
                <X className="w-4 h-4" strokeWidth={2.4} />
              </button>
            </div>
            </div>
            <div className={cn("flex-1 min-h-0", sheetCollapsed && "invisible")}>
              <MapRestaurantList
                restaurants={restaurants as Restaurant[]}
                selectedId={selectedId}
                onSelect={selectFromList}
              />
            </div>
          </div>
          )}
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

      {!listOpen && (
        <QuickAccessStack>
          <QuickChips filters={filters} onChange={setFilters} availableColors={availableColors} variant="capsule" />
          <MapAreaBar
            region={(filters.region || null) as Region | null}
            regionCounts={barCounts.regions}
            districtCounts={barCounts.districts}
            onPickRegion={pickRegion}
            onPickDistrict={pickDistrict}
          />
        </QuickAccessStack>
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
