import { useCallback, useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  Marker,
  Polygon as LPolygon,
  Polyline,
  Popup,
  TileLayer,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import { Check, Pencil, Plus, Trash2, Undo2, X } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { ConfirmDialog } from "../../../components/shared/ConfirmDialog";
import { cn } from "../../../lib/utils";
import { MAX_PARTS, MAX_POINTS_PER_PART, MIN_POINTS, type LatLng, type Polygon, type Zone } from "../types";
import { DEFAULT_CENTER, FitBounds, InvalidateOnResize } from "./mapHelpers";

const EDIT_COLOR = "#ff5a1f";

const vertexIcon = L.divIcon({
  className: "",
  html: '<div style="width:14px;height:14px;border-radius:9999px;background:#fff;border:3px solid #ff5a1f;box-shadow:0 1px 4px rgba(0,0,0,.4);cursor:grab"></div>',
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});
const midIcon = L.divIcon({
  className: "",
  html: '<div style="width:10px;height:10px;border-radius:9999px;background:rgba(255,90,31,.35);border:2px solid rgba(255,90,31,.7);cursor:pointer"></div>',
  iconSize: [10, 10],
  iconAnchor: [5, 5],
});
const drawIcon = L.divIcon({
  className: "",
  html: '<div style="width:12px;height:12px;border-radius:9999px;background:#ff5a1f;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.4)"></div>',
  iconSize: [12, 12],
  iconAnchor: [6, 6],
});

function ClickCatcher({ onClick }: { onClick: (p: LatLng) => void }) {
  useMapEvents({
    click(e) {
      onClick([e.latlng.lat, e.latlng.lng]);
    },
  });
  return null;
}

interface Props {
  parts: Polygon[];
  onChange: (parts: Polygon[]) => void;
  /** Other zones shown faintly for reference. */
  otherZones: Zone[];
  fitKey: string;
}

export function PolygonEditor({ parts, onChange, otherZones, fitKey }: Props) {
  const [selected, setSelected] = useState<number | null>(parts.length > 0 ? 0 : null);
  const [drawing, setDrawing] = useState<LatLng[] | null>(null);
  const [deleteIdx, setDeleteIdx] = useState<number | null>(null);

  const sel = selected !== null && selected < parts.length ? selected : null;

  const finishDrawing = useCallback(() => {
    if (!drawing) return;
    if (drawing.length < MIN_POINTS) return;
    onChange([...parts, drawing]);
    setSelected(parts.length);
    setDrawing(null);
  }, [drawing, onChange, parts]);

  const cancelDrawing = useCallback(() => setDrawing(null), []);

  const undoPoint = useCallback(() => {
    setDrawing((d) => (d && d.length > 0 ? d.slice(0, -1) : d));
  }, []);

  useEffect(() => {
    if (!drawing) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "Escape") cancelDrawing();
      else if (e.key === "Enter") finishDrawing();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawing, cancelDrawing, finishDrawing]);

  const addDrawPoint = (p: LatLng) => {
    setDrawing((d) => (d && d.length < MAX_POINTS_PER_PART ? [...d, p] : d));
  };

  const updatePart = (idx: number, next: Polygon) => {
    onChange(parts.map((p, i) => (i === idx ? next : p)));
  };

  const movePoint = (partIdx: number, ptIdx: number, pos: LatLng) => {
    updatePart(partIdx, parts[partIdx].map((p, i) => (i === ptIdx ? pos : p)));
  };

  const removePoint = (partIdx: number, ptIdx: number) => {
    const part = parts[partIdx];
    if (part.length <= MIN_POINTS) return;
    updatePart(partIdx, part.filter((_, i) => i !== ptIdx));
  };

  const insertPoint = (partIdx: number, afterIdx: number, pos: LatLng) => {
    const part = parts[partIdx];
    if (part.length >= MAX_POINTS_PER_PART) return;
    const next = [...part.slice(0, afterIdx + 1), pos, ...part.slice(afterIdx + 1)];
    updatePart(partIdx, next);
  };

  const removePart = (idx: number) => {
    onChange(parts.filter((_, i) => i !== idx));
    setSelected(null);
  };

  const midpoints = useMemo(() => {
    if (sel === null) return [];
    const part = parts[sel];
    return part.map((a, i) => {
      const b = part[(i + 1) % part.length];
      return { afterIdx: i, pos: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as LatLng };
    });
  }, [parts, sel]);

  const startDrawing = () => {
    if (parts.length >= MAX_PARTS) return;
    setDrawing([]);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
      {/* Parts panel */}
      <div className="space-y-3 order-2 lg:order-1">
        {drawing ? (
          <div className="rounded-lg border border-primary/40 bg-primary/5 p-3 space-y-2">
            <p className="text-sm font-semibold text-foreground">رسم جزء جديد ({drawing.length} نقطة)</p>
            <p className="text-xs text-muted-foreground">
              انقر على الخريطة لإضافة نقطة. Enter للإنهاء، Esc للإلغاء. يلزم {MIN_POINTS} نقاط على الأقل.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={undoPoint} disabled={drawing.length === 0}>
                <Undo2 className="w-4 h-4" /> تراجع عن آخر نقطة
              </Button>
              <Button type="button" size="sm" onClick={finishDrawing} disabled={drawing.length < MIN_POINTS}>
                <Check className="w-4 h-4" /> إنهاء الجزء
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={cancelDrawing}>
                <X className="w-4 h-4" /> إلغاء
              </Button>
            </div>
          </div>
        ) : (
          <Button
            type="button"
            size="sm"
            className="w-full"
            onClick={startDrawing}
            disabled={parts.length >= MAX_PARTS}
          >
            <Plus className="w-4 h-4" /> رسم جزء جديد
          </Button>
        )}

        <div className="rounded-lg border border-border divide-y divide-border bg-card">
          {parts.length === 0 && (
            <p className="p-3 text-sm text-muted-foreground">لم تُرسم حدودها بعد. ابدأ برسم جزء جديد.</p>
          )}
          {parts.map((p, i) => (
            <div
              key={i}
              className={cn(
                "flex items-center justify-between gap-2 p-2.5 text-sm",
                sel === i && "bg-primary/5"
              )}
            >
              <span className="font-medium text-foreground">
                جزء {i + 1} <span className="text-muted-foreground font-normal">({p.length} نقطة)</span>
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant={sel === i ? "default" : "outline"}
                  className="h-7 px-2"
                  disabled={drawing !== null}
                  onClick={() => setSelected(i)}
                >
                  <Pencil className="w-3.5 h-3.5" /> {sel === i ? "قيد التعديل" : "تعديل"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-destructive"
                  disabled={drawing !== null}
                  onClick={() => setDeleteIdx(i)}
                  aria-label="حذف الجزء"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
        {sel !== null && !drawing && (
          <p className="text-xs text-muted-foreground">
            اسحب النقاط لتحريكها. الدوائر الباهتة على الأضلاع تضيف نقطة جديدة. نقرة يمنى (أو ضغطة مطوّلة) على نقطة لحذفها.
          </p>
        )}
      </div>

      {/* Map */}
      <div className="relative h-[420px] lg:h-[600px] rounded-lg overflow-hidden border border-border bg-muted order-1 lg:order-2">
        <MapContainer
          center={DEFAULT_CENTER}
          zoom={12}
          scrollWheelZoom
          doubleClickZoom={false}
          className={cn("w-full h-full z-0", drawing && "cursor-crosshair")}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <InvalidateOnResize />
          <FitBounds
            parts={parts.length > 0 ? parts : otherZones.flatMap((z) => z.parts)}
            fitKey={fitKey}
          />
          {drawing && <ClickCatcher onClick={addDrawPoint} />}

          {/* Other zones, faint, for reference */}
          {otherZones.flatMap((z) =>
            z.parts.map((p, i) => (
              <LPolygon
                key={`o-${z.id}-${i}`}
                positions={p}
                interactive={false}
                pathOptions={{ color: "#6b7280", weight: 1, fillOpacity: 0.06, dashArray: "4 4" }}
              />
            ))
          )}

          {/* Parts of the zone being edited */}
          {parts.map((p, i) => (
            <LPolygon
              key={`p-${i}`}
              positions={p}
              interactive={!drawing}
              pathOptions={{
                color: EDIT_COLOR,
                weight: sel === i ? 3 : 2,
                fillColor: EDIT_COLOR,
                fillOpacity: sel === i ? 0.25 : 0.12,
              }}
              eventHandlers={{ click: () => !drawing && setSelected(i) }}
            />
          ))}

          {/* Draw mode preview */}
          {drawing && drawing.length > 1 && (
            <Polyline positions={drawing} pathOptions={{ color: EDIT_COLOR, weight: 3, dashArray: "6 6" }} interactive={false} />
          )}
          {drawing?.map((p, i) => (
            <Marker key={`d-${i}`} position={p} icon={drawIcon} interactive={false} />
          ))}

          {/* Edit handles */}
          {!drawing && sel !== null && (
            <>
              {midpoints.map((m) => (
                <Marker
                  key={`m-${sel}-${m.afterIdx}-${parts[sel].length}`}
                  position={m.pos}
                  icon={midIcon}
                  draggable
                  eventHandlers={{
                    click: () => insertPoint(sel, m.afterIdx, m.pos),
                    dragend: (e) => {
                      const ll = (e.target as L.Marker).getLatLng();
                      insertPoint(sel, m.afterIdx, [ll.lat, ll.lng]);
                    },
                  }}
                />
              ))}
              {parts[sel].map((pt, i) => (
                <Marker
                  key={`v-${sel}-${i}-${parts[sel].length}`}
                  position={pt}
                  icon={vertexIcon}
                  draggable
                  eventHandlers={{
                    drag: (e) => {
                      const ll = (e.target as L.Marker).getLatLng();
                      movePoint(sel, i, [ll.lat, ll.lng]);
                    },
                    dragend: (e) => {
                      const ll = (e.target as L.Marker).getLatLng();
                      movePoint(sel, i, [ll.lat, ll.lng]);
                    },
                    contextmenu: () => removePoint(sel, i),
                  }}
                >
                  <Popup>
                    <div className="space-y-2 text-center">
                      <p className="text-xs font-medium">نقطة {i + 1}</p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-destructive"
                        disabled={parts[sel].length <= MIN_POINTS}
                        onClick={() => removePoint(sel, i)}
                      >
                        <Trash2 className="w-3.5 h-3.5" /> حذف النقطة
                      </Button>
                      {parts[sel].length <= MIN_POINTS && (
                        <p className="text-[11px] text-muted-foreground">لا يمكن أقل من {MIN_POINTS} نقاط</p>
                      )}
                    </div>
                  </Popup>
                </Marker>
              ))}
            </>
          )}
        </MapContainer>
      </div>

      <ConfirmDialog
        open={deleteIdx !== null}
        onOpenChange={(o) => !o && setDeleteIdx(null)}
        title="حذف الجزء"
        description={deleteIdx !== null ? `حذف جزء ${deleteIdx + 1} من المنطقة؟ لن يُحفظ هذا إلا بعد الضغط على «حفظ المنطقة».` : ""}
        confirmLabel="حذف الجزء"
        onConfirm={() => {
          if (deleteIdx !== null) removePart(deleteIdx);
          setDeleteIdx(null);
        }}
      />
    </div>
  );
}
