"use client";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import { REGIONS, REGION_ZH, REGION_COLORS, districtZh, type Region } from "@/lib/district-zh";
import { BOTTOM_BAR_OFFSET } from "@/components/layout/BottomNav";

interface MapAreaBarProps {
  region: Region | null;
  regionCounts: Map<Region, number>;
  districtCounts: Map<string, number>;
  onPickRegion: (region: Region | null) => void;
  onPickDistrict: (district: string) => void;
}

// Glass bar above the bottom buttons for Map's drill-down: regions first,
// then the chosen region's districts. Picking a district opens the list.
export function MapAreaBar({ region, regionCounts, districtCounts, onPickRegion, onPickDistrict }: MapAreaBarProps) {
  const { t, lang } = useTranslation();
  const zh = lang === "zh-TW";
  const districts = Array.from(districtCounts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const textClass = region ? REGION_COLORS[region].text : "";

  return (
    <div
      className="fixed inset-x-0 z-50 flex justify-center px-4 pointer-events-none"
      style={{ bottom: `calc(${BOTTOM_BAR_OFFSET} + 58px + 10px)` }}
    >
      <div
        role="group"
        aria-label={t("map_pick_area")}
        className="glass rounded-full p-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full pointer-events-auto"
      >
        {region ? (
          <>
            <button
              type="button"
              onClick={() => onPickRegion(null)}
              aria-label={t("map_all_regions")}
              className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center text-primary bg-white/60"
            >
              <ChevronLeft className="w-5 h-5" strokeWidth={2.4} />
            </button>
            {districts.map(([d, n]) => (
              <button
                key={d}
                type="button"
                onClick={() => onPickDistrict(d)}
                className="h-9 px-3.5 rounded-full shrink-0 whitespace-nowrap text-sm font-semibold bg-white/60 flex items-center gap-1.5"
              >
                <span className={textClass}>{zh ? districtZh(d) ?? d : d}</span>
                <span className="text-xs font-medium text-muted-foreground tabular-nums">{n}</span>
              </button>
            ))}
          </>
        ) : (
          REGIONS.filter((r) => (regionCounts.get(r) ?? 0) > 0).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onPickRegion(r)}
              className={cn("h-9 px-4 rounded-full shrink-0 whitespace-nowrap text-sm font-semibold flex items-center gap-1.5", REGION_COLORS[r].active)}
            >
              {zh ? REGION_ZH[r] : r}
              <span className="text-xs font-medium opacity-80 tabular-nums">{regionCounts.get(r)}</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
