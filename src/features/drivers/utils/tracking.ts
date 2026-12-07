import { useEffect, useState } from "react";
import { STALE_LOCATION_MINUTES, type DriverPosition } from "../api/driversApi";
import { APP_LOCALE } from "../../../lib/utils";

export type TrackingKind = "busy" | "available" | "stale" | "offline";

export const hasLocation = (d: DriverPosition): boolean => d.latitude != null && d.longitude != null;

export function isStaleLocation(d: DriverPosition, now: number): boolean {
  if (!d.recordedAt) return false;
  return now - new Date(d.recordedAt).getTime() > STALE_LOCATION_MINUTES * 60_000;
}

export function trackingKind(d: DriverPosition, now: number): TrackingKind {
  if (!d.isOnline) return "offline";
  if (hasLocation(d) && isStaleLocation(d, now)) return "stale";
  return d.activeOrderId ? "busy" : "available";
}

export const KIND_ORDER: Record<TrackingKind, number> = { busy: 0, available: 1, stale: 2, offline: 3 };

/** «قبل 20 ثانية» */
export function relativeAr(iso: string | null | undefined, now: number): string {
  if (!iso) return "—";
  const sec = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (sec < 60) return `قبل ${sec} ثانية`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `قبل ${min} دقيقة`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `قبل ${hr} ساعة`;
  return `قبل ${Math.floor(hr / 24)} يوم`;
}

/** الوقت الحالي بالميلي ثانية، يتجدد دورياً لتحديث النصوص النسبية */
export function useNow(intervalMs = 5_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function damascusTime(ms: number): string {
  return new Intl.DateTimeFormat(APP_LOCALE, {
    timeZone: "Asia/Damascus",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(ms));
}
