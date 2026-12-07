import { MapContainer, Polygon as LPolygon, TileLayer, Tooltip } from "react-leaflet";
import type { Zone } from "../types";
import { INACTIVE_COLOR, zoneColor } from "../zoneColors";
import { DEFAULT_CENTER, FitBounds, InvalidateOnResize } from "./mapHelpers";

interface Props {
  zones: Zone[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function ZonesOverviewMap({ zones, selectedId, onSelect }: Props) {
  const selected = zones.find((z) => z.id === selectedId);
  const fitParts = selected && selected.parts.length > 0 ? selected.parts : zones.flatMap((z) => z.parts);
  const fitKey = selected ? `sel-${selected.id}` : `all-${zones.length}`;

  return (
    <MapContainer center={DEFAULT_CENTER} zoom={11} scrollWheelZoom className="w-full h-full z-0">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <InvalidateOnResize />
      <FitBounds parts={fitParts} fitKey={fitKey} />
      {zones.map((z, i) => {
        const isSel = z.id === selectedId;
        return z.parts.map((part, pi) => {
          const color = z.isActive ? z.partMeta[pi]?.color ?? zoneColor(i, true) : INACTIVE_COLOR;
          return (
          <LPolygon
            key={`${z.id}-${pi}`}
            positions={part}
            pathOptions={{
              color,
              weight: isSel ? 4 : 2,
              fillColor: color,
              fillOpacity: isSel ? 0.35 : 0.18,
              dashArray: z.isActive ? undefined : "6 6",
            }}
            eventHandlers={{ click: () => onSelect(z.id) }}
          >
            <Tooltip sticky>
              {z.name}
              {z.partMeta[pi]?.name ? ` – ${z.partMeta[pi].name}` : ""}
              {z.isActive ? "" : " (معطّلة)"}
            </Tooltip>
          </LPolygon>
          );
        });
      })}
    </MapContainer>
  );
}
