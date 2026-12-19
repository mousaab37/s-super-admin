import { CallPill } from "../../../components/shared/CallPill";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { Link } from "react-router-dom";
import { ChevronDown, Loader2, Phone, Search, AlertTriangle } from "lucide-react";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { useCan } from "../../../lib/roles";
import { ORDER_STATUS_LABELS_AR } from "../../orders/statusLabels";
import type { OrderStatus } from "../../orders/types";
import type { DriverPosition } from "../api/driversApi";
import {
  KIND_ORDER,
  hasLocation,
  relativeAr,
  trackingKind,
  useNow,
  type TrackingKind,
} from "../utils/tracking";

// دير الزور
const DEFAULT_CENTER: [number, number] = [35.3359, 40.1408];

type Filter = "all" | "available" | "busy";

const KIND_STYLE: Record<Exclude<TrackingKind, "offline">, string> = {
  available: "bg-success text-white border-white ring-4 ring-success/20",
  busy: "bg-info text-white border-white ring-4 ring-info/30",
  stale: "bg-muted-foreground text-white border-white border-dashed opacity-60",
};

const iconCache = new Map<string, L.DivIcon>();

function courierIcon(kind: Exclude<TrackingKind, "offline">, isMotorcycle: boolean): L.DivIcon {
  const key = `${kind}-${isMotorcycle}`;
  const cached = iconCache.get(key);
  if (cached) return cached;
  const icon = L.divIcon({
    className: "custom-leaflet-marker",
    html: `
      <div class="relative flex items-center justify-center w-8 h-8 rounded-full shadow-lg border-2 ${KIND_STYLE[kind]}">
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          ${
            isMotorcycle
              ? `<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>`
              : `<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1 .4-1 1v7c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>`
          }
        </svg>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });
  iconCache.set(key, icon);
  return icon;
}

const isMoto = (d: DriverPosition) => /دراج|motor|bike/i.test(d.vehicleType ?? "");

const orderStatusLabel = (s: string | null) =>
  s ? ORDER_STATUS_LABELS_AR[s as OrderStatus] ?? s : "";

function KindBadge({ d, kind }: { d: DriverPosition; kind: TrackingKind }) {
  if (kind === "busy")
    return <Badge variant="info">في طلب #{d.activeOrderNumber ?? "—"}</Badge>;
  if (kind === "stale") return (
      <Badge variant="secondary" title="متصل بلا موقع حديث: لا تصله عروض">
        متصل بلا موقع حديث: لا تصله عروض
      </Badge>
    );
  if (kind === "available") return <Badge variant="success">متاح</Badge>;
  return <Badge variant="secondary">غير متصل</Badge>;
}

/** يضبط حدود الخريطة على العلامات عند أول تحميل فقط */
function FitOnce({
  points,
  done,
}: {
  points: [number, number][];
  done: React.MutableRefObject<boolean>;
}) {
  const map = useMap();
  useEffect(() => {
    if (done.current || points.length === 0) return;
    done.current = true;
    if (points.length === 1) map.setView(points[0], 14);
    else map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 15 });
  }, [points, map, done]);
  return null;
}

type MapView = { center: [number, number]; zoom: number };

/** يحفظ آخر مركز/تقريب في مرجع الأب ليبقى بعد إعادة تركيب الخريطة */
function TrackView({ view }: { view: React.MutableRefObject<MapView | null> }) {
  const map = useMapEvents({
    moveend: () => {
      const c = map.getCenter();
      view.current = { center: [c.lat, c.lng], zoom: map.getZoom() };
    },
  });
  return null;
}

/** يقرّب الخريطة على كابتن محدد ويفتح نافذته */
function FlyToSelected({
  target,
  markers,
}: {
  target: { id: string; nonce: number; pos: [number, number] } | null;
  markers: React.MutableRefObject<Map<string, L.Marker>>;
}) {
  const map = useMap();
  useEffect(() => {
    if (!target) return;
    map.flyTo(target.pos, 15, { duration: 1 });
    const t = setTimeout(() => markers.current.get(target.id)?.openPopup(), 1100);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.nonce]);
  return null;
}

interface DriversLiveMapProps {
  drivers: DriverPosition[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
}

export const DriversLiveMap: React.FC<DriversLiveMapProps> = ({
  drivers,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}) => {
  const now = useNow();
  const canViewAudit = useCan("audit.view");
  const [filter, setFilter] = useState<Filter>("all");
  const [nameQuery, setNameQuery] = useState("");
  const [showOffline, setShowOffline] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [target, setTarget] = useState<{ id: string; nonce: number; pos: [number, number] } | null>(null);
  const markerRefs = useRef<Map<string, L.Marker>>(new Map());
  const fitted = useRef(false);
  const lastView = useRef<MapView | null>(null);

  const rows = useMemo(
    () => drivers.map((d) => ({ d, kind: trackingKind(d) })),
    [drivers, now],
  );

  const online = useMemo(
    () =>
      rows
        .filter((r) => r.d.isOnline)
        .sort(
          (a, b) =>
            KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.d.fullName.localeCompare(b.d.fullName, "ar"),
        ),
    [rows],
  );
  const offline = useMemo(
    () =>
      rows
        .filter((r) => !r.d.isOnline)
        .sort((a, b) => (b.d.lastSeenAt ?? "").localeCompare(a.d.lastSeenAt ?? "")),
    [rows],
  );

  const q = nameQuery.trim().toLowerCase();
  const visibleOnline = online.filter((r) => {
    if (q && !r.d.fullName.toLowerCase().includes(q)) return false;
    if (filter === "busy") return !!r.d.activeOrderId;
    if (filter === "available") return !r.d.activeOrderId;
    return true;
  });
  const visibleOffline = offline.filter((r) => !q || r.d.fullName.toLowerCase().includes(q));

  const markers = online.filter((r) => hasLocation(r.d));
  const markerPoints = useMemo(
    () => markers.map((r) => [r.d.latitude as number, r.d.longitude as number] as [number, number]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [markers.length],
  );

  const selectDriver = (d: DriverPosition) => {
    if (!hasLocation(d)) {
      setNotice("لا يوجد موقع لهذا الكابتن");
      return;
    }
    setNotice(null);
    setTarget({ id: d.driverId, nonce: Date.now(), pos: [d.latitude as number, d.longitude as number] });
  };

  const filterBtn = (key: Filter, label: string, count: number) => (
    <button
      type="button"
      onClick={() => setFilter(key)}
      className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
        filter === key ? "bg-background text-foreground" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {label} ({count})
    </button>
  );

  const busyCount = online.filter((r) => r.d.activeOrderId).length;

  return (
    <div className="space-y-3">
      {isError && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            {errorMessage || "تعذّر تحديث المواقع"}
            {drivers.length > 0 && " — تُعرض آخر بيانات محمّلة"}
          </span>
          <Button size="sm" variant="outline" onClick={onRetry}>
            إعادة المحاولة
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4">
        {/* Map */}
        <div className="w-full border rounded-lg overflow-hidden relative h-[620px] bg-muted/20 z-0 isolate">
          {isLoading && (
            <div className="absolute inset-0 z-[1000] flex items-center justify-center bg-background/60 text-sm text-muted-foreground gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              جارٍ تحميل مواقع الكباتن...
            </div>
          )}
          {!isLoading && !isError && online.length === 0 && (
            <div className="absolute top-3 start-1/2 -translate-x-1/2 z-[1000] rounded-lg border bg-card px-3 py-1.5 text-xs text-muted-foreground shadow">
              لا يوجد كباتن متصلون الآن
            </div>
          )}
          <MapContainer
            center={lastView.current?.center ?? DEFAULT_CENTER}
            zoom={lastView.current?.zoom ?? 13}
            scrollWheelZoom
            className="w-full h-full z-0 isolate"
            style={{ width: "100%", height: "100%" }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <FitOnce points={markerPoints} done={fitted} />
            <TrackView view={lastView} />
            <FlyToSelected target={target} markers={markerRefs} />

            {markers.map(({ d, kind }) => (
              <Marker
                key={d.driverId}
                position={[d.latitude as number, d.longitude as number]}
                icon={courierIcon(kind as Exclude<TrackingKind, "offline">, isMoto(d))}
                ref={(m) => {
                  if (m) markerRefs.current.set(d.driverId, m);
                  else markerRefs.current.delete(d.driverId);
                }}
              >
                <Popup className="custom-leaflet-popup">
                  <div className="text-xs p-3 text-start space-y-2 font-sans" dir="rtl">
                    <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2">
                      <span className="font-bold text-sm text-foreground">{d.fullName}</span>
                      <KindBadge d={d} kind={kind} />
                    </div>
                    <div className="space-y-1 text-muted-foreground">
                      <div className="flex items-center justify-between gap-3">
                        <span>الهاتف</span>
                        <span className="flex items-center gap-2">
                          <span className="font-mono text-foreground" dir="ltr">{d.phone}</span>
                          <CallPill phone={d.phone} />
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span>المركبة</span>
                        <span className="text-foreground">
                          {[d.vehicleType, d.plateNumber].filter(Boolean).join(" · ") || "—"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span>آخر تحديث</span>
                        <span className="text-foreground">{relativeAr(d.recordedAt, now)}</span>
                      </div>
                    </div>
                    {d.activeOrderId && (
                      <div className="rounded-lg border border-border p-2 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-foreground font-mono">#{d.activeOrderNumber}</span>
                          <span className="text-muted-foreground">{orderStatusLabel(d.activeOrderStatus)}</span>
                        </div>
                        {d.activeRestaurantName && (
                          <div className="text-muted-foreground">{d.activeRestaurantName}</div>
                        )}
                        {canViewAudit && d.activeOrderNumber && (
                          <Link
                            to={`/logs/order?order=${encodeURIComponent(d.activeOrderNumber)}`}
                            className="text-primary font-semibold"
                          >
                            قصة الطلب
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>

        {/* Side list */}
        <div className="border rounded-lg bg-card flex flex-col h-[620px] min-h-0">
          <div className="p-3 space-y-2 border-b">
            <div className="flex items-center gap-1 p-0.5 rounded-lg border bg-muted/40 text-xs">
              {filterBtn("all", "الكل", online.length)}
              {filterBtn("available", "متاح", online.length - busyCount)}
              {filterBtn("busy", "في طلب", busyCount)}
            </div>
            <div className="relative">
              <Search className="absolute start-3 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                value={nameQuery}
                onChange={(e) => setNameQuery(e.target.value)}
                placeholder="بحث بالاسم..."
                className="h-9 ps-9 text-xs"
              />
            </div>
            {notice && <p className="text-xs text-warning-strong">{notice}</p>}
          </div>

          <div className="flex-1 overflow-y-auto divide-y">
            {isLoading ? (
              <p className="p-4 text-center text-xs text-muted-foreground">جارٍ التحميل...</p>
            ) : visibleOnline.length === 0 ? (
              <p className="p-4 text-center text-xs text-muted-foreground">
                {online.length === 0 ? "لا يوجد كباتن متصلون الآن" : "لا نتائج مطابقة"}
              </p>
            ) : (
              visibleOnline.map(({ d, kind }) => (
                <button
                  key={d.driverId}
                  type="button"
                  onClick={() => selectDriver(d)}
                  className="w-full text-start p-3 hover:bg-muted/60 transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground truncate">{d.fullName}</span>
                    <KindBadge d={d} kind={kind} />
                  </div>
                  <div className="text-xs text-muted-foreground flex items-center gap-1">
                    {hasLocation(d) ? (
                      <span>آخر تحديث {relativeAr(d.recordedAt, now)}</span>
                    ) : (
                      <span>بلا موقع</span>
                    )}
                    <Phone className="w-3 h-3 ms-auto" />
                    <span className="font-mono" dir="ltr">{d.phone}</span>
                  </div>
                </button>
              ))
            )}

            {offline.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() => setShowOffline((v) => !v)}
                  className="w-full flex items-center justify-between p-3 text-xs font-medium text-muted-foreground hover:bg-muted/60"
                >
                  <span>غير متصلين ({offline.length})</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${showOffline ? "rotate-180" : ""}`} />
                </button>
                {showOffline &&
                  visibleOffline.map(({ d }) => (
                    <div key={d.driverId} className="px-3 py-2 border-t flex items-center justify-between gap-2">
                      <span className="text-xs text-foreground truncate">{d.fullName}</span>
                      <span className="text-xs text-muted-foreground shrink-0">
                        آخر ظهور {relativeAr(d.lastSeenAt, now)}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
