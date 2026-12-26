import { COMMON_RPC_ERROR_MESSAGES, mapRpcError, type RpcErrorMessages } from "../../../lib/http/rpcErrorMap";
import { supabase } from "../../../lib/supabase/client";

export const PLATFORM_SETTING_KEYS = {
  defaultCommissionRate: "default_commission_rate",
  perKmRate: "default_delivery_rate_per_km",
  driverOfferTimeoutSeconds: "driver_offer_timeout_seconds",
  driverMaxOffers: "driver_max_offers",
  restaurantResponseTimeoutMinutes: "restaurant_response_timeout_minutes",
  preparingTimeoutMinutes: "preparing_timeout_minutes",
  readyForPickupTimeoutMinutes: "ready_for_pickup_timeout_minutes",
  outForDeliveryTimeoutMinutes: "out_for_delivery_timeout_minutes",
  orderMaxLifetimeMinutes: "order_max_lifetime_minutes",
  driverCommissionRate: "driver_commission_rate",
  deliveryMinFee: "delivery_min_fee",
  deliveryDistanceFactor: "delivery_distance_factor",
  roundingUnit: "rounding_unit",
  driverDebtLimit: "driver_debt_limit",
  restaurantDebtLimit: "restaurant_debt_limit",
  debtWarningPercent: "debt_warning_percent",
  customerRefusalsBeforeBlock: "customer_refusals_before_block",
  promoMaxDiscountPercent: "promo_max_discount_percent",
  promoMaxDiscountAmount: "promo_max_discount_amount",
  logRetentionDays: "log_retention_days",
  acceptanceWarningRate: "acceptance_warning_rate",
  acceptanceBlockRate: "acceptance_block_rate",
  acceptanceMinOffers: "acceptance_min_offers",
  ratingWarning: "rating_warning",
  ratingBlock: "rating_block",
  ratingMinCount: "rating_min_count",
  ratingGraceCount: "rating_grace_count",
  nearbyRadiusKm: "nearby_radius_km",
  trendingMinOrders: "trending_min_orders",
  trendingRatingMinCount: "trending_rating_min_count",
  trendingMinRating: "trending_min_rating",
  driverMaxDistanceKm: "driver_max_distance_km",
  driverRingWidthM: "driver_ring_width_m",
  driverSearchSeconds: "driver_search_seconds",
  driverHeartbeatIntervalSeconds: "driver_heartbeat_interval_seconds",
  driverLocationStaleSeconds: "driver_location_stale_seconds",
  driverAutoOfflineMinutes: "driver_auto_offline_minutes",
  maxOrderDistanceKm: "max_order_distance_km",
  driverLocationRetentionDays: "driver_location_retention_days",
} as const;

export type PlatformSettingField = keyof typeof PLATFORM_SETTING_KEYS;

const FIELD_BY_KEY = new Map(
  (Object.entries(PLATFORM_SETTING_KEYS) as [PlatformSettingField, string][]).map(
    ([field, key]) => [key, field]
  )
);

export interface PlatformSettings {
  defaultCommissionRate: number;
  perKmRate: number;
  driverOfferTimeoutSeconds: number;
  driverMaxOffers: number;
  restaurantResponseTimeoutMinutes: number;
  preparingTimeoutMinutes: number;
  readyForPickupTimeoutMinutes: number;
  outForDeliveryTimeoutMinutes: number;
  orderMaxLifetimeMinutes: number;
  driverCommissionRate: number;
  deliveryMinFee: number;
  deliveryDistanceFactor: number;
  roundingUnit: number;
  driverDebtLimit: number;
  restaurantDebtLimit: number;
  debtWarningPercent: number;
  customerRefusalsBeforeBlock: number;
  promoMaxDiscountPercent: number;
  /** null = بلا سقف */
  promoMaxDiscountAmount: number | null;
  logRetentionDays: number;
  acceptanceWarningRate: number;
  acceptanceBlockRate: number;
  acceptanceMinOffers: number;
  ratingWarning: number;
  ratingBlock: number;
  ratingMinCount: number;
  ratingGraceCount: number;
  nearbyRadiusKm: number;
  trendingMinOrders: number;
  trendingRatingMinCount: number;
  trendingMinRating: number;
  driverMaxDistanceKm: number;
  driverRingWidthM: number;
  driverSearchSeconds: number;
  driverHeartbeatIntervalSeconds: number;
  driverLocationStaleSeconds: number;
  driverAutoOfflineMinutes: number;
  maxOrderDistanceKm: number;
  driverLocationRetentionDays: number;
  updatedAt: string | null;
  updatedBy: string | null;
}

const DEFAULTS: PlatformSettings = {
  defaultCommissionRate: 0,
  perKmRate: 0,
  driverOfferTimeoutSeconds: 0,
  driverMaxOffers: 0,
  restaurantResponseTimeoutMinutes: 0,
  preparingTimeoutMinutes: 0,
  readyForPickupTimeoutMinutes: 0,
  outForDeliveryTimeoutMinutes: 0,
  orderMaxLifetimeMinutes: 0,
  driverCommissionRate: 0,
  deliveryMinFee: 0,
  deliveryDistanceFactor: 0,
  roundingUnit: 0,
  driverDebtLimit: 0,
  restaurantDebtLimit: 0,
  debtWarningPercent: 0,
  customerRefusalsBeforeBlock: 0,
  promoMaxDiscountPercent: 0,
  promoMaxDiscountAmount: null,
  logRetentionDays: 0,
  acceptanceWarningRate: 0,
  acceptanceBlockRate: 0,
  acceptanceMinOffers: 0,
  ratingWarning: 0,
  ratingBlock: 0,
  ratingMinCount: 0,
  ratingGraceCount: 0,
  nearbyRadiusKm: 0,
  trendingMinOrders: 0,
  trendingRatingMinCount: 0,
  trendingMinRating: 0,
  driverMaxDistanceKm: 0,
  driverRingWidthM: 0,
  driverSearchSeconds: 0,
  driverHeartbeatIntervalSeconds: 0,
  driverLocationStaleSeconds: 0,
  driverAutoOfflineMinutes: 0,
  maxOrderDistanceKm: 0,
  driverLocationRetentionDays: 0,
  updatedAt: null,
  updatedBy: null,
};

export async function getPlatformSettings(): Promise<{
  data: PlatformSettings;
  error: any;
}> {
  try {
    const { data, error } = await supabase
      .from("app_settings")
      .select("key, value, updated_at, updated_by")
      .in("key", Object.values(PLATFORM_SETTING_KEYS));

    if (error || !data) {
      return { data: DEFAULTS, error: error || new Error("no data") };
    }

    const result: PlatformSettings = { ...DEFAULTS };
    let latest: { updated_at: string | null; updated_by: string | null } | null = null;

    for (const row of data) {
      // القيمة رقم JSON؛ ونقبل النص الرقمي القديم أيضاً
      const field = FIELD_BY_KEY.get(row.key);
      if (field === "promoMaxDiscountAmount") {
        // JSON null = بلا سقف
        result.promoMaxDiscountAmount = row.value == null ? null : Number(row.value);
      } else if (field) {
        result[field] = Number(row.value);
      }
      if (
        row.updated_at &&
        (!latest?.updated_at || new Date(row.updated_at) > new Date(latest.updated_at))
      ) {
        latest = { updated_at: row.updated_at, updated_by: row.updated_by ?? null };
      }
    }

    result.updatedAt = latest?.updated_at ?? null;
    result.updatedBy = latest?.updated_by ?? null;
    return { data: result, error: null };
  } catch (err) {
    return { data: DEFAULTS, error: err };
  }
}

export async function getUserFullName(userId: string | null): Promise<string | null> {
  if (!userId) return null;
  const { data, error } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", userId)
    .maybeSingle();
  if (error) return null;
  return data?.full_name ?? null;
}

// INVALID_DISPATCH_SETTING is a prefix of the combination code, so it must come after it
const SAVE_ERRORS: RpcErrorMessages = [
  ["INVALID_DISPATCH_SETTING_COMBINATION", "القيم لا تتوافق: تحقق من عرض الحلقة ومدة الاستبعاد والإنزال التلقائي وأقصى مسافة الطلب"],
  ["INVALID_DISPATCH_SETTING", "قيمة خارج الحدود المسموحة لإعدادات التوزيع"],
  ["INVALID_HOME_SECTION_SETTING", "قيمة غير صالحة لإعداد أقسام الشاشة الرئيسية. راجع الحدود المسموحة."],
  ["SETTING_NOT_FOUND", "أحد الإعدادات غير موجود في القاعدة"],
  ["INVALID_SETTING_VALUE", "إحدى القيم غير صالحة"],
  ["FORBIDDEN", "ليست لديك صلاحية لهذه العملية."],
  ...COMMON_RPC_ERROR_MESSAGES,
];

/**
 * يحفظ المفاتيح التي تغيّرت في استدعاء واحد: تنجح كلها أو تُرفض كلها، ولا تُنشأ مفاتيح جديدة.
 * القيم تُرسل أرقاماً كما هي لأن create_order_from_cart يقرأها بـ value::numeric.
 */
export async function updatePlatformSettings(
  changes: Partial<Record<PlatformSettingField, number | null>>
): Promise<void> {
  const { error } = await supabase.rpc("admin_update_settings", {
    p_changes: Object.fromEntries(
      Object.entries(changes).map(([field, value]) => [PLATFORM_SETTING_KEYS[field as PlatformSettingField], value])
    ),
  });
  if (error) throw mapRpcError(error, SAVE_ERRORS, "تعذّر حفظ الإعدادات");
}

const SERVICE_AREAS_ENFORCED_KEY = "service_areas_enforced";

/** Boolean flag read separately from the numeric settings. Throws on read failure. */
export async function getServiceAreasEnforced(): Promise<boolean> {
  const { data, error } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", SERVICE_AREAS_ENFORCED_KEY)
    .maybeSingle();
  if (error) throw error;
  const v = data?.value as unknown;
  return v === true || v === "true";
}

/** Updates the existing row only (no upsert). Called only from the admin's explicit toggle. */
export async function setServiceAreasEnforced(value: boolean, userId: string | null): Promise<void> {
  const { data, error } = await supabase
    .from("app_settings")
    .update({ value, updated_at: new Date().toISOString(), updated_by: userId })
    .eq("key", SERVICE_AREAS_ENFORCED_KEY)
    .select("key");
  if (error) throw error;
  if (!data || data.length === 0) throw new Error("ليست لديك صلاحية لهذه العملية.");
}
