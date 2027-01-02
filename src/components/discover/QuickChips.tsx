"use client";
import { TAG_COLORS } from "@/lib/colors";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import type { FilterState } from "./FilterBar";
import { useColorTap } from "@/client/hooks/useColorTap";
import { ColorSwatch } from "./ColorSwatch";

interface QuickChipsProps {
  filters: FilterState;
  onChange: (update: (f: FilterState) => FilterState) => void;
  // Colours used by at least one restaurant; only these are shown.
  availableColors: Set<string>;
  // "inline": a plain scrolling row (Map's Nearby sheet header).
  // "capsule": a floating glass pill (Discover, above the bottom buttons).
  variant?: "inline" | "capsule";
}

// Quick colour-tag filter, shared by Discover and Map. Tap a colour for AND
// (must have it), double-tap for OR (any of the OR colours). Same taps as
// the Filters sheet (useColorTap).
export function QuickChips({ filters, onChange, availableColors, variant = "inline" }: QuickChipsProps) {
  const { t } = useTranslation();
  const tapColor = useColorTap();
  const colors = TAG_COLORS.filter((c) => availableColors.has(c.id));
  const none =
    filters.requireColors.length === 0 && filters.includeColors.length === 0 && filters.excludeColors.length === 0 && !filters.noColor;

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
        onClick={() => onChange((f) => ({ ...f, requireColors: [], includeColors: [], excludeColors: [], noColor: false }))}
        className={cn(
          "h-[30px] px-3 rounded-full text-sm whitespace-nowrap shrink-0",
          none ? "glass-primary-sm font-semibold" : "glass text-foreground"
        )}
      >
        {t("chip_all")}
      </button>
      {colors.map((color) => (
        <ColorSwatch
          key={color.id}
          color={color}
          filters={filters}
          onTap={() => toggle(color.id)}
          size={30}
          gap="var(--background)"
          className="rounded-full shrink-0 flex items-center justify-center shadow-[0_4px_12px_rgba(70,45,10,0.15)]"
        />
      ))}
    </div>
  );
}
