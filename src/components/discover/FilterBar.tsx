"use client";
import { useMemo, useState, type Ref } from "react";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { TAG_COLORS } from "@/lib/colors";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import { REGIONS, REGION_ZH, REGION_LABEL, REGION_COLORS, districtZh, type Region } from "@/lib/district-zh";
import { IosSwitch } from "@/components/layout/IosSwitch";

interface FilterState {
  search: string;
  region: string;
  districts: string[];
  includeColors: string[];
  excludeColors: string[];
  noColor: boolean;
  open_now: boolean;
  sort: "newest" | "rating" | "distance" | "name";
}

export function defaultFilterState(): FilterState {
  return {
    search: "",
    region: "",
    districts: [],
    includeColors: [],
    excludeColors: [],
    noColor: false,
    open_now: false,
    sort: "name",
  };
}

interface FilterSheetProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  onClose: () => void;
  hasLocation: boolean;
  availableColors: Set<string>;
  // Districts in the selected region (all regions when none), with counts.
  districtCounts: Map<string, number>;
  panelRef?: Ref<HTMLDivElement>;
}

// Cycles a colour swatch neutral -> include -> exclude -> neutral.
function cycleColorFilter(filters: FilterState, id: string): FilterState {
  if (filters.includeColors.includes(id)) {
    return {
      ...filters,
      includeColors: filters.includeColors.filter((c) => c !== id),
      excludeColors: [...filters.excludeColors, id],
    };
  }
  if (filters.excludeColors.includes(id)) {
    return { ...filters, excludeColors: filters.excludeColors.filter((c) => c !== id) };
  }
  return { ...filters, noColor: false, includeColors: [...filters.includeColors, id] };
}

function SectionLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("px-4 pb-1.5 pt-4 text-xs uppercase text-muted-foreground", className)}>{children}</div>;
}

export function FilterSheet({ filters, onChange, onClose, hasLocation, availableColors, districtCounts, panelRef }: FilterSheetProps) {
  const { t, lang } = useTranslation();
  const zh = lang === "zh-TW";
  const [view, setView] = useState<"main" | "region" | "district">("main");

  const regionLabel = (r: string) => (r ? (zh ? REGION_ZH[r as Region] : REGION_LABEL[r as Region]) : t("filter_all_regions"));
  const regionText = (r: string) => (r ? REGION_COLORS[r as Region].text : "text-muted-foreground");
  const districtLabel = (d: string) => (zh ? districtZh(d) ?? d : d);

  const sortOptions = [
    { value: "newest" as const, label: t("sort_newest") },
    { value: "rating" as const, label: t("sort_rating") },
    ...(hasLocation ? [{ value: "distance" as const, label: t("sort_distance") }] : []),
    { value: "name" as const, label: t("sort_name") },
  ];

  const visibleColors = useMemo(() => TAG_COLORS.filter((c) => availableColors.has(c.id)), [availableColors]);
  const sortedDistricts = useMemo(() => [...districtCounts.keys()].sort((a, b) => a.localeCompare(b)), [districtCounts]);

  const districtSummary =
    filters.districts.length === 0
      ? t("filter_all_districts")
      : filters.districts.length <= 2
        ? filters.districts.map(districtLabel).join(zh ? "、" : ", ")
        : `${filters.districts.length} ${t("filter_districts_count")}`;

  const toggleDistrict = (d: string) =>
    onChange({
      ...filters,
      districts: filters.districts.includes(d) ? filters.districts.filter((x) => x !== d) : [...filters.districts, d],
    });

  const rowBase = "w-full min-h-11 px-4 flex items-center gap-2 text-left text-base";

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={t("filters_title")}
      className="glass-sheet fixed left-2 right-2 z-[60] rounded-[34px] max-h-[82dvh] overflow-y-auto overscroll-contain"
      style={{ bottom: "calc(0.5rem + env(safe-area-inset-bottom, 0px))" }}
    >
      <div aria-hidden="true" className="mx-auto mt-1.5 h-[5px] w-9 rounded-full bg-[#D3C5A8]" />
      <div className="h-[60px] px-3 grid grid-cols-[auto_1fr_auto] items-center gap-2">
        {view === "main" ? (
          <button
            type="button"
            onClick={() => onChange({ ...defaultFilterState(), search: filters.search })}
            className="glass h-11 px-4 rounded-full text-base"
          >
            {t("filter_reset")}
          </button>
        ) : (
          <button type="button" onClick={() => setView("main")} aria-label={t("back")} className="glass w-11 h-11 rounded-full flex items-center justify-center">
            <ChevronLeft className="w-5 h-5" strokeWidth={2.6} />
          </button>
        )}
        <h2 className="text-center text-base font-semibold">
          {view === "main" ? t("filters_title") : view === "region" ? t("filter_region") : t("filter_district")}
        </h2>
        <button
          type="button"
          onClick={view === "main" ? onClose : () => setView("main")}
          aria-label={t("filter_done")}
          className="glass-primary w-11 h-11 rounded-full flex items-center justify-center justify-self-end"
        >
          <Check className="w-5 h-5" strokeWidth={3} />
        </button>
      </div>

      <div className="px-4 pb-6">
        {view === "main" && (
          <>
            <SectionLabel className="pt-2">{t("filter_area")}</SectionLabel>
            <div className="rounded-xl bg-card overflow-hidden divide-y divide-border">
              <button type="button" onClick={() => setView("region")} className={rowBase}>
                <span className="flex-1">{t("filter_region")}</span>
                <span className={cn("font-semibold", regionText(filters.region))}>{regionLabel(filters.region)}</span>
                <ChevronRight className="w-4 h-4 text-[#C4B396]" strokeWidth={2.4} />
              </button>
              <button type="button" onClick={() => setView("district")} className={rowBase}>
                <span className="flex-1 shrink-0">{t("filter_district")}</span>
                <span
                  className={cn(
                    "truncate max-w-[60%]",
                    filters.districts.length ? cn("font-semibold", regionText(filters.region)) : "text-muted-foreground"
                  )}
                >
                  {districtSummary}
                </span>
                <ChevronRight className="w-4 h-4 shrink-0 text-[#C4B396]" strokeWidth={2.4} />
              </button>
            </div>
            <p className="px-4 pt-1.5 text-xs leading-[18px] text-muted-foreground">{t("filter_area_hint")}</p>

            <div className="mt-4 rounded-xl bg-card overflow-hidden">
              <label className={rowBase}>
                <span className="flex-1">{t("open_now")}</span>
                <IosSwitch label={t("open_now")} checked={filters.open_now} onChange={(on) => onChange({ ...filters, open_now: on })} />
              </label>
            </div>

            <SectionLabel>{t("filter_sort_by")}</SectionLabel>
            <div role="radiogroup" aria-label={t("filter_sort_by")} className="rounded-xl bg-card overflow-hidden divide-y divide-border">
              {sortOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={filters.sort === opt.value}
                  onClick={() => onChange({ ...filters, sort: opt.value })}
                  className={rowBase}
                >
                  <span className="flex-1">{opt.label}</span>
                  {filters.sort === opt.value && <Check className="w-4 h-4 text-primary" strokeWidth={3} />}
                </button>
              ))}
            </div>

            {visibleColors.length > 0 && (
              <>
                <SectionLabel>{t("filter_colour_tags")}</SectionLabel>
                <div className="rounded-xl bg-card px-3.5 py-3 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !filters.noColor;
                      onChange({ ...filters, noColor: next, ...(next ? { includeColors: [], excludeColors: [] } : {}) });
                    }}
                    aria-label={t("filter_no_color")}
                    aria-pressed={filters.noColor}
                    className={cn(
                      "w-8 h-8 rounded-full border-[1.5px] border-dashed border-[#BFAF9F]",
                      filters.noColor && "ring-2 ring-offset-2 ring-offset-card ring-foreground/60"
                    )}
                  />
                  {visibleColors.map((color) => {
                    const include = filters.includeColors.includes(color.id);
                    const exclude = filters.excludeColors.includes(color.id);
                    return (
                      <button
                        key={color.id}
                        type="button"
                        onClick={() => onChange(cycleColorFilter(filters, color.id))}
                        aria-label={color.id}
                        aria-pressed={exclude ? "mixed" : include}
                        className="w-8 h-8 rounded-full flex items-center justify-center"
                        style={{
                          backgroundColor: color.hex,
                          boxShadow: include || exclude ? `0 0 0 2px var(--card), 0 0 0 4px ${exclude ? "#B3261E" : color.hex}` : undefined,
                        }}
                      >
                        {include && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3.5} />}
                        {exclude && <X className="w-3.5 h-3.5 text-white" strokeWidth={3.5} />}
                      </button>
                    );
                  })}
                </div>
                <p className="px-4 pt-1.5 text-xs leading-[18px] text-muted-foreground">{t("filter_colour_hint")}</p>
              </>
            )}
          </>
        )}

        {view === "region" && (
          <div role="radiogroup" aria-label={t("filter_region")} className="mt-2 rounded-xl bg-card overflow-hidden divide-y divide-border">
            {["", ...REGIONS].map((r) => (
              <button
                key={r || "all"}
                type="button"
                role="radio"
                aria-checked={filters.region === r}
                onClick={() => {
                  onChange({ ...filters, region: r, districts: [] });
                  setView("main");
                }}
                className={rowBase}
              >
                <span className={cn("flex-1", r && cn("font-semibold", regionText(r)))}>{regionLabel(r)}</span>
                {filters.region === r && <Check className="w-4 h-4 text-primary" strokeWidth={3} />}
              </button>
            ))}
          </div>
        )}

        {view === "district" && (
          <>
            <div className="mt-2 rounded-xl bg-card overflow-hidden">
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={filters.districts.length === 0}
                onClick={() => onChange({ ...filters, districts: [] })}
                className={rowBase}
              >
                <span className="flex-1">
                  {filters.region ? `${t("filter_all_of")} ${regionLabel(filters.region)}` : t("filter_all_districts")}
                </span>
                {filters.districts.length === 0 && <Check className="w-4 h-4 text-primary" strokeWidth={3} />}
              </button>
            </div>
            <div className={cn("px-4 pb-1.5 pt-5 flex justify-between text-xs", filters.region ? regionText(filters.region) : "text-muted-foreground")}>
              <span className="font-bold uppercase tracking-[0.3px]">
                {filters.region ? regionLabel(filters.region) : t("filter_all_regions")}
              </span>
              {filters.districts.length > 0 && (
                <span className="text-muted-foreground">
                  {filters.districts.length} {t("filter_selected")}
                </span>
              )}
            </div>
            <div className="rounded-xl bg-card overflow-hidden divide-y divide-border">
              {sortedDistricts.map((d) => {
                const on = filters.districts.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={on}
                    onClick={() => toggleDistrict(d)}
                    className={rowBase}
                  >
                    <span className="flex-1">{districtLabel(d)}</span>
                    <span className="text-sm text-muted-foreground">{districtCounts.get(d)}</span>
                    <span className="w-5 flex justify-end">{on && <Check className="w-4 h-4 text-primary" strokeWidth={3} />}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export type { FilterState };
