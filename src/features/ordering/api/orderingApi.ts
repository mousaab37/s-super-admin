import { supabase } from "../../../lib/supabase/client";

export type OrderingReason = "manual" | "exception" | "hours" | null;

export interface OrderingStatus {
  accepting: boolean;
  reason: OrderingReason;
  message: string | null;
  resume_at: string | null;
}

export interface OrderingPause {
  active: boolean;
  message: string;
}

export interface OrderingHours {
  enabled: boolean;
  open: string;
  close: string;
  message: string;
}

export interface OrderingSettingRow<T> {
  value: T;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface OrderingSettings {
  pause: OrderingSettingRow<OrderingPause>;
  hours: OrderingSettingRow<OrderingHours>;
}

export interface ExceptionWindow {
  start: string;
  end: string;
}

export interface OrderingException {
  id: string;
  title: string;
  start_date: string;
  end_date: string;
  windows: ExceptionWindow[];
  message: string;
  is_active: boolean;
  created_at: string;
  updated_at: string | null;
}

export type ExceptionInput = Pick<
  OrderingException,
  "title" | "start_date" | "end_date" | "windows" | "message" | "is_active"
>;

const PAUSE_KEY = "ordering_pause";
const HOURS_KEY = "ordering_hours";

const DEFAULT_PAUSE: OrderingPause = { active: false, message: "" };
const DEFAULT_HOURS: OrderingHours = { enabled: false, open: "08:00", close: "00:00", message: "" };

export async function getOrderingStatus(): Promise<OrderingStatus> {
  const { data, error } = await supabase.rpc("ordering_status");
  if (error) throw error;
  const d = (data ?? {}) as Partial<OrderingStatus>;
  return {
    accepting: d.accepting !== false,
    reason: (d.reason as OrderingReason) ?? null,
    message: d.message ?? null,
    resume_at: d.resume_at ?? null,
  };
}

export async function getOrderingSettings(): Promise<OrderingSettings> {
  const { data, error } = await supabase
    .from("app_settings")
    .select("key, value, updated_at, updated_by")
    .in("key", [PAUSE_KEY, HOURS_KEY]);
  if (error) throw error;
  const rows = data ?? [];
  const pauseRow = rows.find((r) => r.key === PAUSE_KEY);
  const hoursRow = rows.find((r) => r.key === HOURS_KEY);
  return {
    pause: {
      value: { ...DEFAULT_PAUSE, ...(pauseRow?.value ?? {}) },
      updatedAt: pauseRow?.updated_at ?? null,
      updatedBy: pauseRow?.updated_by ?? null,
    },
    hours: {
      value: { ...DEFAULT_HOURS, ...(hoursRow?.value ?? {}) },
      updatedAt: hoursRow?.updated_at ?? null,
      updatedBy: hoursRow?.updated_by ?? null,
    },
  };
}

async function updateSetting(key: string, value: unknown, userId: string | null) {
  const { data, error } = await supabase
    .from("app_settings")
    .update({ value, updated_at: new Date().toISOString(), updated_by: userId })
    .eq("key", key)
    .select("key");
  if (error) throw error;
  if (!data || data.length === 0) {
    throw { code: "42501", message: "no row updated" };
  }
}

export const updateOrderingPause = (value: OrderingPause, userId: string | null) =>
  updateSetting(PAUSE_KEY, value, userId);

export const updateOrderingHours = (value: OrderingHours, userId: string | null) =>
  updateSetting(HOURS_KEY, value, userId);

export async function listExceptions(): Promise<OrderingException[]> {
  const { data, error } = await supabase
    .from("ordering_exceptions")
    .select("id, title, start_date, end_date, windows, message, is_active, created_at, updated_at")
    .order("start_date", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((r) => ({
    ...r,
    windows: Array.isArray(r.windows) ? (r.windows as ExceptionWindow[]) : [],
  })) as OrderingException[];
}

export async function createException(input: ExceptionInput): Promise<void> {
  const { error } = await supabase.from("ordering_exceptions").insert(input);
  if (error) throw error;
}

export async function updateException(id: string, input: Partial<ExceptionInput>): Promise<void> {
  const { data, error } = await supabase
    .from("ordering_exceptions")
    .update(input)
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data || data.length === 0) throw { code: "42501", message: "no row updated" };
}

export async function deleteException(id: string): Promise<void> {
  const { data, error } = await supabase
    .from("ordering_exceptions")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data || data.length === 0) throw { code: "42501", message: "no row deleted" };
}

/** يحوّل خطأ الخادم إلى رسالة عربية */
export function orderingErrorMessage(error: any): string {
  const msg: string = error?.message ?? "";
  if (msg.includes("INVALID_ORDERING_PAUSE")) return "اكتب رسالة الإيقاف.";
  if (msg.includes("INVALID_ORDERING_HOURS")) return "صيغة الساعات أو الرسالة غير صحيحة.";
  if (msg.includes("INVALID_EXCEPTION_WINDOW")) return "إحدى فترات الإيقاف غير صحيحة.";
  if (msg.includes("ordering_exceptions_dates")) return "تاريخ النهاية يجب ألا يسبق تاريخ البداية.";
  if (msg.includes("ordering_exceptions_windows")) return "عدد فترات الإيقاف يجب أن يكون من 1 إلى 12.";
  if (error?.code === "42501" || msg.includes("row-level security")) {
    return "ليست لديك صلاحية لهذه العملية.";
  }
  return "تعذّر الحفظ.";
}

export const REASON_LABELS: Record<string, string> = {
  manual: "إيقاف يدوي",
  exception: "استثناء",
  hours: "خارج ساعات الطلب",
};
