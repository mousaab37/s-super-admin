import React, { useState, useEffect, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import {
  Bike,
  Navigation,
  Phone,
  MessageCircle,
  ShoppingBag,
  Coins,
  RefreshCw,
  Compass,
  Radio,
} from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { formatCurrency } from "../../../lib/utils";
import { useMockStore } from "../../../services/mock/mockStore";
import type { DriverWithStats, DriverStatus } from "../../../types";

// Create custom leaflet DivIcon for each courier
function createCourierIcon(status: DriverStatus, isMotorcycle: boolean) {
  const bgClass =
    status === "available"
      ? "bg-emerald-500 text-white border-white"
      : status === "on_delivery"
      ? "bg-orange-500 text-white border-white animate-pulse"
      : "bg-slate-500 text-white border-white";

  const ringClass =
    status === "available"
      ? "ring-4 ring-emerald-500/20"
      : status === "on_delivery"
      ? "ring-4 ring-orange-500/30"
      : "";

  return L.divIcon({
    className: "custom-leaflet-marker",
    html: `
      <div class="relative flex items-center justify-center w-8 h-8 rounded-full shadow-lg border-2 ${bgClass} ${ringClass}">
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
}

// Controller to smoothly pan the map to selected driver
function MapViewController({ targetCoords }: { targetCoords: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (targetCoords) {
      map.flyTo(targetCoords, 15, { duration: 1.2 });
    }
  }, [targetCoords, map]);
  return null;
}

export const DriversLiveMap: React.FC = () => {
  const { drivers, updateDriverLocation } = useMockStore();
  const [filter, setFilter] = useState<"all" | DriverStatus>("all");
  const [selectedDriver, setSelectedDriver] = useState<DriverWithStats | null>(null);
  const [isLiveDriftActive, setIsLiveDriftActive] = useState(true);

  // Default Tripoli coordinates
  const TRIPOLI_CENTER: [number, number] = [32.8872, 13.1913];

  const filteredDrivers = useMemo(() => {
    return drivers.filter((d) => {
      if (filter === "all") return true;
      return d.currentStatus === filter;
    });
  }, [drivers, filter]);

  // Simulate smooth GPS heartbeat / Realtime broadcast updates for moving drivers
  useEffect(() => {
    if (!isLiveDriftActive) return;

    const interval = setInterval(() => {
      drivers.forEach((d) => {
        if (d.currentStatus === "on_delivery" || d.currentStatus === "available") {
          // Micro-drift simulation (+/- 0.0003 deg ~ 30 meters)
          const latDrift = (Math.random() - 0.5) * 0.0004;
          const lngDrift = (Math.random() - 0.5) * 0.0004;
          updateDriverLocation(
            d.id,
            d.currentLocation.latitude + latDrift,
            d.currentLocation.longitude + lngDrift
          );
        }
      });
    }, 4500);

    return () => clearInterval(interval);
  }, [drivers, isLiveDriftActive, updateDriverLocation]);

  return (
    <div className="space-y-4">
      {/* Top Filter and Live Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-0.5 rounded-lg border bg-muted/40 text-xs">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
              filter === "all"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            كافة الكباتن ({drivers.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("on_delivery")}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors gap-1.5 inline-flex items-center ${
              filter === "on_delivery"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-orange-500 animate-ping" />
            <span>في مهمة توصيل ({drivers.filter((d) => d.currentStatus === "on_delivery").length})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilter("available")}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors gap-1.5 inline-flex items-center ${
              filter === "available"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>متاح وجاهز للطلب ({drivers.filter((d) => d.currentStatus === "available").length})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilter("offline")}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
              filter === "offline"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            غير متصل ({drivers.filter((d) => d.currentStatus === "offline").length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground px-2 py-1 rounded border bg-background">
            <Radio className={`w-3.5 h-3.5 text-emerald-500 ${isLiveDriftActive ? "animate-pulse" : ""}`} />
            <span>بث الإحداثيات الحية (Realtime Broadcast)</span>
          </div>
        </div>
      </div>

      {/* Interactive Map Container - Full Width */}
      <div className="w-full border rounded-2xl overflow-hidden shadow-xs relative h-[620px] bg-muted/20 z-0 isolate">
        <MapContainer
            center={TRIPOLI_CENTER}
            zoom={13}
            scrollWheelZoom={true}
            className="w-full h-full z-0 isolate"
            style={{ width: "100%", height: "100%" }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <MapViewController
              targetCoords={
                selectedDriver
                  ? [selectedDriver.currentLocation.latitude, selectedDriver.currentLocation.longitude]
                  : null
              }
            />

            {filteredDrivers.map((driver) => {
              const isMoto = driver.vehicleType.includes("دراجة");
              const icon = createCourierIcon(driver.currentStatus, isMoto);

              return (
                <Marker
                  key={driver.id}
                  position={[driver.currentLocation.latitude, driver.currentLocation.longitude]}
                  icon={icon}
                  eventHandlers={{
                    click: () => setSelectedDriver(driver),
                  }}
                >
                  <Popup className="custom-leaflet-popup">
                    <div className="text-xs p-3 text-start space-y-2.5 font-sans bg-card text-card-foreground rounded-2xl" dir="rtl">
                      <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                            {driver.fullName.charAt(0)}
                          </div>
                          <div>
                            <span className="font-bold text-xs text-foreground block">{driver.fullName}</span>
                            <span className="text-[10px] text-muted-foreground">{driver.vehicleType}</span>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-medium border bg-transparent ${
                            driver.currentStatus === "available"
                              ? "border-emerald-500 text-emerald-600 dark:text-emerald-400"
                              : driver.currentStatus === "on_delivery"
                              ? "border-amber-500 text-amber-600 dark:text-amber-400 font-bold"
                              : "border-slate-400 text-slate-600 dark:text-slate-400"
                          }`}
                        >
                          {driver.currentStatus === "available"
                            ? "متاح"
                            : driver.currentStatus === "on_delivery"
                            ? "في مهمة"
                            : "غير متصل"}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-muted-foreground text-[11px] bg-card p-2 rounded-lg border border-border">
                        <div className="flex items-center justify-between">
                          <span>الهاتف:</span>
                          <span className="font-mono text-foreground font-medium" dir="ltr">{driver.phone}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>العهدة باليد:</span>
                          <span className="font-mono font-bold text-foreground">{formatCurrency(driver.cashInHand)}</span>
                        </div>
                        {driver.currentOrderNumber && (
                          <div className="flex items-center justify-between pt-1 border-t border-border/60 text-primary font-bold">
                            <span>الطلب الجاري:</span>
                            <span className="font-mono">#{driver.currentOrderNumber}</span>
                          </div>
                        )}
                      </div>

                      <div className="pt-1 flex items-center gap-2">
                        <a
                          href={`tel:${driver.phone}`}
                          className="flex-1 text-center py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-muted text-foreground text-[11px] font-semibold transition-colors flex items-center justify-center gap-1 bg-transparent"
                        >
                          <Phone className="w-3 h-3 text-muted-foreground" />
                          <span>اتصال</span>
                        </a>
                        <a
                          href={`https://wa.me/${driver.phone.replace(/[^0-9]/g, "")}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 text-center py-1.5 rounded-lg border border-emerald-600 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 text-[11px] font-semibold transition-colors flex items-center justify-center gap-1 bg-transparent"
                        >
                          <MessageCircle className="w-3 h-3 text-emerald-600" />
                          <span>واتساب</span>
                        </a>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
        </div>
      </div>
  );
};
