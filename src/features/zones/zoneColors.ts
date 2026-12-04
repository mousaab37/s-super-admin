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
