"use client";
import { useCallback, useRef } from "react";

interface ColorFilter {
  requireColors: string[];
  includeColors: string[];
  excludeColors: string[];
  noColor: boolean;
}

const DOUBLE_TAP_MS = 350;

type Mode = "off" | "and" | "or";

const modeOf = (f: ColorFilter, id: string): Mode =>
  f.requireColors.includes(id) ? "and" : f.includeColors.includes(id) ? "or" : "off";

function setMode<F extends ColorFilter>(f: F, id: string, mode: Mode): F {
  const requireColors = f.requireColors.filter((c) => c !== id);
  const includeColors = f.includeColors.filter((c) => c !== id);
  if (mode === "and") requireColors.push(id);
  if (mode === "or") includeColors.push(id);
  return {
    ...f,
    noColor: mode === "off" ? f.noColor : false,
    requireColors,
    includeColors,
    excludeColors: f.excludeColors.filter((c) => c !== id),
  };
}

// Colour-tag taps, shared by the quick-access bar and the Filters sheet:
// - tap: toggle the colour as AND (✓, restaurants must have every AND colour);
// - double-tap: toggle it as OR (ring, restaurants need at least one OR colour).
// Returns an updater for the filter state.
export function useColorTap() {
  const last = useRef<{ id: string; at: number; before: Mode } | null>(null);
  return useCallback(<F extends ColorFilter>(id: string) => {
    const now = Date.now();
    const prev = last.current;
    const isDouble = prev?.id === id && now - prev.at < DOUBLE_TAP_MS;
    return (f: F): F => {
      if (isDouble) {
        // The double-tap's first tap already toggled AND; decide from the
        // state before it.
        last.current = null;
        return setMode(f, id, prev!.before === "or" ? "off" : "or");
      }
      const before = modeOf(f, id);
      last.current = { id, at: now, before };
      return setMode(f, id, before === "off" ? "and" : "off");
    };
  }, []);
}

export function colorMode(f: ColorFilter, id: string): Mode {
  return modeOf(f, id);
}
