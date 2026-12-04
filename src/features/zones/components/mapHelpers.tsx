import { useEffect } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import type { Polygon } from "../types";

export const DEFAULT_CENTER: [number, number] = [35.3359, 40.1408];

/** Keeps Leaflet in sync when the container is resized (layout changes, mode switch). */
export function InvalidateOnResize() {
  const map = useMap();
  useEffect(() => {
    const el = map.getContainer();
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    const t = setTimeout(() => map.invalidateSize(), 100);
    return () => {
      ro.disconnect();
      clearTimeout(t);
    };
  }, [map]);
  return null;
}

/** Fits the map to the given polygons whenever `fitKey` changes. */
export function FitBounds({ parts, fitKey }: { parts: Polygon[]; fitKey: string }) {
  const map = useMap();
  useEffect(() => {
    const pts = parts.flat();
    if (pts.length === 0) return;
    const bounds = L.latLngBounds(pts.map((p) => L.latLng(p[0], p[1])));
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [30, 30], maxZoom: 16 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, fitKey]);
  return null;
}
