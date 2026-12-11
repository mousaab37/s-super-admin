import { BRAND_RED } from "../../../lib/brand";
import React, { useState, useEffect, useCallback } from "react";
import { MapContainer, TileLayer, Marker, Polygon as LPolygon, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { MapPin, Navigation, Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Badge } from "../../../components/ui/badge";
import { useZones } from "../../zones/hooks/useZones";
import { zoneColor } from "../../zones/zoneColors";
import { getServiceAreaAt } from "../api/restaurantsSupabaseApi";

interface RestaurantLocationPickerProps {
  latitude: number;
  longitude: number;
  onChange: (coords: { latitude: number; longitude: number }) => void;
  onAddressDetected?: (address: string) => void;
  currentAddress?: string;
  /** Saved area of the restaurant being edited (shown until the preview answers). */
  currentAreaName?: string | null;
}

// Major locations focused primarily on Deir ez-Zor (دير الزور) and key Syrian hubs
const DEIR_ALZOR_COORDS = { lat: 35.3359, lng: 40.1408 };

const SYRIAN_LOCATIONS = [
  { name: "دير الزور (المركز)", lat: 35.3359, lng: 40.1408, isPrimary: true },
  { name: "حي القصور", lat: 35.3375, lng: 40.1250 },
  { name: "حي الجورة", lat: 35.3320, lng: 40.1205 },
  { name: "حي الرشدية", lat: 35.3370, lng: 40.1340 },
  { name: "الكورنيش النهري", lat: 35.3420, lng: 40.1380 },
  { name: "حي الحميدية", lat: 35.3325, lng: 40.1450 },
  { name: "حي الموظفين", lat: 35.3300, lng: 40.1300 },
  { name: "الميادين", lat: 34.9198, lng: 40.4532 },
  { name: "البوكمال", lat: 34.4534, lng: 40.9164 },
  { name: "دمشق", lat: 33.5138, lng: 36.2765 },
  { name: "حلب", lat: 36.2021, lng: 37.1343 },
  { name: "حمص", lat: 34.7324, lng: 36.7137 },
];

// High precision neighborhood bounds for Deir ez-Zor city
const DEIR_EZ_ZOR_QUARTERS = [
  { name: "حي القصور", lat: 35.3375, lng: 40.1250, radius: 0.009 },
  { name: "حي الجورة", lat: 35.3320, lng: 40.1205, radius: 0.009 },
  { name: "حي الرشدية", lat: 35.3370, lng: 40.1340, radius: 0.007 },
  { name: "حي الحميدية", lat: 35.3325, lng: 40.1450, radius: 0.008 },
  { name: "الكورنيش النهري وشارع النهر", lat: 35.3420, lng: 40.1380, radius: 0.008 },
  { name: "شارع التكايا وسوق دير الزور", lat: 35.3390, lng: 40.1400, radius: 0.006 },
  { name: "شارع ستة عشر وبورسعيد", lat: 35.3360, lng: 40.1380, radius: 0.006 },
  { name: "حي الموظفين", lat: 35.3300, lng: 40.1300, radius: 0.007 },
  { name: "حي العمال", lat: 35.3260, lng: 40.1350, radius: 0.008 },
  { name: "حي الثورة", lat: 35.3305, lng: 40.1235, radius: 0.007 },
  { name: "حي الشيخ ياسين", lat: 35.3350, lng: 40.1420, radius: 0.007 },
  { name: "حي الجبيلة", lat: 35.3385, lng: 40.1350, radius: 0.007 },
  { name: "جزيرة الحويقة", lat: 35.3450, lng: 40.1420, radius: 0.010 },
  { name: "حي المطار القديم", lat: 35.3200, lng: 40.1500, radius: 0.010 },
  { name: "منطقة البغيلية", lat: 35.3620, lng: 40.1020, radius: 0.015 },
];

/**
 * Finds the closest Deir ez-Zor neighborhood if the coordinates are in Deir ez-Zor
 */
function findClosestDeirAlzorQuarter(lat: number, lng: number): string | null {
  // Approximate Deir ez-Zor bounding box
  if (lat >= 35.28 && lat <= 35.40 && lng >= 40.05 && lng <= 40.22) {
    let closest = DEIR_EZ_ZOR_QUARTERS[0];
    let minDistance = Number.MAX_VALUE;

    for (const q of DEIR_EZ_ZOR_QUARTERS) {
      const d = Math.hypot(lat - q.lat, lng - q.lng);
      if (d < minDistance) {
        minDistance = d;
        closest = q;
      }
    }
    // If within reasonable proximity of city center (approx 3 km)
    if (minDistance < 0.035) {
      return closest.name;
    }
  }
  return null;
}

// Custom Leaflet DivIcon for Restaurant Pin - Precisely anchored at clicked coordinates
function createRestaurantPinIcon() {
  return L.divIcon({
    className: "restaurant-map-pin",
    html: `
      <div style="width: 40px; height: 48px; position: relative; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; cursor: grab;" class="active:cursor-grabbing">
        <!-- Pin circular head (40x40) -->
        <div style="width: 40px; height: 40px; border-radius: 9999px; background-color: ${BRAND_RED}; color: white; border: 2.5px solid white; box-shadow: 0 4px 14px rgba(0,0,0,0.25); display: flex; align-items: center; justify-content: center; z-index: 2;">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 2h-3a3 3 0 0 0-3 3v14a3 3 0 0 0 3 3h3a3 3 0 0 0 3-3V5a3 3 0 0 0-3-3Z"/>
            <path d="M6 2v20"/>
            <path d="M6 14h3a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2H6"/>
          </svg>
        </div>
        <!-- Pin needle tip pointing down to exactly y = 48px, x = 20px -->
        <div style="width: 0; height: 0; border-left: 6px solid transparent; border-right: 6px solid transparent; border-top: 10px solid ${BRAND_RED}; margin-top: -3px; z-index: 1;"></div>
        <!-- Shadow contact dot directly under tip -->
        <div style="position: absolute; bottom: 0px; left: 17px; width: 6px; height: 2px; border-radius: 9999px; background-color: rgba(0,0,0,0.3); z-index: 0;"></div>
      </div>
    `,
    iconSize: [40, 48],
    iconAnchor: [20, 48],
    popupAnchor: [0, -48],
  });
}

function MapEventsController({
  onLocationChange,
}: {
  onLocationChange: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      onLocationChange(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function MapResizeHandler({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    const timer1 = setTimeout(() => map.invalidateSize(), 100);
    const timer2 = setTimeout(() => {
      map.invalidateSize();
      map.setView(center, map.getZoom());
    }, 350);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [map, center]);
  return null;
}

function PanToController({ coords }: { coords: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (coords) {
      map.setView(coords, 15, { animate: true });
    }
  }, [map, coords]);
  return null;
}

export const RestaurantLocationPicker: React.FC<RestaurantLocationPickerProps> = ({
  latitude,
  longitude,
  onChange,
  onAddressDetected,
  currentAddress,
  currentAreaName,
}) => {
  const zonesQ = useZones();
  const activeZones = (zonesQ.data ?? []).filter((z) => z.isActive);
  const [areaPreview, setAreaPreview] = useState<
    { status: "loading" } | { status: "error" } | { status: "in"; name: string } | { status: "out" }
  >({ status: "loading" });

  // Ensure default coordinates default to Deir ez-Zor
  const validLat =
    latitude && latitude >= 31.5 && latitude <= 37.5 ? latitude : DEIR_ALZOR_COORDS.lat;
  const validLng =
    longitude && longitude >= 35.0 && longitude <= 42.5 ? longitude : DEIR_ALZOR_COORDS.lng;

  const [markerPos, setMarkerPos] = useState<[number, number]>([validLat, validLng]);
  const [panTarget, setPanTarget] = useState<[number, number] | null>(null);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [detectedAddress, setDetectedAddress] = useState<string>("");
  const [isLocating, setIsLocating] = useState(false);

  // Sync external coords
  useEffect(() => {
    if (latitude && longitude && (latitude !== markerPos[0] || longitude !== markerPos[1])) {
      if (latitude >= 31.5 && latitude <= 37.5 && longitude >= 35.0 && longitude <= 42.5) {
        setMarkerPos([latitude, longitude]);
      }
    }
  }, [latitude, longitude]);

  // Preview which service area contains the pin (debounced). The server decides on save.
  useEffect(() => {
    let cancelled = false;
    setAreaPreview({ status: "loading" });
    const timer = setTimeout(async () => {
      try {
        const res = await getServiceAreaAt(markerPos[0], markerPos[1]);
        if (cancelled) return;
        setAreaPreview(res ? { status: "in", name: res.areaName } : { status: "out" });
      } catch {
        if (!cancelled) setAreaPreview({ status: "error" });
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [markerPos]);

  // Enhanced Reverse Geocoding in Arabic: Extracts street, neighborhood, landmark and city
  const reverseGeocode = useCallback(
    async (lat: number, lng: number) => {
      setIsGeocoding(true);
      try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=ar`;
        const res = await fetch(url, {
          headers: {
            "Accept-Language": "ar,ar-SY,en;q=0.5",
          },
        });
        if (!res.ok) throw new Error("Geocoding failed");
        const data = await res.json();

        // 1. Check if the pin is within Deir ez-Zor to get local neighborhood accurately
        const localDeirAlzorQuarter = findClosestDeirAlzorQuarter(lat, lng);

        let finalFormattedAddress = "";

        if (data && data.address) {
          const addr = data.address;

          // Detailed components
          const specificPlace =
            data.name ||
            addr.amenity ||
            addr.shop ||
            addr.building ||
            addr.tourism ||
            addr.office ||
            "";

          const street =
            addr.road ||
            addr.pedestrian ||
            addr.street ||
            addr.footway ||
            addr.path ||
            addr.residential ||
            "";

          let quarter =
            addr.neighbourhood ||
            addr.quarter ||
            addr.suburb ||
            addr.city_district ||
            addr.district ||
            "";

          // If OSM quarter is missing or generic and we are in Deir ez-Zor, use the precise neighborhood
          if ((!quarter || quarter.includes("ناحية") || quarter.includes("منطقة")) && localDeirAlzorQuarter) {
            quarter = localDeirAlzorQuarter;
          }

          let city =
            addr.city ||
            addr.town ||
            addr.village ||
            addr.municipality ||
            (localDeirAlzorQuarter ? "دير الزور" : "") ||
            addr.governorate ||
            "";

          // Clean repetitive words
          if (city.includes("منطقة") || city.includes("محافظة") || city.includes("ناحية")) {
            city = city.replace(/(منطقة|محافظة|ناحية)\s*/g, "").trim();
          }

          // Build parts in natural Arabic order: [Place / Landmark, Street, Quarter / Neighborhood, City]
          const parts: string[] = [];
          if (specificPlace && !parts.includes(specificPlace)) parts.push(specificPlace);
          if (street && !parts.includes(street)) parts.push(street);
          if (quarter && !parts.includes(quarter) && quarter !== city) parts.push(quarter);
          if (city && !parts.includes(city)) parts.push(city);

          if (parts.length > 0) {
            finalFormattedAddress = parts.join("، ");
          } else if (data.display_name) {
            // Parse display_name cleanly
            const rawParts = data.display_name
              .split(",")
              .map((p: string) => p.trim())
              .filter((p: string) => {
                if (!p) return false;
                if (/^\d+$/.test(p)) return false; // zip code
                if (p === "سوريا" || p === "Syria") return false;
                if (p.includes("ناحية") || p.includes("منطقة دير الزور")) return false;
                return true;
              });

            if (localDeirAlzorQuarter && !rawParts.some((p: string) => p.includes(localDeirAlzorQuarter))) {
              rawParts.unshift(localDeirAlzorQuarter);
            }

            finalFormattedAddress = rawParts.slice(0, 3).join("، ");
          }
        }

        // Ultimate fallback for Deir ez-Zor coordinates
        if (!finalFormattedAddress && localDeirAlzorQuarter) {
          finalFormattedAddress = `${localDeirAlzorQuarter}، دير الزور`;
        } else if (!finalFormattedAddress) {
          finalFormattedAddress = "دير الزور، سوريا";
        }

        setDetectedAddress(finalFormattedAddress);
        if (onAddressDetected) {
          onAddressDetected(finalFormattedAddress);
        }
      } catch (err) {
        console.warn("Reverse geocode error:", err);
        // Fallback gracefully without breaking
        const fallbackQuarter = findClosestDeirAlzorQuarter(lat, lng);
        const fallbackAddress = fallbackQuarter
          ? `${fallbackQuarter}، دير الزور`
          : "دير الزور، سوريا";
        setDetectedAddress(fallbackAddress);
        if (onAddressDetected) {
          onAddressDetected(fallbackAddress);
        }
      } finally {
        setIsGeocoding(false);
      }
    },
    [onAddressDetected]
  );

  const handleLocationUpdate = (lat: number, lng: number, fetchAddress = true) => {
    setMarkerPos([lat, lng]);
    onChange({ latitude: lat, longitude: lng });
    if (fetchAddress) {
      reverseGeocode(lat, lng);
    }
  };

  const handleCitySelect = (loc: (typeof SYRIAN_LOCATIONS)[0]) => {
    setMarkerPos([loc.lat, loc.lng]);
    setPanTarget([loc.lat, loc.lng]);
    handleLocationUpdate(loc.lat, loc.lng, true);
  };

  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) return;
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setMarkerPos([lat, lng]);
        setPanTarget([lat, lng]);
        handleLocationUpdate(lat, lng, true);
        setIsLocating(false);
      },
      () => {
        setIsLocating(false);
      },
      { timeout: 8000 }
    );
  };

  return (
    <div className="space-y-2 w-full max-w-full min-w-0 box-border">
      {/* Header and City Shortcuts */}
      <div className="flex flex-wrap items-center justify-between gap-2 w-full max-w-full min-w-0">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <MapPin className="w-4 h-4 text-primary shrink-0" />
          <span>تحديد موقع المطعم على خريطة دير الزور وسوريا *</span>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleGetCurrentLocation}
          disabled={isLocating}
          className="h-7 text-xs gap-1 px-2.5 text-muted-foreground hover:text-foreground shrink-0"
        >
          {isLocating ? (
            <Loader2 className="w-3 h-3 animate-spin text-primary" />
          ) : (
            <Navigation className="w-3 h-3 text-primary" />
          )}
          <span>موقعي الحالي</span>
        </Button>
      </div>

      {/* Quick location jump badges */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs select-none scrollbar-none w-full max-w-full min-w-0">
        <span className="text-muted-foreground shrink-0 text-xs font-medium">أحياء ومناطق دير الزور:</span>
        {SYRIAN_LOCATIONS.map((loc) => (
          <button
            key={loc.name}
            type="button"
            onClick={() => handleCitySelect(loc)}
            className={`px-2.5 py-1 rounded-md border text-xs transition-colors shrink-0 cursor-pointer ${
              loc.isPrimary
                ? "bg-primary/10 border-primary/40 text-primary font-semibold"
                : "border-border bg-card text-muted-foreground hover:border-primary hover:text-primary hover:bg-primary/5"
            }`}
          >
            {loc.name}
          </button>
        ))}
      </div>

      {/* Leaflet Map Canvas - Clean, interactive without showing raw coordinates */}
      <div className="relative w-full max-w-full h-[240px] rounded-lg overflow-hidden border border-border bg-muted min-w-0">
        <MapContainer
          center={markerPos}
          zoom={14}
          scrollWheelZoom={true}
          className="w-full h-full z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {activeZones.map((z, i) =>
            z.parts.map((part, pi) => (
              <LPolygon
                key={`${z.id}-${pi}`}
                positions={part}
                interactive={false}
                pathOptions={{
                  color: zoneColor(i, true),
                  weight: 2,
                  fillColor: zoneColor(i, true),
                  fillOpacity: 0.12,
                }}
              />
            ))
          )}

          <Marker
            position={markerPos}
            icon={createRestaurantPinIcon()}
            draggable={true}
            eventHandlers={{
              dragend: (e) => {
                const marker = e.target;
                const pos = marker.getLatLng();
                handleLocationUpdate(pos.lat, pos.lng, true);
              },
            }}
          />

          <MapEventsController onLocationChange={handleLocationUpdate} />
          <MapResizeHandler center={markerPos} />
          <PanToController coords={panTarget} />
        </MapContainer>

        {/* Floating guidance overlay */}
        <div className="absolute top-2.5 end-2.5 z-[400] bg-background/90 px-2.5 py-1 rounded-lg border text-xs text-foreground font-medium flex items-center gap-1.5 pointer-events-none">
          <span className="w-2 h-2 rounded-full bg-success animate-pulse motion-reduce:animate-none" />
          <span>انقر على الخريطة أو اسحب المؤشر لتحديد موقع المطعم</span>
        </div>

        {/* Loading geocode overlay */}
        {isGeocoding && (
          <div className="absolute bottom-2.5 start-2.5 z-[400] bg-background/95 px-2.5 py-1.5 rounded-lg border text-xs text-foreground flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
            <span>جارٍ استخراج تفاصيل الحي والشارع بالعربية...</span>
          </div>
        )}
      </div>

      {/* Service area preview (informational only; the server enforces) */}
      {areaPreview.status === "in" && (
        <div className="p-2 rounded-lg border bg-success/5 border-success/20 text-xs font-semibold text-success-strong">
          داخل منطقة: {areaPreview.name}
        </div>
      )}
      {areaPreview.status === "out" && (
        <div className="p-2 rounded-lg border bg-warning/10 border-warning/30 text-xs font-semibold text-warning-strong">
          خارج كل مناطق الخدمة
        </div>
      )}
      {areaPreview.status === "loading" && currentAreaName && (
        <div className="p-2 rounded-lg border bg-muted/30 text-xs text-muted-foreground">
          المنطقة: {currentAreaName}
        </div>
      )}

      {/* Confirmation and Address Feedback - Clean Arabic format, NO coordinates shown to front end */}
      <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg border bg-success/5 border-success/20 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <CheckCircle2 className="w-4 h-4 text-success-strong shrink-0" />
          <div className="min-w-0">
            <p className="font-semibold text-success-strong text-xs">
              تم تحديد موقع المطعم وتعبئة العنوان تلقائياً
            </p>
            <p className="text-xs text-foreground font-medium truncate mt-0.5">
              {detectedAddress || currentAddress || "دير الزور، سوريا"}
            </p>
          </div>
        </div>

        <Badge variant="success" className="shrink-0 font-medium">
          موقع دقيق على الخريطة ✓
        </Badge>
      </div>
    </div>
  );
};
