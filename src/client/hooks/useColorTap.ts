"use client";
import { useCallback, useRef } from "react";

interface ColorFilter {
  includeColors: string[];
  excludeColors: string[];
  noColor: boolean;
}

const DOUBLE_TAP_MS = 350;

// Colour-tag taps, shared by the quick-access bar and the Filters sheet:
// - tap: turn that colour on or off (several can be on = any of them);
// - double-tap: show only that colour, clearing the others.
// Returns an updater for the filter state.
export function useColorTap() {
  const last = useRef<{ id: string; at: number } | null>(null);
  return useCallback(<F extends ColorFilter>(id: string) => {
    const now = Date.now();
    const isDouble = last.current?.id === id && now - last.current.at < DOUBLE_TAP_MS;
    last.current = isDouble ? null : { id, at: now };
    return (f: F): F => {
      if (isDouble) return { ...f, noColor: false, includeColors: [id], excludeColors: [] };
      // An exclusion saved from before just clears on tap.
      if (f.excludeColors.includes(id)) return { ...f, excludeColors: f.excludeColors.filter((c) => c !== id) };
      if (f.includeColors.includes(id)) return { ...f, includeColors: f.includeColors.filter((c) => c !== id) };
      return { ...f, noColor: false, includeColors: [...f.includeColors, id] };
    };
  }, []);
}
