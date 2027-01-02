"use client";
import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { SlidersHorizontal, UtensilsCrossed, TriangleAlert, Search } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { RestaurantCard } from "@/components/restaurant/RestaurantCard";
import { FilterSheet, defaultFilterState, type FilterState } from "./FilterBar";
import { SearchDialog } from "./SearchDialog";
import { QuickChips } from "./QuickChips";
import { LocationPrompt } from "./LocationPrompt";
import { GlassCircleButton } from "@/components/layout/GlassCircleButton";
import { ImportDialog } from "@/components/bookmark/ImportDialog";
import { useLocation } from "@/client/hooks/useLocation";
import { useCloseOnScrollGesture } from "@/client/hooks/useCloseOnScrollGesture";
import { trpc } from "@/client/trpc";
import { useTranslation } from "@/lib/i18n";
import { districtLabelZh, districtToRegion, REGION_COLORS, type Region } from "@/lib/district-zh";
import { MapAreaBar } from "@/components/map/MapAreaBar";
import { areaCounts, matchesColorFilter, pruneColors } from "@/lib/colorFilter";
import { QuickAccessStack, QUICK_ACCESS_HEIGHT_PX } from "@/components/layout/QuickAccessStack";
import { getPersistedFilters, setPersistedFilters } from "@/lib/discoverFilters";
import { useSafeAreaTop } from "@/lib/useSafeAreaTop";
import { useHideOnScroll } from "@/client/hooks/useHideOnScroll";
import { cn } from "@/lib/utils";
import type { Restaurant } from "@/shared/types/restaurant";

// Max number of stacked district labels shown in the pinned header bar
const MAX_PINNED_HEADERS = 4;

// Placeholder height used by content-visibility while a district's cards are
// off-screen and unrendered — only affects scroll-position math before that
// section is first visited; self-corrects to the real height once painted.
const ESTIMATED_ROW_HEIGHT_PX = 76;

export function DiscoverFeed() {
  // PageShell header = h-14 (56px) content + top safe-area inset
  // The header slides away while scrolling down (same signal as PageShell),
  // so sticky overlays follow it up to the safe area.
  const safeTop = useSafeAreaTop();
  const headerHidden = useHideOnScroll();
  const HEADER_PX = (headerHidden ? 0 : 56) + safeTop;
  const [filters, setFilters] = useState<FilterState>(() => getPersistedFilters() ?? defaultFilterState());

  useEffect(() => {
    setPersistedFilters(filters);
  }, [filters]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const locationUpgradedRef = useRef(false);
  const [showLocationPrompt, setShowLocationPrompt] = useState(true);
  const { t, lang } = useTranslation();
  const zh = lang === "zh-TW";
  const location = useLocation();

  useEffect(() => {
    if (location.lat != null && !locationUpgradedRef.current) {
      locationUpgradedRef.current = true;
      setFilters((f) => f.sort === "newest" ? { ...f, sort: "distance" } : f);
    }
  }, [location.lat]);

  // --- data ---
  const query = trpc.restaurants.list.useQuery(
    {
      search:   filters.search || undefined,
      open_now: filters.open_now || undefined,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      sort:     filters.sort,
      lat:      location.lat ?? undefined,
      lng:      location.lng ?? undefined,
      limit:    500,
    },
    { staleTime: 5 * 60_000 }
  );

  const allRestaurants = query.data?.items ?? [];

  const backfill = trpc.ingestion.backfillCuisineCategories.useMutation();
  useEffect(() => {
    const needsBackfill = allRestaurants.some((r) => !r.cuisine_category);
    if (needsBackfill && !backfill.isPending)
      backfill.mutate(undefined, { onSuccess: () => void query.refetch() });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allRestaurants.length]);

  const dishBackfill = trpc.ingestion.backfillSignatureDishes.useMutation();
  useEffect(() => {
    const needsDishBackfill = allRestaurants.some(
      (r) => (!r.signature_dishes || r.signature_dishes.length === 0) && r.google_place_id
    );
    if (needsDishBackfill && !dishBackfill.isPending)
      dishBackfill.mutate(undefined, { onSuccess: () => void query.refetch() });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allRestaurants.length]);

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

  const barCounts = useMemo(
    () => areaCounts(allRestaurants, filters, filters.region),
    [allRestaurants, filters]
  );

  const restaurants = useMemo(() => {
    let result = allRestaurants;
    if (filters.region)
      result = result.filter((r) => districtToRegion(r.district) === filters.region);
    if (filters.districts.length > 0)
      result = result.filter((r) => r.district != null && filters.districts.includes(r.district));
    return result.filter((r) => matchesColorFilter(r.color_tags, filters));
  }, [allRestaurants, filters]);

  const starredRestaurants = useMemo(
    () => restaurants.filter((r) => r.is_starred),
    [restaurants]
  );

  const groupedRestaurants = useMemo(() => {
    const groups = new Map<string, typeof restaurants>();
    for (const r of restaurants) {
      const key = r.district ?? "Other";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(r);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [restaurants]);

  useEffect(() => {
    setFilters((f) => pruneColors(f, availableColors));
  }, [availableColors]);

  useEffect(() => {
    if (filters.districts.some((d) => !districtCounts.has(d)))
      setFilters((f) => ({ ...f, districts: f.districts.filter((d) => districtCounts.has(d)) }));
  }, [districtCounts, filters.districts]);

  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const filterPanelRef = useRef<HTMLDivElement>(null);
  const closeFilterPanel = useCallback(() => setFilterPanelOpen(false), []);
  useCloseOnScrollGesture(filterPanelOpen, filterPanelRef, closeFilterPanel);

  // --- pinned district bar ---
  // position:fixed means getBoundingClientRect() on section elements is always
  // stable — no layout feedback loop.

  const sectionElsRef  = useRef<(HTMLElement | null)[]>([]);
  const headerElsRef   = useRef<(HTMLElement | null)[]>([]);

  const [pinnedCount, setPinnedCount] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const updatePinnedCount = useCallback(() => {
    const base = HEADER_PX;
    let count = 0;
    const heights: number[] = [];
    for (const headerEl of headerElsRef.current) {
      if (!headerEl) break;
      const rect = headerEl.getBoundingClientRect();
      // Sum the *real* heights of the last MAX_PINNED_HEADERS confirmed headers
      // (not an assumed uniform height) — this is exactly the overlay's actual
      // rendered bottom edge, so a header only counts as pinned once its own
      // bottom has fully crossed behind it (never partially visible below it).
      const stackHeight = heights.slice(-MAX_PINNED_HEADERS).reduce((sum, h) => sum + h, 0);
      if (rect.bottom <= base + stackHeight) {
        count++;
        heights.push(rect.height);
      } else break;
    }
    setPinnedCount((prev) => (prev === count ? prev : count));

    // Active section = first one (by its *whole* section, not just its
    // header) that hasn't fully scrolled past the overlay yet — i.e. still
    // has content visible on screen. This can differ from `count - 1`: a
    // short section's header can fully pass the overlay while its cards have
    // also already scrolled away, so deriving "active" from the header-only
    // pin count can point at a section no longer on screen at all.
    const overlayBottom = base + heights.slice(-MAX_PINNED_HEADERS).reduce((sum, h) => sum + h, 0);
    let active = 0;
    for (let i = 0; i < sectionElsRef.current.length; i++) {
      const sectionEl = sectionElsRef.current[i];
      if (!sectionEl) break;
      active = i;
      if (sectionEl.getBoundingClientRect().bottom > overlayBottom) break;
    }
    setActiveIndex((prev) => (prev === active ? prev : active));
  }, [HEADER_PX]);

  useEffect(() => {
    sectionElsRef.current = sectionElsRef.current.slice(0, groupedRestaurants.length);
    headerElsRef.current = headerElsRef.current.slice(0, groupedRestaurants.length);
    updatePinnedCount();
  }, [groupedRestaurants, updatePinnedCount]);

  useEffect(() => {
    let rafId: number;
    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updatePinnedCount);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(rafId); };
  }, [updatePinnedCount]);

  const scrollToSection = useCallback((index: number) => {
    const el = sectionElsRef.current[index];
    if (!el) return;
    const base = HEADER_PX;
    const start = Math.max(0, index - MAX_PINNED_HEADERS);
    let stackHeight = 0;
    for (let i = start; i < index; i++) {
      stackHeight += headerElsRef.current[i]?.getBoundingClientRect().height ?? 0;
    }
    const top = el.getBoundingClientRect().top + window.scrollY - base - stackHeight;
    window.scrollTo({ top, behavior: "smooth" });
  }, [HEADER_PX]);

  return (
    <div>
      {/* Loading bar — fixed just below the top header */}
      {query.isLoading && (
        <div
          className="fixed left-0 right-0 z-40 h-0.5 overflow-hidden bg-border"
          style={{ top: HEADER_PX, transition: "top 200ms" }}
        >
          <div className="loading-bar h-full w-1/3 bg-primary" />
        </div>
      )}

      {/* Pinned district bar — fixed below the top header + pinned-restaurants bar */}
      {pinnedCount > 0 && (() => {
        const start = Math.max(0, pinnedCount - MAX_PINNED_HEADERS);
        const sliced = groupedRestaurants.slice(start, pinnedCount);
        return (
          <div
            className="fixed left-0 right-0 z-20 bg-transparent"
            style={{ top: HEADER_PX, transition: "top 200ms" }}
          >
            {sliced.map(([district, items], i) => {
              const idx = start + i;
              const isActive = idx === activeIndex;
              const region = districtToRegion(district);
              const textClass = region ? REGION_COLORS[region].text : "text-foreground";
              return (
                <button
                  key={district}
                  type="button"
                  onClick={() => scrollToSection(idx)}
                  className={cn(
                    "relative w-full text-left px-8 pt-2 pb-1.5 flex items-center gap-2 bg-background/90 backdrop-blur-xl",
                    i === sliced.length - 1 && "border-b border-border"
                  )}
                >
                  <span className={cn("relative text-sm uppercase tracking-[0.3px]", isActive ? "font-bold" : "font-semibold", textClass)}>
                    {zh ? districtLabelZh(district, items) : district}
                  </span>
                </button>
              );
            })}
          </div>
        );
      })()}

      <div className="px-4 pt-1 pb-2 space-y-2">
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

      {query.isLoading ? (
        <div className="px-4 space-y-3 pt-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-14 rounded-xl" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : restaurants.length === 0 && allRestaurants.length > 0 ? (
        <NoMatches onClear={() => setFilters((f) => ({ ...defaultFilterState(), sort: f.sort }))} />
      ) : restaurants.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="pb-4">
          {starredRestaurants.length > 0 && (
            <section className="px-4 pt-3">
              <h2 className="px-4 pb-1.5 text-xs font-semibold uppercase text-muted-foreground">
                {t("starred_section_title")}
              </h2>
              <div className="rounded-xl overflow-hidden bg-card divide-y divide-border">
                {starredRestaurants.map((r) => (
                  <RestaurantCard
                    key={r.id}
                    restaurant={r as Restaurant}
                    isSelected={selectedId === r.id}
                    onSelect={setSelectedId}
                    navigateOnClick
                  />
                ))}
              </div>
            </section>
          )}
          {groupedRestaurants.map(([district, items], index) => {
            const region = districtToRegion(district);
            const textClass = region ? REGION_COLORS[region].text : "text-foreground";
            return (
              <section
                key={district}
                ref={(el) => { sectionElsRef.current[index] = el; }}
                className="px-4"
              >
                <div
                  ref={(el) => { headerElsRef.current[index] = el; }}
                  className="px-4 pt-5 pb-1.5 flex items-baseline gap-2"
                >
                  <h2 className={cn("text-sm font-bold uppercase tracking-[0.3px]", textClass)}>
                    {zh ? districtLabelZh(district, items) : district}
                  </h2>
                  <span className="text-xs text-muted-foreground">{items.length}</span>
                </div>
                <div
                  className="rounded-xl overflow-hidden bg-card divide-y divide-border"
                  style={{
                    contentVisibility: "auto",
                    containIntrinsicSize: `0 ${items.length * ESTIMATED_ROW_HEIGHT_PX}px`,
                  }}
                >
                  {items.map((r) => (
                    <RestaurantCard
                      key={r.id}
                      restaurant={r as Restaurant}
                      isSelected={selectedId === r.id}
                      onSelect={setSelectedId}
                      navigateOnClick
                      showDistrict={false}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {showLocationPrompt && !location.lat && location.granted === null && (
        <LocationPrompt
          onRequest={() => {
            setShowLocationPrompt(false);
            location.request();
          }}
        />
      )}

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

      {/* Colour and area quick access, stacked just above the bottom buttons
          so they're within thumb reach anywhere in the list. Hide with them. */}
      <QuickAccessStack hidden={headerHidden}>
        <QuickChips filters={filters} onChange={setFilters} availableColors={availableColors} variant="capsule" />
        <MapAreaBar
          region={(filters.region || null) as Region | null}
          regionCounts={barCounts.regions}
          hasRestaurants={allRestaurants.length > 0}
          districtCounts={barCounts.districts}
          onPickRegion={(region) => setFilters((f) => ({ ...f, region: region ?? "", districts: [] }))}
          onPickDistrict={(district) => setFilters((f) => ({ ...f, districts: [district] }))}
          selectedDistricts={filters.districts}
          onClearDistrict={(district) => setFilters((f) => ({ ...f, districts: f.districts.filter((d) => d !== district) }))}
        />
      </QuickAccessStack>
      <div aria-hidden="true" style={{ height: QUICK_ACCESS_HEIGHT_PX + 12 }} />

      <ImportDialog
        iconOnly
        renderTrigger={<GlassCircleButton side="right" variant="primary" aria-label={t("add_restaurant")} />}
      />
    </div>
  );
}

function EmptyState() {
  const { t } = useTranslation();
  return (
    <div className="text-center py-16 text-muted-foreground">
      <div className="w-14 h-14 rounded-full bg-primary/8 flex items-center justify-center mx-auto mb-4">
        <UtensilsCrossed className="w-7 h-7 text-primary/60" />
      </div>
      <p className="font-medium text-foreground">{t("no_restaurants_title")}</p>
      <p className="text-sm mt-1">{t("no_restaurants_body")}</p>
    </div>
  );
}

// Restaurants exist but the current filters hide them all.
function NoMatches({ onClear }: { onClear: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="text-center py-16 text-muted-foreground">
      <div className="w-14 h-14 rounded-full bg-primary/8 flex items-center justify-center mx-auto mb-4">
        <Search className="w-7 h-7 text-primary/60" />
      </div>
      <p className="font-medium text-foreground">{t("no_matches_title")}</p>
      <p className="text-sm mt-1">{t("no_matches_body")}</p>
      <button
        type="button"
        onClick={onClear}
        className="mt-4 h-9 px-4 rounded-full glass text-sm font-semibold text-primary"
      >
        {t("clear_filters")}
      </button>
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="text-center py-16 text-muted-foreground">
      <div className="w-14 h-14 rounded-full bg-destructive/8 flex items-center justify-center mx-auto mb-4">
        <TriangleAlert className="w-7 h-7 text-destructive/60" />
      </div>
      <p className="font-medium text-foreground">{t("list_load_error_title")}</p>
      <p className="text-sm mt-1">{t("list_load_error_body")}</p>
      <button onClick={onRetry} className="mt-4 text-sm text-primary font-medium">
        {t("retry")}
      </button>
    </div>
  );
}
