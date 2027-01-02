"use client";
import { Check, X } from "lucide-react";
import { TAG_COLORS } from "@/lib/colors";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import type { FilterState } from "./FilterBar";
import { useColorTap } from "@/client/hooks/useColorTap";

interface QuickChipsProps {
  filters: FilterState;
  onChange: (update: (f: FilterState) => FilterState) => void;
  // Colours used by at least one restaurant; only these are shown.
  availableColors: Set<string>;
  // "inline": a plain scrolling row (Map's Nearby sheet header).
  // "capsule": a floating glass pill (Discover, above the bottom buttons).
  variant?: "inline" | "capsule";
}

// Quick colour-tag filter, shared by Discover and Map. Tap a colour to turn
// it on or off (several colours = any of them); double-tap to show only that
// colour. Same taps as the Filters sheet (useColorTap).
export function QuickChips({ filters, onChange, availableColors, variant = "inline" }: QuickChipsProps) {
  const { t } = useTranslation();
  const tapColor = useColorTap();
  const colors =TAG_COLORS.filter((c) => availableColors.has(c.id));
  const none = filters.includeColors.length === 0 && filters.excludeColors.length === 0 && !filters.noColor;

  if (colors.length === 0) return null;

  const toggle = (id: string) => onChange(tapColor<FilterState>(id));

  return (
    <div
      role="group"
      aria-label={t("filter_colour_tags")}
      className={cn(
        "flex items-center gap-2.5 overflow-x-auto no-scrollbar",
        variant === "capsule"
          ? "glass rounded-full p-1.5 max-w-full pointer-events-auto"
          : "-mx-5 px-5 pt-1 pb-3"
      )}
    >
      <button
        type="button"
        aria-pressed={none}
        onClick={() => onChange((f) => ({ ...f, includeColors: [], excludeColors: [], noColor: false }))}
        className={cn(
          "h-[30px] px-3 rounded-full text-sm whitespace-nowrap shrink-0",
          none ? "glass-primary-sm font-semibold" : "glass text-foreground"
        )}
      >
        {t("chip_all")}
      </button>
      {colors.map((color) => {
        const include = filters.includeColors.includes(color.id);
        const exclude = filters.excludeColors.includes(color.id);
        return (
          <button
            key={color.id}
            type="button"
            onClick={() => toggle(color.id)}
            aria-label={color.id}
            aria-pressed={exclude ? "mixed" : include}
            className="w-[30px] h-[30px] rounded-full shrink-0 flex items-center justify-center shadow-[0_4px_12px_rgba(70,45,10,0.15)]"
            style={{
              backgroundColor: color.hex,
              boxShadow: include || exclude
                ? `0 0 0 2px var(--background), 0 0 0 4px ${exclude ? "#B3261E" : color.hex}`
                : undefined,
            }}
          >
            {include && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3.5} />}
            {exclude && <X className="w-3.5 h-3.5 text-white" strokeWidth={3.5} />}
          </button>
        );
      })}
    </div>
  );
}
