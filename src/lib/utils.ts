import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// لغة العرض الموحّدة: عربي سوري بأرقام لاتينية 0-9
export const APP_LOCALE = "ar-SY-u-nu-latn";

const ARABIC_INDIC_ZERO = 0x0660;
const PERSIAN_ZERO = 0x06f0;

/** يحوّل الأرقام العربية المشرقية (٠-٩) والفارسية (۰-۹) إلى 0-9. */
export function toLatinDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (ch) => {
    const code = ch.charCodeAt(0);
    return String(code >= PERSIAN_ZERO ? code - PERSIAN_ZERO : code - ARABIC_INDIC_ZERO);
  });
}

const foldForSearch = (value: string) =>
  toLatinDigits(value)
    .trim()
    .toLowerCase()
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[\u064B-\u0652\u0640]/g, "");

/** بحث يتجاهل الهمزات والتاء المربوطة والتشكيل، ويطابق 09.. مع +9639..؛ نفس قواعد admin_search_match على الخادم. */
export function matchesSearch(query: string, ...fields: unknown[]): boolean {
  const q = foldForSearch(query).replace(/^#+/, "");
  if (!q) return true;
  const texts = fields.filter((f) => f !== null && f !== undefined).map(String);
  if (texts.some((text) => foldForSearch(text).includes(q))) return true;
  if (!/^[+0-9 ()-]+$/.test(q)) return false;
  const digits = q.replace(/\D/g, "").replace(/^(00963|963|0)/, "");
  if (digits.length < 2) return false;
  // 9 أرقام فأكثر: هاتف، وليس مبلغاً أو عدداً
  return texts.map((text) => text.replace(/\D/g, "")).some((d) => d.length >= 9 && d.includes(digits));
}

/** رقم بفواصل آلاف وأرقام لاتينية (للمحاور والعدّادات). */
export function formatNumber(n: number): string {
  return new Intl.NumberFormat(APP_LOCALE, { notation: "compact", maximumFractionDigits: 1 }).format(n);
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
    return `${amount.toLocaleString(APP_LOCALE, { maximumFractionDigits: maxFractionDigits })} ل.س`;
  }
}

export function formatCurrency(amount: number, currency: Currency = "SYP", locale = APP_LOCALE): string {
  return formatMoney(amount, 0, currency, locale);
}

// للمبالغ الدقيقة فقط (العمولات)، وقد تحمل كسوراً مثل 7.5
export function formatCurrencyExact(amount: number, currency: Currency = "SYP", locale = APP_LOCALE): string {
  return formatMoney(amount, 2, currency, locale);
}

export function formatDate(date: string | Date, locale = "ar"): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "ar" ? APP_LOCALE : "en-US", {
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
  return new Intl.DateTimeFormat(APP_LOCALE, {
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
  return new Intl.DateTimeFormat(locale === "ar" ? APP_LOCALE : "en-US", {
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

// ISO أو Date → "YYYY-MM-DD" حسب تقويم دمشق. القيمة الفارغة تبقى فارغة؛ من يريد اليوم يمرّر new Date().
export function toDamascusDateInput(value: string | Date | null | undefined): string {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Damascus" }).format(date);
}

/** للتعديل: يوم لم يتغير يعيد القيمة المحفوظة بوقتها، والممسوح null، وما لم يوجد أصلاً undefined */
export function keepStoredDate(input: string, stored: string | undefined): string | null | undefined {
  return input === toDamascusDateInput(stored) ? stored : input || null;
}

/** @internal يحوّل مدخل نموذج (YYYY-MM-DD أو ISO) إلى ISO؛ التاريخ فقط يُفسَّر بتوقيت دمشق. */
export function dateInputToIso(value: string, edge: "start" | "end"): string {
  if (DATE_ONLY_RE.test(value)) {
    return edge === "start" ? damascusDayStartIso(value) : damascusDayEndIso(value);
  }
  return new Date(value).toISOString();
}
