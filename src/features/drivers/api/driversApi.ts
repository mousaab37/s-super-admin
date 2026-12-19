import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../../lib/supabase/client";
import { COMMON_RPC_ERROR_MESSAGES, mapRpcError, type RpcErrorMessages } from "../../../lib/http/rpcErrorMap";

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
  vehicleTypeId: string | null;
  plateNumber: string | null;
  completedDeliveries: number;
  activeOrderNumber: string | null;
  acceptance: DriverAcceptance | null;
  rating: DriverRating | null;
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

export type DriverRating = {
  driverId: string;
  /** null إذا لم يوجد تقييم */
  avgRating: number | null;
  ratingCount: number;
  /** التقييمات الجديدة منذ آخر رفع حظر، أو null إن لم يُرفع قط */
  sinceUnblock: number | null;
  level: AcceptanceLevel;
  unblockedAt: string | null;
};

const ACCEPTANCE_ERROR_MESSAGES: RpcErrorMessages = [
  ["ACCOUNT_NOT_FOUND", "الكابتن غير موجود"],
  ...COMMON_RPC_ERROR_MESSAGES,
];

const RATING_ERROR_MESSAGES: RpcErrorMessages = [
  ["ACCOUNT_NOT_FOUND", "الكابتن غير موجود"],
  ...COMMON_RPC_ERROR_MESSAGES,
];

export const driversApi = {
  /** متوسط تقييم كل كابتن وحالته (يُحسب على الخادم) */
  async getDriversRatingSummary(): Promise<Map<string, DriverRating>> {
    const { data, error } = await supabase.rpc("admin_driver_ratings_summary");
    if (error) throw error;
    const map = new Map<string, DriverRating>();
    for (const r of (data as any[] | null) || []) {
      const id = String(r.driver_id);
      map.set(id, {
        driverId: id,
        avgRating: r.avg_rating == null ? null : Number(r.avg_rating),
        ratingCount: Number(r.rating_count ?? 0),
        sinceUnblock: r.since_unblock == null ? null : Number(r.since_unblock),
        level: (r.level as AcceptanceLevel) ?? "none",
        unblockedAt: r.unblocked_at ?? null,
      });
    }
    return map;
  },

  async unblockRating(driverId: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc("admin_unblock_driver_rating", {
      p_driver_id: driverId,
      p_reason: reason.trim(),
    });
    if (error) throw mapRpcError(error, RATING_ERROR_MESSAGES, "تعذّر رفع حظر التقييم");
  },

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
    if (error) throw mapRpcError(error, ACCEPTANCE_ERROR_MESSAGES, "تعذّر تصفير نسبة القبول");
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

    const [dpRes, ordersRes, posRes, accRes, ratingRes] = await Promise.all([
      supabase
        .from("driver_profiles")
        .select("driver_id, is_online, online_since, vehicle_type, vehicle_type_id, plate_number")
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
      driversApi.getDriversRatingSummary().catch((err) => {
        console.warn("Failed to load driver ratings:", err?.message);
        return new Map<string, DriverRating>();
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
          vehicleTypeId: dp?.vehicle_type_id ? String(dp.vehicle_type_id) : null,
          plateNumber: dp?.plate_number || null,
          completedDeliveries: deliveredById.get(id) || 0,
          activeOrderNumber: activeById.get(id) ?? null,
          acceptance: accRes.get(id) ?? null,
          rating: ratingRes.get(id) ?? null,
        };
      })
      .sort((a, b) => {
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        return a.fullName.localeCompare(b.fullName, "ar");
      });
  },

  /** تغيير نوع مركبة الكابتن (drivers.edit). النتيجة الفارغة = لا صلاحية */
  async setDriverVehicleType(driverId: string, typeId: string): Promise<void> {
    const { data, error } = await supabase
      .from("driver_profiles")
      .update({ vehicle_type_id: typeId })
      .eq("driver_id", driverId)
      .select("driver_id");
    if (error) {
      if (error.code === "42501") throw new Error("ليست لديك صلاحية لهذه العملية.");
      throw mapRpcError(
        error,
        [["VEHICLE_TYPE_NOT_FOUND", "النوع لم يعد موجوداً"], ...COMMON_RPC_ERROR_MESSAGES],
        "تعذّر تغيير نوع المركبة",
      );
    }
    if (!data || data.length === 0) throw new Error("ليست لديك صلاحية لهذه العملية.");
  },

  /** تغيير رقم لوحة الكابتن (drivers.edit). النتيجة الفارغة = لا صلاحية */
  async setDriverPlate(driverId: string, plate: string): Promise<void> {
    const { data, error } = await supabase
      .from("driver_profiles")
      .update({ plate_number: plate.trim() })
      .eq("driver_id", driverId)
      .select("driver_id");
    if (error) {
      if (error.code === "42501") throw new Error("ليست لديك صلاحية لهذه العملية.");
      throw new Error("تعذّر تغيير رقم اللوحة");
    }
    if (!data || data.length === 0) throw new Error("ليست لديك صلاحية لهذه العملية.");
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

export type DriverPosition = {
  driverId: string;
  fullName: string;
  phone: string;
  isOnline: boolean;
  vehicleType: string | null;
  plateNumber: string | null;
  latitude: number | null;
  longitude: number | null;
  heading: number | null;
  recordedAt: string | null;
  activeOrderId: string | null;
  activeOrderNumber: string | null;
  activeOrderStatus: string | null;
  activeRestaurantName: string | null;
  lastSeenAt: string | null;
  isActive: boolean;
  /** متصل وموقعه أقدم من driver_location_stale_seconds أو بلا موقع (من الخادم) */
  locationStale: boolean;
};

const POSITIONS_ERROR_MESSAGES: RpcErrorMessages = [
  ["FORBIDDEN", "ليست لديك صلاحية تتبع الكباتن"],
];

const numOrNull = (v: unknown): number | null => (v == null || v === "" ? null : Number(v));

/** آخر موقع وحالة كل كابتن (تتطلب drivers.track) */
export async function getDriverPositions(): Promise<DriverPosition[]> {
  const { data, error } = await supabase.rpc("admin_driver_positions");
  if (error) throw mapRpcError(error, POSITIONS_ERROR_MESSAGES, "تعذّر تحميل مواقع الكباتن");
  return ((data as any[] | null) || []).map((r) => ({
    driverId: String(r.driver_id ?? r.id),
    fullName: r.full_name || "كابتن",
    phone: r.phone || "",
    isOnline: Boolean(r.is_online),
    vehicleType: r.vehicle_type ?? null,
    plateNumber: r.plate_number ?? null,
    latitude: numOrNull(r.latitude),
    longitude: numOrNull(r.longitude),
    heading: numOrNull(r.heading),
    recordedAt: r.recorded_at ?? null,
    activeOrderId: r.active_order_id ? String(r.active_order_id) : null,
    activeOrderNumber: r.active_order_number != null && r.active_order_number !== "" ? String(r.active_order_number) : null,
    activeOrderStatus: r.active_order_status ?? null,
    activeRestaurantName: r.active_restaurant_name ?? null,
    lastSeenAt: r.last_seen_at ?? null,
    isActive: r.is_active !== false,
    locationStale: Boolean(r.location_stale),
  }));
}

/** الجلب كل 15 ثانية، ويستمر والنافذة في الخلفية لأنها شاشة مراقبة */
export const useDriverPositions = () =>
  useQuery({
    queryKey: ["drivers", "positions"],
    queryFn: getDriverPositions,
    refetchInterval: 15_000,
    refetchIntervalInBackground: true,
  });
