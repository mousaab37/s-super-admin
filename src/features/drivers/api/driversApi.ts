import { supabase } from "../../../lib/supabase/client";

export type DriverRow = {
  id: string;
  fullName: string;
  phone: string;
  username: string | null;
  isActive: boolean;
  isApproved: boolean;
  createdAt: string;
  isOnline: boolean;
  onlineSince: string | null;
  vehicleType: string | null;
  plateNumber: string | null;
  completedDeliveries: number;
  activeOrderNumber: string | null;
  acceptance: DriverAcceptance | null;
};

function mapDriverRpcError(error: { code?: string; message?: string }): string {
  const text = `${error.code ?? ""} ${error.message ?? ""}`;
  if (text.includes("FORBIDDEN")) return "تغيير حالة الحساب للمشرف العام فقط";
  if (text.includes("REASON_REQUIRED")) return "اكتب سبباً من 5 أحرف على الأقل";
  if (text.includes("USER_NOT_FOUND")) return "الكابتن غير موجود";
  if (text.includes("CANNOT_CHANGE_SELF")) return "لا يمكنك تغيير حالة حسابك";
  if (error.code === "42501") return "ليست لديك صلاحية لهذه العملية.";
  return "تعذّر تغيير حالة الحساب";
}

export type AcceptanceLevel = "none" | "warning" | "blocked";

export type DriverAcceptance = {
  driverId: string;
  accepted: number;
  counted: number;
  /** null إذا لم يُحسب أي عرض */
  rate: number | null;
  level: AcceptanceLevel;
  resetAt: string | null;
};

function mapAcceptanceError(error: { code?: string; message?: string }): string {
  const text = `${error.code ?? ""} ${error.message ?? ""}`;
  if (text.includes("REASON_REQUIRED")) return "اكتب سبباً من 3 أحرف على الأقل";
  if (text.includes("ACCOUNT_NOT_FOUND")) return "الكابتن غير موجود";
  if (error.code === "42501") return "ليست لديك صلاحية لهذه العملية.";
  return "تعذّر تصفير نسبة القبول";
}

export const driversApi = {
  /** نسبة القبول لكل كابتن (تُحسب على الخادم) */
  async getDriversAcceptance(): Promise<Map<string, DriverAcceptance>> {
    const { data, error } = await supabase.rpc("admin_driver_acceptance");
    if (error) throw error;
    const map = new Map<string, DriverAcceptance>();
    for (const r of (data as any[] | null) || []) {
      const id = String(r.driver_id);
      map.set(id, {
        driverId: id,
        accepted: Number(r.accepted ?? 0),
        counted: Number(r.counted ?? 0),
        rate: r.rate == null ? null : Number(r.rate),
        level: (r.level as AcceptanceLevel) ?? "none",
        resetAt: r.reset_at ?? null,
      });
    }
    return map;
  },

  async resetAcceptance(driverId: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc("admin_reset_driver_acceptance", {
      p_driver_id: driverId,
      p_reason: reason.trim(),
    });
    if (error) throw new Error(mapAcceptanceError(error));
  },

  async getDrivers(): Promise<DriverRow[]> {
    const { data: profiles, error } = await supabase
      .from("profiles")
      .select(
        "id, full_name, phone, username, avatar_url, is_active, is_approved, created_at",
      )
      .eq("role", "driver");

    if (error) throw error;
    const list = profiles || [];
    if (list.length === 0) return [];

    const ids = list.map((p) => String(p.id));

    const [dpRes, ordersRes, posRes, accRes] = await Promise.all([
      supabase
        .from("driver_profiles")
        .select("driver_id, is_online, online_since, vehicle_type, plate_number")
        .in("driver_id", ids),
      supabase
        .from("orders")
        .select("driver_id")
        .eq("status", "delivered")
        .in("driver_id", ids),
      supabase.rpc("admin_driver_positions"),
      driversApi.getDriversAcceptance().catch((err) => {
        console.warn("Failed to load driver acceptance:", err?.message);
        return new Map<string, DriverAcceptance>();
      }),
    ]);

    if (dpRes.error) console.warn("Failed to load driver profiles:", dpRes.error.message);
    if (ordersRes.error) console.warn("Failed to load delivered orders:", ordersRes.error.message);
    if (posRes.error) console.warn("Failed to load driver positions:", posRes.error.message);

    const dpById = new Map<string, any>();
    for (const d of dpRes.data || []) dpById.set(String(d.driver_id), d);

    const deliveredById = new Map<string, number>();
    for (const o of ordersRes.data || []) {
      const key = String(o.driver_id);
      deliveredById.set(key, (deliveredById.get(key) || 0) + 1);
    }

    const activeById = new Map<string, string>();
    for (const p of (posRes.data as any[] | null) || []) {
      if (p?.active_order_number != null && p?.active_order_number !== "") {
        activeById.set(String(p.driver_id ?? p.id), String(p.active_order_number));
      }
    }

    return list
      .map((p): DriverRow => {
        const id = String(p.id);
        const dp = dpById.get(id);
        return {
          id,
          fullName: p.full_name || "كابتن",
          phone: p.phone || "",
          username: p.username || null,
          isActive: Boolean(p.is_active),
          isApproved: Boolean(p.is_approved),
          createdAt: p.created_at,
          isOnline: Boolean(dp?.is_online),
          onlineSince: dp?.online_since || null,
          vehicleType: dp?.vehicle_type || null,
          plateNumber: dp?.plate_number || null,
          completedDeliveries: deliveredById.get(id) || 0,
          activeOrderNumber: activeById.get(id) ?? null,
          acceptance: accRes.get(id) ?? null,
        };
      })
      .sort((a, b) => {
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        return a.fullName.localeCompare(b.fullName, "ar");
      });
  },

  async setDriverActive(id: string, isActive: boolean, reason: string): Promise<void> {
    const { error } = await supabase.rpc("admin_set_user_active", {
      p_user_id: id,
      p_is_active: isActive,
      p_reason: reason.trim(),
    });
    if (error) throw new Error(mapDriverRpcError(error));
  },
};
