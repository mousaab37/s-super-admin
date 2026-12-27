import { supabase } from "../../../lib/supabase/client";
import { dateInputToIso } from "../../../lib/utils";
import type {
  Coupon,
  DeliveryOffer,
  DeliveryOfferScope,
  ItemDiscount,
  ItemDiscountType,
  OrderDiscountRecord,
  PlatformOffer,
  PlatformOfferScope,
  PromoFunder,
  PromoSettings,
} from "../../../types";

export interface MenuItemOption {
  id: string;
  name: string;
  price: number;
  restaurantId: string;
  restaurantName?: string;
}

export interface CategoryOption {
  id: string;
  name: string;
}

export interface ApiError {
  message?: string;
  code?: string;
}

type PromoTable = "coupons" | "item_discounts" | "platform_offers" | "delivery_offers";

// RLS لا ترجع خطأ عند منع UPDATE أو DELETE بل صفر صفوف؛ الرمز 42501 ليعمل isRlsError.
const DENIED: ApiError = { code: "42501", message: "permission denied" };

async function setPromoActive(table: PromoTable, id: string, nextActive: boolean): Promise<ApiError | null> {
  try {
    const { data, error } = await supabase.from(table).update({ is_active: nextActive }).eq("id", id).select("id");
    return error || (data?.length ? null : DENIED);
  } catch (err) {
    return err as ApiError;
  }
}

async function deletePromoRow(table: PromoTable, id: string): Promise<{ error: ApiError | null; archived: boolean }> {
  try {
    const { data, error } = await supabase.from(table).delete().eq("id", id).select("id");
    if (error || data?.length) return { error, archived: false };
    // صفر صفوف: الـ trigger أرشف الصف المستعمل، أو RLS منعت، أو سبق حذفه
    const read = await supabase.from(table).select("is_active").eq("id", id).maybeSingle();
    if (read.error || !read.data) return { error: read.error, archived: false };
    return read.data.is_active === false ? { error: null, archived: true } : { error: DENIED, archived: false };
  } catch (err) {
    return { error: err as ApiError, archived: false };
  }
}

export type PlatformOfferPayload = {
  title: string;
  scope: PlatformOfferScope;
  categoryId: string | null;
  restaurantIds: string[] | null;
  areaIds: string[] | null;
  discountType: ItemDiscountType;
  discountValue: number;
  maxDiscountAmount?: number | null;
  validFrom?: string | null;
  validUntil?: string | null;
  weekdays?: number[] | null;
  dailyStart?: string | null;
  dailyEnd?: string | null;
  totalRedemptionLimit?: number | null;
  budgetAmount?: number | null;
};

interface PlatformOfferRow {
  id: string;
  title: string | null;
  description: string | null;
  image_url: string | null;
  scope: PlatformOfferScope;
  category_id: string | null;
  restaurant_ids: string[] | null;
  area_ids: string[] | null;
  discount_type: string;
  discount_value: number | string | null;
  max_discount_amount: number | string | null;
  valid_from: string | null;
  valid_until: string | null;
  is_active: boolean | null;
  weekdays: number[] | null;
  daily_start: string | null;
  daily_end: string | null;
  total_redemption_limit: number | string | null;
  budget_amount: number | string | null;
  used_count: number | string | null;
  spent_amount: number | string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string | null;
  category: { category_name: string | null } | null;
}

/** قيمة غير معروفة تُعامل كجهة المطعم (الأضيق صلاحيةً في اللوحة) */
const toFunder = (value: unknown): PromoFunder => (value === "platform" ? "platform" : "restaurant");

const toOptionalNumber = (value: number | string | null | undefined): number | undefined =>
  value != null ? Number(value) : undefined;

function mapPlatformOffer(row: PlatformOfferRow): PlatformOffer {
  return {
    id: String(row.id),
    title: row.title || "عرض منصة",
    description: row.description || "",
    imageUrl: row.image_url || undefined,
    scope: row.scope,
    categoryId: row.category_id ? String(row.category_id) : null,
    categoryName: row.category?.category_name || undefined,
    restaurantIds: row.restaurant_ids,
    areaIds: row.area_ids,
    discountType: row.discount_type === "fixed_amount" ? "fixed_amount" : "percent",
    discountValue: Number(row.discount_value || 0),
    maxDiscountAmount: toOptionalNumber(row.max_discount_amount),
    validFrom: row.valid_from || undefined,
    validUntil: row.valid_until || undefined,
    isActive: Boolean(row.is_active ?? true),
    weekdays: Array.isArray(row.weekdays) ? row.weekdays : undefined,
    dailyStart: row.daily_start || undefined,
    dailyEnd: row.daily_end || undefined,
    totalRedemptionLimit: toOptionalNumber(row.total_redemption_limit),
    budgetAmount: toOptionalNumber(row.budget_amount),
    usedCount: Number(row.used_count || 0),
    spentAmount: Number(row.spent_amount || 0),
    createdBy: row.created_by || undefined,
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || undefined,
  };
}

/** غير المذكور يبقى كما هو، والممسوح (null أو "") يعني «يبدأ الآن» */
const startColumn = (value: string | null | undefined) =>
  value === undefined ? {} : { valid_from: value ? dateInputToIso(value, "start") : new Date().toISOString() };

/** أعمدة القابلة للكتابة من الحمولة، والنطاق يحدد أي معرّف يُرسل والآخر null */
function platformOfferToRow(payload: PlatformOfferPayload): Record<string, unknown> {
  return {
    title: payload.title.trim(),
    scope: payload.scope,
    category_id: payload.categoryId,
    restaurant_ids: payload.restaurantIds,
    area_ids: payload.areaIds,
    discount_type: payload.discountType,
    discount_value: Number(payload.discountValue) || 0,
    max_discount_amount: payload.maxDiscountAmount ? Number(payload.maxDiscountAmount) : null,
    is_free_delivery: false, // ممنوع على الخادم: التوصيل صار في delivery_offers
    ...startColumn(payload.validFrom),
    valid_until: payload.validUntil ? dateInputToIso(payload.validUntil, "end") : null,
    weekdays: payload.weekdays && payload.weekdays.length > 0 ? payload.weekdays : null,
    daily_start: payload.dailyStart || null,
    daily_end: payload.dailyEnd || null,
    total_redemption_limit: payload.totalRedemptionLimit ? Number(payload.totalRedemptionLimit) : null,
    budget_amount: payload.budgetAmount ? Number(payload.budgetAmount) : null,
  };
}

export type DeliveryOfferPayload = {
  title: string;
  scope: DeliveryOfferScope;
  categoryId?: string | null;
  restaurantIds?: string[] | null;
  areaIds?: string[] | null;
  discountType: ItemDiscountType;
  discountValue: number;
  maxDiscountAmount?: number | null;
  minOrderValue: number;
  validFrom?: string | null;
  validUntil?: string | null;
  weekdays?: number[] | null;
  dailyStart?: string | null;
  dailyEnd?: string | null;
  totalRedemptionLimit?: number | null;
  budgetAmount?: number | null;
};

function mapDeliveryOffer(row: any): DeliveryOffer {
  return {
    id: String(row.id),
    title: row.title || "عرض توصيل",
    scope: ["category", "restaurants", "areas"].includes(row.scope) ? row.scope : "all",
    categoryId: row.category_id ? String(row.category_id) : null,
    restaurantIds: Array.isArray(row.restaurant_ids) ? row.restaurant_ids.map(String) : [],
    areaIds: Array.isArray(row.area_ids) ? row.area_ids.map(String) : [],
    discountType: row.discount_type === "fixed_amount" ? "fixed_amount" : "percent",
    discountValue: Number(row.discount_value || 0),
    maxDiscountAmount: toOptionalNumber(row.max_discount_amount),
    minOrderValue: Number(row.min_order_value || 0),
    validFrom: row.valid_from || undefined,
    validUntil: row.valid_until || undefined,
    isActive: Boolean(row.is_active ?? true),
    weekdays: Array.isArray(row.weekdays) ? row.weekdays : undefined,
    dailyStart: row.daily_start || undefined,
    dailyEnd: row.daily_end || undefined,
    totalRedemptionLimit: toOptionalNumber(row.total_redemption_limit),
    budgetAmount: toOptionalNumber(row.budget_amount),
    usedCount: Number(row.used_count || 0),
    spentAmount: Number(row.spent_amount || 0),
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || undefined,
  };
}

function deliveryOfferToRow(p: DeliveryOfferPayload): Record<string, unknown> {
  return {
    title: p.title.trim(),
    scope: p.scope,
    category_id: p.categoryId ?? null,
    restaurant_ids: p.restaurantIds ?? null,
    area_ids: p.areaIds ?? null,
    discount_type: p.discountType,
    discount_value: Number(p.discountValue),
    max_discount_amount: p.discountType === "percent" && p.maxDiscountAmount ? Number(p.maxDiscountAmount) : null,
    min_order_value: Number(p.minOrderValue) || 0,
    ...startColumn(p.validFrom),
    valid_until: p.validUntil ? dateInputToIso(p.validUntil, "end") : null,
    weekdays: p.weekdays && p.weekdays.length > 0 ? p.weekdays : null,
    daily_start: p.dailyStart || null,
    daily_end: p.dailyEnd || null,
    total_redemption_limit: p.totalRedemptionLimit ? Number(p.totalRedemptionLimit) : null,
    budget_amount: p.budgetAmount ? Number(p.budgetAmount) : null,
  };
}

export const promotionsApi = {
  // ==========================================
  // COUPONS
  // ==========================================
  async getCoupons(): Promise<{ data: Coupon[]; error: any }> {
    try {
      const { data, error } = await supabase
        .from("coupons")
        .select("*, restaurant:restaurants(id, restaurant_name)")
        .order("created_at", { ascending: false });

      if (error) {
        console.warn("Supabase fetch coupons error:", error);
        return { data: [], error };
      }

      const mapped: Coupon[] = (data || []).map((c: any) => ({
        id: String(c.id),
        restaurantId: c.restaurant_id ? String(c.restaurant_id) : null,
        restaurantName: c.restaurant_id
          ? c.restaurant?.restaurant_name || "مطعم مسجل"
          : "كل المطاعم",
        funder: toFunder(c.funder),
        code: String(c.code).toUpperCase().trim(),
        title: c.title || c.code,
        description: c.description || "",
        imageUrl: c.image_url || undefined,
        discountType: c.discount_type === "fixed_amount" || c.discount_type === "fixed" ? "fixed" : "percentage",
        discountValue: Number(c.discount_value || 0),
        maxDiscountAmount: c.max_discount_amount != null ? Number(c.max_discount_amount) : undefined,
        minOrderValue: Number(c.min_order_value || 0),
        isActive: Boolean(c.is_active),
        visibility: c.visibility === "PRIVATE" ? "PRIVATE" : "PUBLIC",
        weekdays: Array.isArray(c.weekdays) ? c.weekdays : undefined,
        dailyStart: c.daily_start || undefined,
        dailyEnd: c.daily_end || undefined,
        totalRedemptionLimit: c.total_redemption_limit != null ? Number(c.total_redemption_limit) : undefined,
        perCustomerLimit: c.per_customer_limit != null ? Number(c.per_customer_limit) : undefined,
        budgetAmount: c.budget_amount != null ? Number(c.budget_amount) : undefined,
        usedCount: Number(c.used_count || 0),
        spentAmount: Number(c.spent_amount || 0),
        appliesTo: c.applies_to === "delivery" ? "delivery" : "order",
        categoryId: c.category_id ? String(c.category_id) : null,
        restaurantIds: Array.isArray(c.restaurant_ids) ? c.restaurant_ids.map(String) : null,
        areaIds: Array.isArray(c.area_ids) ? c.area_ids.map(String) : null,
        startDate: c.start_date || c.created_at,
        endDate: c.end_date || undefined,
        createdAt: c.created_at,
        updatedAt: c.updated_at,
      }));

      return { data: mapped, error: null };
    } catch (err) {
      console.error("Exception fetching coupons:", err);
      return { data: [], error: err };
    }
  },

  async createCoupon(payload: {
    restaurantId: string | null;
    funder: PromoFunder;
    appliesTo?: "order" | "delivery";
    categoryId?: string | null;
    restaurantIds?: string[] | null;
    areaIds?: string[] | null;
    code: string;
    title: string;
    discountType: "percentage" | "fixed";
    discountValue: number;
    maxDiscountAmount?: number | null;
    minOrderValue: number;
    visibility: "PUBLIC" | "PRIVATE";
    startDate?: string | null;
    endDate?: string | null;
    weekdays?: number[] | null;
    dailyStart?: string | null;
    dailyEnd?: string | null;
    totalRedemptionLimit?: number | null;
    perCustomerLimit?: number | null;
    budgetAmount?: number | null;
  }): Promise<{ data: any; error: any }> {
    const cleanCode = payload.code.trim().toUpperCase();

    const insertData: Record<string, any> = {
      restaurant_id: payload.restaurantId,
      funder: payload.funder,
      applies_to: payload.appliesTo ?? "order",
      category_id: payload.categoryId ?? null,
      restaurant_ids: payload.restaurantIds && payload.restaurantIds.length > 0 ? payload.restaurantIds : null,
      area_ids: payload.areaIds && payload.areaIds.length > 0 ? payload.areaIds : null,
      code: cleanCode,
      title: payload.title?.trim() || cleanCode,
      discount_type: payload.discountType,
      discount_value: Number(payload.discountValue),
      max_discount_amount: payload.discountType === "percentage" && payload.maxDiscountAmount ? Number(payload.maxDiscountAmount) : null,
      min_order_value: Number(payload.minOrderValue || 0),
      is_active: true,
      visibility: payload.visibility || "PUBLIC",
      start_date: payload.startDate ? dateInputToIso(payload.startDate, "start") : new Date().toISOString(),
      end_date: payload.endDate ? dateInputToIso(payload.endDate, "end") : null,
      weekdays: payload.weekdays && payload.weekdays.length > 0 ? payload.weekdays : null,
      daily_start: payload.dailyStart || null,
      daily_end: payload.dailyEnd || null,
      total_redemption_limit: payload.totalRedemptionLimit ? Number(payload.totalRedemptionLimit) : null,
      per_customer_limit: payload.perCustomerLimit ? Number(payload.perCustomerLimit) : null,
      budget_amount: payload.budgetAmount ? Number(payload.budgetAmount) : null,
      used_count: 0,
      spent_amount: 0,
    };

    try {
      const { data, error } = await supabase.from("coupons").insert(insertData).select().single();
      if (error) {
        return { data: null, error };
      }
      return { data, error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  },

  async updateCoupon(
    id: string,
    payload: {
      restaurantId?: string | null;
      categoryId?: string | null;
      restaurantIds?: string[] | null;
      areaIds?: string[] | null;
      code?: string;
      title?: string;
      discountType?: "percentage" | "fixed";
      discountValue?: number;
      maxDiscountAmount?: number | null;
      minOrderValue?: number;
      visibility?: "PUBLIC" | "PRIVATE";
      startDate?: string | null;
      endDate?: string | null;
      weekdays?: number[] | null;
      dailyStart?: string | null;
      dailyEnd?: string | null;
      totalRedemptionLimit?: number | null;
      perCustomerLimit?: number | null;
      budgetAmount?: number | null;
    }
  ): Promise<{ data: any; error: any }> {
    const updateData: Record<string, any> = {};
    if (payload.restaurantId !== undefined) updateData.restaurant_id = payload.restaurantId;
    if (payload.categoryId !== undefined) updateData.category_id = payload.categoryId;
    if (payload.restaurantIds !== undefined) {
      updateData.restaurant_ids = payload.restaurantIds && payload.restaurantIds.length > 0 ? payload.restaurantIds : null;
    }
    if (payload.areaIds !== undefined) {
      updateData.area_ids = payload.areaIds && payload.areaIds.length > 0 ? payload.areaIds : null;
    }
    if (payload.code !== undefined) updateData.code = payload.code.trim().toUpperCase();
    if (payload.title !== undefined) updateData.title = payload.title.trim();
    if (payload.discountType !== undefined) updateData.discount_type = payload.discountType;
    if (payload.discountValue !== undefined) updateData.discount_value = Number(payload.discountValue);
    if (payload.maxDiscountAmount !== undefined) {
      updateData.max_discount_amount = payload.discountType === "fixed" ? null : payload.maxDiscountAmount;
    }
    if (payload.minOrderValue !== undefined) updateData.min_order_value = Number(payload.minOrderValue);
    if (payload.visibility !== undefined) updateData.visibility = payload.visibility;
    if (payload.startDate !== undefined) {
      updateData.start_date = payload.startDate ? dateInputToIso(payload.startDate, "start") : new Date().toISOString();
    }
    if (payload.endDate !== undefined) {
      updateData.end_date = payload.endDate ? dateInputToIso(payload.endDate, "end") : null;
    }
    if (payload.weekdays !== undefined) updateData.weekdays = payload.weekdays;
    if (payload.dailyStart !== undefined) updateData.daily_start = payload.dailyStart;
    if (payload.dailyEnd !== undefined) updateData.daily_end = payload.dailyEnd;
    if (payload.totalRedemptionLimit !== undefined) {
      updateData.total_redemption_limit = payload.totalRedemptionLimit;
    }
    if (payload.perCustomerLimit !== undefined) {
      updateData.per_customer_limit = payload.perCustomerLimit;
    }
    if (payload.budgetAmount !== undefined) updateData.budget_amount = payload.budgetAmount;

    try {
      const { data, error } = await supabase
        .from("coupons")
        .update(updateData)
        .eq("id", id)
        .select()
        .single();

      // مع single() صفر صفوف (منع RLS) يرجع PGRST116 لا 42501
      return { data, error: error?.code === "PGRST116" ? DENIED : error };
    } catch (err) {
      return { data: null, error: err };
    }
  },

  async toggleCouponActive(id: string, nextActive: boolean): Promise<{ success: boolean; error: any }> {
    const error = await setPromoActive("coupons", id, nextActive);
    return { success: !error, error };
  },

  async deleteCoupon(id: string): Promise<{ success: boolean; error: any; archived: boolean }> {
    const { error, archived } = await deletePromoRow("coupons", id);
    return { success: !error, error, archived };
  },

  // ==========================================
  // OFFERS / ITEM DISCOUNTS
  // ==========================================
  async getItemDiscounts(): Promise<{ data: ItemDiscount[]; error: any }> {
    try {
      const { data, error } = await supabase
        .from("item_discounts")
        .select(`
          *,
          menu_item:menu_items (
            id,
            name,
            price,
            restaurant_id,
            restaurant:restaurants (
              id,
              restaurant_name
            )
          )
        `)
        .order("created_at", { ascending: false });

      if (error) {
        console.warn("Supabase fetch item_discounts error:", error);
        return { data: [], error };
      }

      const mapped: ItemDiscount[] = (data || []).map((row: any) => {
        const item = row.menu_item;
        const rest = item?.restaurant;
        return {
          id: String(row.id),
          menuItemId: String(row.menu_item_id),
          menuItemName: item?.name || "صنف مسجل",
          menuItemPrice: Number(item?.price || 0),
          restaurantId: String(item?.restaurant_id || rest?.id || ""),
          restaurantName: rest?.restaurant_name || "مطعم مسجل",
          funder: toFunder(row.funder),
          title: row.title || `خصم على ${item?.name || "الصنف"}`,
          description: row.description || "",
          discountType: row.discount_type === "fixed_amount" ? "fixed_amount" : "percent",
          discountValue: Number(row.discount_value || 0),
          validFrom: row.valid_from || undefined,
          validUntil: row.valid_until || undefined,
          isActive: Boolean(row.is_active ?? true),
          weekdays: Array.isArray(row.weekdays) ? row.weekdays : undefined,
          dailyStart: row.daily_start || undefined,
          dailyEnd: row.daily_end || undefined,
          totalRedemptionLimit: row.total_redemption_limit != null ? Number(row.total_redemption_limit) : undefined,
          budgetAmount: row.budget_amount != null ? Number(row.budget_amount) : undefined,
          usedCount: Number(row.used_count || 0),
          spentAmount: Number(row.spent_amount || 0),
          createdAt: row.created_at || new Date().toISOString(),
          updatedAt: row.updated_at,
        };
      });

      return { data: mapped, error: null };
    } catch (err) {
      console.error("Exception fetching item_discounts:", err);
      return { data: [], error: err };
    }
  },

  async createItemDiscount(payload: {
    menuItemId: string;
    title: string;
    discountType: "percent" | "fixed_amount";
    discountValue: number;
    funder: PromoFunder;
    validFrom?: string | null;
    validUntil?: string | null;
    weekdays?: number[] | null;
    dailyStart?: string | null;
    dailyEnd?: string | null;
    totalRedemptionLimit?: number | null;
    budgetAmount?: number | null;
  }): Promise<{ data: any; error: any }> {
    const insertData: Record<string, any> = {
      menu_item_id: payload.menuItemId,
      funder: payload.funder,
      title: payload.title.trim(),
      discount_type: payload.discountType,
      discount_value: Number(payload.discountValue),
      valid_from: payload.validFrom ? dateInputToIso(payload.validFrom, "start") : new Date().toISOString(),
      valid_until: payload.validUntil ? dateInputToIso(payload.validUntil, "end") : null,
      is_active: true,
      weekdays: payload.weekdays && payload.weekdays.length > 0 ? payload.weekdays : null,
      daily_start: payload.dailyStart || null,
      daily_end: payload.dailyEnd || null,
      total_redemption_limit: payload.totalRedemptionLimit ? Number(payload.totalRedemptionLimit) : null,
      budget_amount: payload.budgetAmount ? Number(payload.budgetAmount) : null,
      used_count: 0,
      spent_amount: 0,
    };

    try {
      const { data, error } = await supabase.from("item_discounts").insert(insertData).select().single();
      return { data, error };
    } catch (err) {
      return { data: null, error: err };
    }
  },

  async updateItemDiscount(
    id: string,
    payload: {
      title?: string;
        discountType?: "percent" | "fixed_amount";
      discountValue?: number;
      validFrom?: string | null;
      validUntil?: string | null;
      weekdays?: number[] | null;
      dailyStart?: string | null;
      dailyEnd?: string | null;
      totalRedemptionLimit?: number | null;
      budgetAmount?: number | null;
    }
  ): Promise<{ data: any; error: any }> {
    const updateData: Record<string, any> = {};
    if (payload.title !== undefined) updateData.title = payload.title.trim();
    if (payload.discountType !== undefined) updateData.discount_type = payload.discountType;
    if (payload.discountValue !== undefined) updateData.discount_value = Number(payload.discountValue);
    if (payload.validFrom !== undefined) {
      updateData.valid_from = payload.validFrom ? dateInputToIso(payload.validFrom, "start") : null;
    }
    if (payload.validUntil !== undefined) {
      updateData.valid_until = payload.validUntil ? dateInputToIso(payload.validUntil, "end") : null;
    }
    if (payload.weekdays !== undefined) updateData.weekdays = payload.weekdays;
    if (payload.dailyStart !== undefined) updateData.daily_start = payload.dailyStart;
    if (payload.dailyEnd !== undefined) updateData.daily_end = payload.dailyEnd;
    if (payload.totalRedemptionLimit !== undefined) updateData.total_redemption_limit = payload.totalRedemptionLimit;
    if (payload.budgetAmount !== undefined) updateData.budget_amount = payload.budgetAmount;

    try {
      const { data, error } = await supabase.from("item_discounts").update(updateData).eq("id", id).select().single();
      return { data, error: error?.code === "PGRST116" ? DENIED : error };
    } catch (err) {
      return { data: null, error: err };
    }
  },

  async toggleItemDiscountActive(id: string, nextActive: boolean): Promise<{ success: boolean; error: any }> {
    const error = await setPromoActive("item_discounts", id, nextActive);
    return { success: !error, error };
  },

  async deleteItemDiscount(id: string): Promise<{ success: boolean; error: any; archived: boolean }> {
    const { error, archived } = await deletePromoRow("item_discounts", id);
    return { success: !error, error, archived };
  },

  // ==========================================
  // PLATFORM OFFERS (platform_offers)
  // ==========================================
  async getPlatformOffers(): Promise<{ data: PlatformOffer[]; error: ApiError | null }> {
    try {
      const { data, error } = await supabase
        .from("platform_offers")
        .select("*, category:categories(category_name)")
        .order("created_at", { ascending: false });

      if (error) {
        console.warn("Supabase fetch platform_offers error:", error);
        return { data: [], error };
      }

      return { data: ((data || []) as unknown as PlatformOfferRow[]).map(mapPlatformOffer), error: null };
    } catch (err) {
      console.error("Exception fetching platform_offers:", err);
      return { data: [], error: err as ApiError };
    }
  },

  async createPlatformOffer(payload: PlatformOfferPayload): Promise<{ error: ApiError | null }> {
    try {
      // created_by وused_count وspent_amount لها قيم افتراضية على الخادم (auth.uid() و0)
      const insertData = { ...platformOfferToRow(payload), is_active: true };
      const { error } = await supabase.from("platform_offers").insert(insertData);
      return { error };
    } catch (err) {
      return { error: err as ApiError };
    }
  },

  async updatePlatformOffer(id: string, payload: PlatformOfferPayload): Promise<{ error: ApiError | null }> {
    try {
      const { data, error } = await supabase.from("platform_offers").update(platformOfferToRow(payload)).eq("id", id).select("id");
      return { error: error || (data?.length ? null : DENIED) };
    } catch (err) {
      return { error: err as ApiError };
    }
  },

  async togglePlatformOfferActive(id: string, nextActive: boolean): Promise<{ error: ApiError | null }> {
    return { error: await setPromoActive("platform_offers", id, nextActive) };
  },

  async deletePlatformOffer(id: string): Promise<{ error: ApiError | null; archived: boolean }> {
    return deletePromoRow("platform_offers", id);
  },

  // ==========================================
  // DELIVERY OFFERS (delivery_offers)
  // ==========================================
  async getDeliveryOffers(): Promise<{ data: DeliveryOffer[]; error: ApiError | null }> {
    try {
      const { data, error } = await supabase
        .from("delivery_offers")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) return { data: [], error };
      return { data: (data || []).map(mapDeliveryOffer), error: null };
    } catch (err) {
      return { data: [], error: err as ApiError };
    }
  },

  async createDeliveryOffer(payload: DeliveryOfferPayload): Promise<{ error: ApiError | null }> {
    try {
      const { error } = await supabase.from("delivery_offers").insert({ ...deliveryOfferToRow(payload), is_active: true });
      return { error };
    } catch (err) {
      return { error: err as ApiError };
    }
  },

  async updateDeliveryOffer(id: string, payload: DeliveryOfferPayload): Promise<{ error: ApiError | null }> {
    try {
      const { data, error } = await supabase.from("delivery_offers").update(deliveryOfferToRow(payload)).eq("id", id).select("id");
      return { error: error || (data?.length ? null : DENIED) };
    } catch (err) {
      return { error: err as ApiError };
    }
  },

  async toggleDeliveryOfferActive(id: string, nextActive: boolean): Promise<{ error: ApiError | null }> {
    return { error: await setPromoActive("delivery_offers", id, nextActive) };
  },

  async deleteDeliveryOffer(id: string): Promise<{ error: ApiError | null; archived: boolean }> {
    return deletePromoRow("delivery_offers", id);
  },

  // ==========================================
  // CATEGORIES (تصنيفات المطاعم)
  // ==========================================
  async getCategories(): Promise<{ data: CategoryOption[]; error: ApiError | null }> {
    try {
      const { data, error } = await supabase
        .from("categories")
        .select("id, category_name")
        .order("category_name", { ascending: true });

      if (error) {
        return { data: [], error };
      }
      const rows = (data || []) as { id: string; category_name: string | null }[];
      return {
        data: rows.map((r) => ({ id: String(r.id), name: r.category_name || "تصنيف بدون اسم" })),
        error: null,
      };
    } catch (err) {
      return { data: [], error: err as ApiError };
    }
  },

  // ==========================================
  // MENU ITEMS (For dependent dropdown)
  // ==========================================
  async getMenuItemsByRestaurant(restaurantId: string): Promise<{ data: MenuItemOption[]; error: any }> {
    try {
      const { data, error } = await supabase
        .from("menu_items")
        .select("id, name, price, restaurant_id")
        .eq("restaurant_id", restaurantId)
        .order("name", { ascending: true });

      if (error) {
        return { data: [], error };
      }

      const mapped: MenuItemOption[] = (data || []).map((row: any) => ({
        id: String(row.id),
        name: row.name || "صنف بدون اسم",
        price: Number(row.price || 0),
        restaurantId: String(row.restaurant_id),
      }));

      return { data: mapped, error: null };
    } catch (err) {
      return { data: [], error: err };
    }
  },

  // ==========================================
  // USAGE LOGS (order_discounts)
  // ==========================================
  async getOrderDiscounts(filter: {
    source: "COUPON" | "OFFER" | "PLATFORM_OFFER" | "DELIVERY_OFFER";
    id: string;
  }): Promise<{ data: OrderDiscountRecord[]; error: any }> {
    try {
      const column =
        filter.source === "COUPON"
          ? "coupon_id"
          : filter.source === "PLATFORM_OFFER"
          ? "platform_offer_id"
          : filter.source === "DELIVERY_OFFER"
          ? "delivery_offer_id"
          : "item_discount_id";
      const { data, error } = await supabase
        .from("order_discounts")
        .select(`
          id,
          order_id,
          source,
          coupon_id,
          item_discount_id,
          platform_offer_id,
          discount_type,
          discount_amount,
          reversed_at,
          created_at,
          order:orders (
            id,
            order_number,
            total_amount,
            created_at,
            user_id,
            restaurant:restaurants (
              restaurant_name
            )
          )
        `)
        .eq(column, filter.id)
        .order("created_at", { ascending: false });

      if (error) {
        console.warn("Supabase fetch order_discounts error:", error);
        return { data: [], error };
      }

      // user_id يشير إلى auth.users لا profiles، فنجلب الزبائن باستعلام ثانٍ. فشله لا يُسقط السجل.
      const userIds = Array.from(new Set((data || []).map((d: any) => d.order?.user_id).filter(Boolean)));
      const customers = new Map<string, { full_name: string | null; username: string | null; phone: string | null }>();
      if (userIds.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from("profiles")
          .select("id, full_name, phone, username")
          .in("id", userIds);
        if (profilesError) console.warn("Failed to load discount customers:", profilesError.message);
        for (const p of profiles || []) customers.set(String(p.id), p);
      }

      const mapped: OrderDiscountRecord[] = (data || []).map((d: any) => {
        const order = d.order;
        const customer = customers.get(order?.user_id);
        return {
          id: String(d.id),
          orderId: String(d.order_id),
          orderNumber: order?.order_number || String(d.order_id).substring(0, 8),
          source: d.source,
          couponId: d.coupon_id ? String(d.coupon_id) : undefined,
          itemDiscountId: d.item_discount_id ? String(d.item_discount_id) : undefined,
          platformOfferId: d.platform_offer_id ? String(d.platform_offer_id) : undefined,
          discountType: d.discount_type,
          discountAmount: Number(d.discount_amount || 0),
          reversedAt: d.reversed_at || null,
          createdAt: d.created_at,
          restaurantName: order?.restaurant?.restaurant_name,
          customerName: customer?.full_name || customer?.username || undefined,
          customerPhone: customer?.phone || undefined,
        };
      });

      return { data: mapped, error: null };
    } catch (err) {
      return { data: [], error: err };
    }
  },

  // ==========================================
  // PROMO SETTINGS (app_settings)
  // ==========================================
  async getPromoSettings(): Promise<{ data: PromoSettings; error: any }> {
    const defaults: PromoSettings = {
      promoMaxDiscountPercent: 50,
      promoMaxDiscountAmount: null,
    };

    try {
      const { data, error } = await supabase
        .from("app_settings")
        .select("key, value")
        .in("key", ["promo_max_discount_percent", "promo_max_discount_amount"]);

      if (error || !data) {
        return { data: defaults, error: error || new Error("no data") };
      }

      const result = { ...defaults };
      for (const row of data) {
        let val: any = row.value;
        if (typeof val === "string") {
          // قيم قديمة خُزّنت كنص JSON (مثل "50")؛ القيم الجديدة نصوص عادية
          try {
            val = JSON.parse(val);
          } catch {
            /* نص عادي: نبقيه كما هو */
          }
        }
        if (row.key === "promo_max_discount_percent") {
          result.promoMaxDiscountPercent = Number(val) || 50;
        } else if (row.key === "promo_max_discount_amount") {
          result.promoMaxDiscountAmount = val != null ? Number(val) : null;
        }
      }
      return { data: result, error: null };
    } catch (err) {
      return { data: defaults, error: err };
    }
  },
};
