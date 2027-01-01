export const TAG_COLORS = [
  { id: "green",  hex: "#5B8C3A", light: "#E4EEDA" },
  { id: "blue",   hex: "#3F72A6", light: "#DDE7F2" },
  { id: "purple", hex: "#8E5A9E", light: "#EEE2F2" },
  { id: "yellow", hex: "#D4A017", light: "#F7ECCB" },
  { id: "orange", hex: "#D2691E", light: "#F6E1D1" },
  { id: "red",    hex: "#B83A2E", light: "#F3DCD9" },
  { id: "grey",   hex: "#8C8478", light: "#ECE9E4" },
] as const;

export type TagColor = (typeof TAG_COLORS)[number]["id"];

export const TAG_COLOR_IDS = TAG_COLORS.map((c) => c.id) as [TagColor, ...TagColor[]];

export function colorHex(id: string): string {
  return TAG_COLORS.find((c) => c.id === id)?.hex ?? "#9ca3af";
}

export function colorLight(id: string): string {
  return TAG_COLORS.find((c) => c.id === id)?.light ?? "transparent";
}

export const NO_COLOR_ID = "none";

// Shared amber accent for the pinned toggle and rating stars — one reference
// so the list card, search results and import preview can't silently drift
// apart from each other.
export const STAR_COLOR_CLASS = "text-primary";
export const STAR_BG_LIGHT_CLASS = "bg-accent";

export function sortColorTags<T extends string>(colors: T[]): T[] {
  return [...colors].sort(
    (a, b) => TAG_COLOR_IDS.indexOf(a as TagColor) - TAG_COLOR_IDS.indexOf(b as TagColor)
  );
}
