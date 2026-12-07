import type { PartMeta } from "./types";

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export const ZONE_COLORS = [
  "#2563eb",
  "#16a34a",
  "#ea580c",
  "#9333ea",
  "#0891b2",
  "#db2777",
  "#ca8a04",
  "#4f46e5",
];
export const INACTIVE_COLOR = "#9ca3af";

export function zoneColor(index: number, isActive: boolean): string {
  return isActive ? ZONE_COLORS[index % ZONE_COLORS.length] : INACTIVE_COLOR;
}

export function defaultPartMeta(index: number): PartMeta {
  return { name: `جزء ${index + 1}`, color: ZONE_COLORS[index % ZONE_COLORS.length] };
}

/** Pads / trims `meta` so it matches `count` parts one-to-one (old rows may lack part_meta). */
export function normalizePartMeta(meta: unknown, count: number): PartMeta[] {
  const arr = Array.isArray(meta) ? (meta as Record<string, unknown>[]) : [];
  return Array.from({ length: count }, (_, i) => {
    const d = defaultPartMeta(i);
    const m = arr[i];
    const name = typeof m?.name === "string" && m.name.trim() ? m.name : d.name;
    const color = typeof m?.color === "string" && HEX_COLOR.test(m.color) ? m.color.toLowerCase() : d.color;
    return { name, color };
  });
}

/** A palette colour not yet used by `used`, falling back to the next in rotation. */
export function nextPartColor(used: string[]): string {
  const lower = used.map((c) => c.toLowerCase());
  return ZONE_COLORS.find((c) => !lower.includes(c)) ?? ZONE_COLORS[used.length % ZONE_COLORS.length];
}
