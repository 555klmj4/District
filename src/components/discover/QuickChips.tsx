"use client";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import type { FilterState } from "./FilterBar";

interface QuickChipsProps {
  filters: FilterState;
  onChange: (update: (f: FilterState) => FilterState) => void;
  hasLocation: boolean;
  onRequestLocation: () => void;
}

// Shortcuts onto the open-now and sort filters, shared by Discover and Map.
export function QuickChips({ filters, onChange, hasLocation, onRequestLocation }: QuickChipsProps) {
  const { t } = useTranslation();
  const nearby = filters.sort === "distance";
  const topRated = filters.sort === "rating";
  const all = !filters.open_now && !nearby && !topRated;

  const chips = [
    { key: "all", label: t("chip_all"), on: all, toggle: () => onChange((f) => ({ ...f, open_now: false, sort: "name" })) },
    { key: "open", label: t("open_now"), on: filters.open_now, toggle: () => onChange((f) => ({ ...f, open_now: !f.open_now })) },
    {
      key: "nearby",
      label: t("chip_nearby"),
      on: nearby,
      toggle: () => {
        if (!hasLocation) onRequestLocation();
        onChange((f) => ({ ...f, sort: f.sort === "distance" ? "name" : "distance" }));
      },
    },
    { key: "top", label: t("sort_rating"), on: topRated, toggle: () => onChange((f) => ({ ...f, sort: f.sort === "rating" ? "name" : "rating" })) },
  ];

  return (
    <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pt-1 pb-8 -mb-7">
      {chips.map((c) => (
        <button
          key={c.key}
          type="button"
          aria-pressed={c.on}
          onClick={c.toggle}
          className={cn(
            "h-[30px] px-3 rounded-full text-sm whitespace-nowrap shrink-0",
            c.on ? "glass-primary-sm font-semibold" : "glass text-foreground"
          )}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}
