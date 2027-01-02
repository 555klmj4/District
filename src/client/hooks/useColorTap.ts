"use client";
import { useCallback, useRef } from "react";

interface ColorFilter {
  requireColors: string[];
  includeColors: string[];
  excludeColors: string[];
  noColor: boolean;
}

// Long enough for a relaxed double-tap on a phone.
const DOUBLE_TAP_MS = 400;

type Mode = "and" | "or";

// The selected colours all share one mode: AND (requireColors, must have
// every one) or OR (includeColors, any one of them).
const modeOf = (f: ColorFilter): Mode => (f.includeColors.length > 0 ? "or" : "and");
const selectedOf = (f: ColorFilter) => [...f.requireColors, ...f.includeColors];

function withSelection<F extends ColorFilter>(f: F, selected: string[], mode: Mode): F {
  return {
    ...f,
    noColor: selected.length > 0 ? false : f.noColor,
    requireColors: mode === "and" ? selected : [],
    includeColors: mode === "or" ? selected : [],
    excludeColors: f.excludeColors.filter((c) => !selected.includes(c)),
  };
}

// Colour-tag taps, shared by the quick-access bar and the Filters sheet:
// - tap: add or remove the colour (several colours can be on);
// - double-tap: keep that colour on and switch all selected colours
//   between AND (✓, must have every one) and OR (any one of them).
// Returns an updater for the filter state.
export function useColorTap() {
  const last = useRef<{ id: string; at: number; selected: string[]; mode: Mode } | null>(null);
  return useCallback(<F extends ColorFilter>(id: string) => {
    const now = Date.now();
    const prev = last.current;
    const isDouble = prev?.id === id && now - prev.at < DOUBLE_TAP_MS;
    return (f: F): F => {
      if (isDouble && prev) {
        // Undo the double-tap's first tap by starting from the state before it.
        last.current = null;
        const selected = prev.selected.includes(id) ? prev.selected : [...prev.selected, id];
        return withSelection(f, selected, prev.mode === "or" ? "and" : "or");
      }
      const selected = selectedOf(f);
      const mode = modeOf(f);
      last.current = { id, at: now, selected, mode };
      if (f.excludeColors.includes(id)) return { ...f, excludeColors: f.excludeColors.filter((c) => c !== id) };
      return withSelection(f, selected.includes(id) ? selected.filter((c) => c !== id) : [...selected, id], mode);
    };
  }, []);
}

export function colorMode(f: ColorFilter, id: string): "off" | Mode {
  if (f.requireColors.includes(id)) return "and";
  if (f.includeColors.includes(id)) return "or";
  return "off";
}
