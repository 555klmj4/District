import { districtToRegion, type Region } from "@/lib/district-zh";

interface ColorFilter {
  requireColors: string[];
  includeColors: string[];
  excludeColors: string[];
  noColor: boolean;
}

// The colour rules for the Discover and Map lists: every AND colour
// (requireColors), at least one OR colour (includeColors), no excluded one.
export function matchesColorFilter(tags: string[] | null | undefined, f: ColorFilter): boolean {
  const t = tags ?? [];
  if (f.noColor) return t.length === 0;
  if (f.requireColors.some((c) => !t.includes(c))) return false;
  if (f.includeColors.length > 0 && !t.some((c) => f.includeColors.includes(c))) return false;
  if (f.excludeColors.length > 0 && t.some((c) => f.excludeColors.includes(c))) return false;
  return true;
}

// Drop colour filters for colours no restaurant (in the region) has any more.
export function pruneColors<F extends ColorFilter>(f: F, available: Set<string>): F {
  const keep = (list: string[]) => list.filter((c) => available.has(c));
  const requireColors = keep(f.requireColors);
  const includeColors = keep(f.includeColors);
  const excludeColors = keep(f.excludeColors);
  if (
    requireColors.length === f.requireColors.length &&
    includeColors.length === f.includeColors.length &&
    excludeColors.length === f.excludeColors.length
  )
    return f;
  return { ...f, requireColors, includeColors, excludeColors };
}

// Counts for the area quick-access bar, respecting the colour filter so a
// region or district shows how many restaurants tapping it will list.
export function areaCounts(
  items: { district: string | null; color_tags?: string[] | null }[],
  f: ColorFilter,
  region: string
): { regions: Map<Region, number>; districts: Map<string, number> } {
  const regions = new Map<Region, number>();
  const districts = new Map<string, number>();
  for (const r of items) {
    if (!matchesColorFilter(r.color_tags, f)) continue;
    const reg = districtToRegion(r.district);
    if (reg) regions.set(reg, (regions.get(reg) ?? 0) + 1);
    if (r.district && (!region || reg === region)) districts.set(r.district, (districts.get(r.district) ?? 0) + 1);
  }
  return { regions, districts };
}
