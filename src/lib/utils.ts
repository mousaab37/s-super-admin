import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type Currency = "SYP" | "USD" | "LYD";

function formatMoney(amount: number, maxFractionDigits: number, currency: Currency, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: maxFractionDigits,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString("ar-SY", { maximumFractionDigits: maxFractionDigits })} ل.س`;
  }
}

export function formatCurrency(amount: number, currency: Currency = "SYP", locale = "ar-SY"): string {
  return formatMoney(amount, 0, currency, locale);
}

// للمبالغ الدقيقة فقط (العمولات)، وقد تحمل كسوراً مثل 7.5
export function formatCurrencyExact(amount: number, currency: Currency = "SYP", locale = "ar-SY"): string {
  return formatMoney(amount, 2, currency, locale);
}

export function formatDate(date: string | Date, locale = "ar"): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-SY" : "en-US", {
    timeZone: "Asia/Damascus",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatDamascusDate(date: string | Date): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-SY", {
    timeZone: "Asia/Damascus",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
}

export function formatTime(date: string | Date, locale = "ar"): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-SY" : "en-US", {
    timeZone: "Asia/Damascus",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

// "2026-12-01" → "2026-12-01T00:00:00+03:00" (سوريا UTC+3 طوال السنة)
export function damascusDayStartIso(dateOnly: string): string {
  return new Date(`${dateOnly}T00:00:00+03:00`).toISOString();
}

// "2026-12-01" → "2026-12-01T23:59:59+03:00"
export function damascusDayEndIso(dateOnly: string): string {
  return new Date(`${dateOnly}T23:59:59+03:00`).toISOString();
}

// ISO أو Date → "YYYY-MM-DD" حسب تقويم دمشق. بلا معامل: تاريخ اليوم في دمشق.
export function toDamascusDateInput(value?: string | Date | null): string {
  const date = value === undefined ? new Date() : value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Damascus" }).format(date);
}

/** @internal يحوّل مدخل نموذج (YYYY-MM-DD أو ISO) إلى ISO؛ التاريخ فقط يُفسَّر بتوقيت دمشق. */
export function dateInputToIso(value: string, edge: "start" | "end"): string {
  if (DATE_ONLY_RE.test(value)) {
    return edge === "start" ? damascusDayStartIso(value) : damascusDayEndIso(value);
  }
  return new Date(value).toISOString();
}
