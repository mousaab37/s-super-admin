import { BRAND_MUTED, BRAND_RED, BRAND_RED_RGB } from "../../../lib/brand";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MapContainer,
  Marker,
  Polygon as LPolygon,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import { Check, Plus, Trash2, Undo2, X } from "lucide-react";
import { Input } from "../../../components/ui/input";
import { Button } from "../../../components/ui/button";
import { ConfirmDialog } from "../../../components/shared/ConfirmDialog";
import { cn } from "../../../lib/utils";
import {
  MAX_PARTS,
  MAX_PART_NAME,
  MAX_POINTS_PER_PART,
  MIN_POINTS,
  type LatLng,
  type PartMeta,
  type Polygon,
  type Zone,
} from "../types";
import { ZONE_COLORS, defaultPartMeta, nextPartColor } from "../zoneColors";
import { DEFAULT_CENTER, FitBounds, InvalidateOnResize } from "./mapHelpers";

const EDIT_COLOR = BRAND_RED;

const startIcon = L.divIcon({
  className: "",
  html: `<div style="width:20px;height:20px;border-radius:9999px;background:#fff;border:4px solid ${BRAND_RED};box-shadow:0 0 0 3px rgba(${BRAND_RED_RGB},.3),0 1px 4px rgba(0,0,0,.4);cursor:pointer"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

const vertexIcon = L.divIcon({
  className: "",
  html: `<div style="width:14px;height:14px;border-radius:9999px;background:#fff;border:3px solid ${BRAND_RED};box-shadow:0 1px 4px rgba(0,0,0,.4);cursor:grab"></div>`,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});
const midIcon = L.divIcon({
  className: "",
  html: `<div style="width:10px;height:10px;border-radius:9999px;background:rgba(${BRAND_RED_RGB},.35);border:2px solid rgba(${BRAND_RED_RGB},.7);cursor:pointer"></div>`,
  iconSize: [10, 10],
  iconAnchor: [5, 5],
});
const drawIcon = L.divIcon({
  className: "",
  html: `<div style="width:12px;height:12px;border-radius:9999px;background:${BRAND_RED};border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.4)"></div>`,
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
  partMeta: PartMeta[];
  onChange: (parts: Polygon[], partMeta: PartMeta[]) => void;
  /** Other zones shown faintly for reference. */
  otherZones: Zone[];
  fitKey: string;
}

export function PolygonEditor({ parts, partMeta, onChange, otherZones, fitKey }: Props) {
  const [selected, setSelected] = useState<number | null>(parts.length > 0 ? 0 : null);
  const [drawing, setDrawing] = useState<LatLng[] | null>(null);
  const [deleteIdx, setDeleteIdx] = useState<number | null>(null);

  const [focusIdx, setFocusIdx] = useState<number | null>(null);
  const nameRefs = useRef<Record<number, HTMLInputElement | null>>({});

  const sel = selected !== null && selected < parts.length ? selected : null;
  const metaOf = (i: number): PartMeta => partMeta[i] ?? defaultPartMeta(i);
  const fullMeta = () => parts.map((_, i) => metaOf(i));

  useEffect(() => {
    if (focusIdx === null) return;
    const el = nameRefs.current[focusIdx];
    if (el) {
      el.focus();
      el.select();
      setFocusIdx(null);
    }
  }, [focusIdx, parts.length]);

  const finishDrawing = useCallback(() => {
    if (!drawing) return;
    if (drawing.length < MIN_POINTS) return;
    const idx = parts.length;
    const newMeta: PartMeta = {
      name: `جزء ${idx + 1}`,
      color: nextPartColor(fullMeta().map((m) => m.color)),
    };
    onChange(
      [...parts, drawing],
      [...fullMeta(), newMeta],
    );
    setSelected(idx);
    setFocusIdx(idx);
    setDrawing(null);
  }, [drawing, onChange, parts, partMeta]);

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
    onChange(parts.map((p, i) => (i === idx ? next : p)), fullMeta());
  };

  const updateMeta = (idx: number, patch: Partial<PartMeta>) => {
    onChange(parts, fullMeta().map((m, i) => (i === idx ? { ...m, ...patch } : m)));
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
    onChange(
      parts.filter((_, i) => i !== idx),
      fullMeta().filter((_, i) => i !== idx),
    );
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
              انقر على الخريطة لإضافة نقطة. لإغلاق الجزء اضغط على النقطة الأولى (الكبيرة) أو Enter. Esc للإلغاء. يلزم {MIN_POINTS} نقاط على الأقل.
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
          {parts.map((p, i) => {
            const m = metaOf(i);
            return (
              <div
                key={i}
                onClick={() => !drawing && setSelected(i)}
                className={cn(
                  "p-2.5 text-sm space-y-2",
                  !drawing && "cursor-pointer",
                  sel === i && "bg-primary/5"
                )}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/10"
                    style={{ background: m.color }}
                  />
                  <Input
                    ref={(el) => {
                      nameRefs.current[i] = el;
                    }}
                    value={m.name}
                    maxLength={MAX_PART_NAME}
                    disabled={drawing !== null}
                    onClick={(e) => e.stopPropagation()}
                    onFocus={() => setSelected(i)}
                    onChange={(e) => updateMeta(i, { name: e.target.value })}
                    className="h-8 text-sm"
                    aria-label="اسم الجزء"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-destructive"
                    disabled={drawing !== null}
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteIdx(i);
                    }}
                    aria-label="حذف الجزء"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
                <div className="flex items-center gap-1 flex-wrap" onClick={(e) => e.stopPropagation()}>
                  {ZONE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      disabled={drawing !== null}
                      onClick={() => updateMeta(i, { color: c })}
                      className={cn(
                        "w-5 h-5 rounded-full border-2",
                        m.color.toLowerCase() === c ? "border-foreground" : "border-transparent"
                      )}
                      style={{ background: c }}
                      aria-label={`لون ${c}`}
                    />
                  ))}
                  <input
                    type="color"
                    value={m.color}
                    disabled={drawing !== null}
                    onChange={(e) => updateMeta(i, { color: e.target.value.toLowerCase() })}
                    className="w-6 h-6 p-0 border-0 bg-transparent cursor-pointer"
                    aria-label="لون حر"
                  />
                  <span className="text-xs text-muted-foreground ms-auto">{p.length} نقطة</span>
                </div>
              </div>
            );
          })}
        </div>
        {parts.length > 0 && (
          <p className="text-xs text-muted-foreground">أسماء الأجزاء للإدارة فقط ولا تظهر في التطبيقات.</p>
        )}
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
                pathOptions={{ color: BRAND_MUTED, weight: 1, fillOpacity: 0.06, dashArray: "4 4" }}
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
                color: metaOf(i).color,
                weight: sel === i ? 4 : 2,
                fillColor: metaOf(i).color,
                fillOpacity: sel === i ? 0.3 : 0.15,
              }}
              eventHandlers={{ click: () => !drawing && setSelected(i) }}
            >
              <Tooltip sticky>{metaOf(i).name}</Tooltip>
            </LPolygon>
          ))}

          {/* Draw mode preview */}
          {drawing && drawing.length > 1 && (
            <Polyline positions={drawing} pathOptions={{ color: EDIT_COLOR, weight: 3 }} interactive={false} />
          )}
          {drawing && drawing.length > 2 && (
            <Polyline
              positions={[drawing[drawing.length - 1], drawing[0]]}
              pathOptions={{ color: EDIT_COLOR, weight: 2, dashArray: "6 6" }}
              interactive={false}
            />
          )}
          {drawing?.map((p, i) =>
            i === 0 ? (
              <Marker
                key="d-start"
                position={p}
                icon={startIcon}
                zIndexOffset={1000}
                interactive
                bubblingMouseEvents={false}
                eventHandlers={{
                  click: (e) => {
                    L.DomEvent.stopPropagation(e.originalEvent);
                    if (drawing.length >= MIN_POINTS) finishDrawing();
                  },
                }}
              />
            ) : (
              <Marker key={`d-${i}`} position={p} icon={drawIcon} interactive={false} />
            )
          )}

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
        description={deleteIdx !== null ? `حذف «${metaOf(deleteIdx).name}» من المنطقة؟ لن يُحفظ هذا إلا بعد الضغط على «حفظ المنطقة».` : ""}
        confirmLabel="حذف الجزء"
        onConfirm={() => {
          if (deleteIdx !== null) removePart(deleteIdx);
          setDeleteIdx(null);
        }}
      />
    </div>
  );
}
