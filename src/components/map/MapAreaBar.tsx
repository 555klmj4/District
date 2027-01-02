"use client";
import { ChevronLeft, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import { REGIONS, REGION_COLORS, districtZh, regionLabel, type Region } from "@/lib/district-zh";

interface MapAreaBarProps {
  region: Region | null;
  regionCounts: Map<Region, number>;
  districtCounts: Map<string, number>;
  onPickRegion: (region: Region | null) => void;
  onPickDistrict: (district: string) => void;
  // Discover: districts currently filtered, shown solid with a ✕ to clear.
  selectedDistricts?: string[];
  onClearDistrict?: (district: string) => void;
  // Whether any restaurants are saved (so all-zero counts mean "no match").
  hasRestaurants?: boolean;
}

// Glass capsule for the region → district drill-down, used by Map and
// Discover (placed by QuickAccessStack): regions first, then the chosen
// region's districts with ‹ back to all regions.
export function MapAreaBar({
  region,
  regionCounts,
  districtCounts,
  onPickRegion,
  onPickDistrict,
  selectedDistricts = [],
  onClearDistrict,
  hasRestaurants = false,
}: MapAreaBarProps) {
  const { t, lang } = useTranslation();
  const zh = lang === "zh-TW";
  const districts = Array.from(districtCounts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  return (
    <div
      role="group"
      aria-label={t("map_pick_area")}
      className="glass rounded-full p-1.5 flex items-center gap-1.5 max-w-full pointer-events-auto"
    >
      {region ? (
        <>
          {/* ‹ stays put; only the districts scroll sideways. */}
          <button
            type="button"
            onClick={() => onPickRegion(null)}
            aria-label={t("map_all_regions")}
            className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center text-primary bg-white/60"
          >
            <ChevronLeft className="w-5 h-5" strokeWidth={2.4} />
          </button>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 rounded-full">
          {districts.length === 0 && (
            // Nothing in this region fits the colour filter: still name the region.
            <span className={cn("h-9 px-3.5 rounded-full shrink-0 whitespace-nowrap text-sm font-semibold flex items-center gap-1.5 bg-white/60", REGION_COLORS[region].text)}>
              {regionLabel(region, zh)}
              <span className="text-xs font-medium tabular-nums text-muted-foreground">0</span>
            </span>
          )}
          {districts.map(([d, n]) => {
            const selected = selectedDistricts.includes(d);
            const label = zh ? districtZh(d) ?? d : d;
            return (
              <button
                key={d}
                type="button"
                aria-pressed={selected}
                onClick={() => (selected && onClearDistrict ? onClearDistrict(d) : onPickDistrict(d))}
                aria-label={selected ? `${label}, ${t("clear")}` : undefined}
                className={cn(
                  "h-9 px-3.5 rounded-full shrink-0 whitespace-nowrap text-sm font-semibold flex items-center gap-1.5",
                  selected ? REGION_COLORS[region].active : "bg-white/60"
                )}
              >
                <span className={selected ? undefined : REGION_COLORS[region].text}>{label}</span>
                <span className={cn("text-xs font-medium tabular-nums", selected ? "opacity-80" : "text-muted-foreground")}>{n}</span>
                {selected && <X className="w-3.5 h-3.5 -mr-1" strokeWidth={2.6} aria-hidden="true" />}
              </button>
            );
          })}
          </div>
        </>
      ) : (
        // Regions with matches; if the colour filter leaves none, all of them
        // greyed out at 0 rather than an empty capsule.
        (hasRestaurants && !REGIONS.some((r) => (regionCounts.get(r) ?? 0) > 0)
          ? REGIONS
          : REGIONS.filter((r) => (regionCounts.get(r) ?? 0) > 0)
        ).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => onPickRegion(r)}
            className={cn(
              "h-9 px-4 rounded-full shrink-0 whitespace-nowrap text-sm font-semibold flex items-center gap-1.5",
              REGION_COLORS[r].active,
              !regionCounts.get(r) && "opacity-45"
            )}
          >
            {regionLabel(r, zh)}
            <span className="text-xs font-medium opacity-80 tabular-nums">{regionCounts.get(r) ?? 0}</span>
          </button>
        ))
      )}
    </div>
  );
}
