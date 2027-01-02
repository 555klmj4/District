"use client";
import { Check, X } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { colorMode } from "@/client/hooks/useColorTap";
import type { FilterState } from "./FilterBar";

interface ColorSwatchProps {
  color: { id: string; hex: string };
  filters: FilterState;
  onTap: () => void;
  size: number;
  // Colour of the gap between swatch and ring (the surface behind it).
  gap: string;
  className?: string;
}

// One colour-tag filter button, the same in the quick-access bar and the
// Filters sheet: ✓ = AND (must have all), "OR" = any of the colours,
// ✕ = excluded (only from older saved filters; a tap clears it).
export function ColorSwatch({ color, filters, onTap, size, gap, className }: ColorSwatchProps) {
  const { t } = useTranslation();
  const mode = colorMode(filters, color.id);
  const exclude = filters.excludeColors.includes(color.id);
  const ring = mode !== "off" || exclude;
  const state = exclude ? t("color_excluded") : mode === "and" ? t("color_and") : mode === "or" ? t("color_or") : null;
  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={state ? `${color.id}, ${state}` : color.id}
      aria-pressed={mode !== "off"}
      // touch-manipulation: iOS otherwise treats a double-tap as zoom and the
      // second tap never arrives as a click.
      className={cn("touch-manipulation select-none", className ?? "rounded-full shrink-0 flex items-center justify-center")}
      style={{
        width: size,
        height: size,
        backgroundColor: color.hex,
        boxShadow: ring ? `0 0 0 2px ${gap}, 0 0 0 4px ${exclude ? "#B3261E" : color.hex}` : undefined,
      }}
    >
      {mode === "and" && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3.5} />}
      {mode === "or" && <span className="text-[10px] font-extrabold leading-none text-white tracking-tight">{t("color_or_short")}</span>}
      {exclude && <X className="w-3.5 h-3.5 text-white" strokeWidth={3.5} />}
    </button>
  );
}
