import { supabase } from "../../../lib/supabase/client";
import { AppError } from "../../../lib/http/appError";
import type {
  Order,
  OrderStatus,
  OrderArchiveFilters,
  PaginatedOrdersResponse,
  UpdateOrderStatusPayload,
  AssignDriverPayload,
  OrderOfferResponse,
  OrderDiscount,
} from "../types";
import { mapOrderRpcError } from "./errors";

export interface AvailableDriver {
  id: string;
  full_name: string;
  phone: string;
  avatar_url: string | null;
  is_online: boolean;
  vehicle_type: string | null;
  plate_number: string | null;
}

export const LIVE_STATUSES: OrderStatus[] = [
  "pending",
  "accepted",
  "preparing",
  "ready_for_pickup",
  "out_for_delivery",
];

export const ARCHIVE_STATUSES: OrderStatus[] = [
  "delivered",
  "cancelled",
  "rejected",
  "no_driver_found",
];

export const ORDER_SELECT = `
  *,
  restaurant:restaurants(id, restaurant_name, address, phone, logo_url),
  driver:profiles!orders_driver_id_fkey(id, full_name, phone, avatar_url),
  address:user_addresses(id, label, address, city, latitude, longitude),
  items:order_items(id, menu_item_id, item_name, item_image_url, quantity, unit_price, total_price, commission_base, tax_amount),
  history:order_status_history(id, status, changed_by, changed_at, actor:profiles!order_status_history_changed_by_fkey(full_name, role)),
  offers:order_driver_offers(id, driver_id, offered_at, expires_at, response, responded_at, assigned_by, distance_km, ring, driver:profiles!order_driver_offers_driver_id_fkey(full_name)),
  discounts:order_discounts(id, source, discount_type, discount_amount, reversed_at, coupon:coupons(code, funder), item_discount:item_discounts(title, funder), platform_offer:platform_offers(title), delivery_offer:delivery_offers(title))
`;

const toNumberOrNull = (v: any): number | null =>
  v === null || v === undefined || v === "" ? null : Number(v);

function mapMoneySnapshot(row: any): Order["money"] {
  if (row.money_engine_version == null) return null;
  return {
    commission_base_amount: toNumberOrNull(row.commission_base_amount),
    commission_rate: toNumberOrNull(row.commission_rate),
    commission_amount: toNumberOrNull(row.commission_amount),
    tax_rate: toNumberOrNull(row.tax_rate),
    tax_amount: toNumberOrNull(row.tax_amount),
    restaurant_discount_amount: toNumberOrNull(row.restaurant_discount_amount),
    platform_discount_amount: toNumberOrNull(row.platform_discount_amount),
    delivery_min_fee: toNumberOrNull(row.delivery_min_fee),
    delivery_distance_factor: toNumberOrNull(row.delivery_distance_factor),
    is_free_delivery: Boolean(row.is_free_delivery),
    delivery_discount_amount: Number(row.delivery_discount_amount || 0),
    driver_commission_rate: toNumberOrNull(row.driver_commission_rate),
    driver_commission_amount: toNumberOrNull(row.driver_commission_amount),
    driver_payout_amount: toNumberOrNull(row.driver_payout_amount),
    pickup_payment_amount: toNumberOrNull(row.pickup_payment_amount),
    customer_payment_amount: toNumberOrNull(row.customer_payment_amount),
    rounding_unit: toNumberOrNull(row.rounding_unit),
  };
}

interface OrderDiscountRow {
  id: string;
  source: OrderDiscount["source"];
  discount_type: string | null;
  discount_amount: number | string | null;
  reversed_at: string | null;
  coupon: { code: string | null; funder: OrderDiscount["funder"] } | null;
  item_discount: { title: string | null; funder: OrderDiscount["funder"] } | null;
  platform_offer: { title: string | null } | null;
  delivery_offer: { title: string | null } | null;
}

/** جهة التمويل من العلاقة المرتبطة؛ عرض المنصة دائماً «المنصة» */
function mapOrderDiscount(row: OrderDiscountRow): OrderDiscount {
  const discountType: OrderDiscount["discount_type"] =
    row.discount_type === "free_delivery" || row.discount_type === "delivery" || row.discount_type === "coupon" || row.discount_type === "item"
      ? row.discount_type
      : row.source === "COUPON"
        ? "coupon"
        : "item";

  return {
    id: String(row.id),
    source: row.source,
    discount_type: discountType,
    discount_amount: Number(row.discount_amount || 0),
    reversed_at: row.reversed_at ?? null,
    funder:
      row.source === "PLATFORM_OFFER" || row.source === "DELIVERY_OFFER"
        ? "platform"
        : row.source === "COUPON"
          ? (row.coupon?.funder ?? null)
          : (row.item_discount?.funder ?? null),
    coupon_code: row.coupon?.code ?? null,
    title: row.platform_offer?.title ?? row.delivery_offer?.title ?? row.item_discount?.title ?? null,
  };
}

interface OrderOfferRow {
  id: string;
  driver_id: string;
  offered_at: string;
  expires_at: string;
  response: OrderOfferResponse;
  responded_at: string | null;
  assigned_by: string | null;
  distance_km: number | string | null;
  ring: number | null;
  driver: { full_name: string | null } | null;
}

function mapOrderOffer(o: OrderOfferRow): NonNullable<Order["offers"]>[number] {
  return {
    id: String(o.id),
    driver_id: String(o.driver_id),
    offered_at: o.offered_at,
    expires_at: o.expires_at,
    response: o.response,
    responded_at: o.responded_at ?? null,
    assigned_by: o.assigned_by ? String(o.assigned_by) : null,
    distance_km: toNumberOrNull(o.distance_km),
    ring: toNumberOrNull(o.ring),
    driver: o.driver ? { full_name: o.driver.full_name || "كابتن" } : null,
  };
}

/**
 * Maps Supabase order record and relations to application Order type
 */
export function mapRowToOrder(row: any): Order {
  return {
    id: String(row.id),
    order_number: row.order_number || `ORD-${String(row.id).slice(0, 8)}`,
    user_id: String(row.user_id || ""),
    restaurant_id: String(row.restaurant_id || ""),
    driver_id: row.driver_id ? String(row.driver_id) : null,
    address_id: row.address_id ? String(row.address_id) : null,
    order_type: row.order_type === "pickup" ? "pickup" : "delivery",
    no_show_confirmed_at: row.no_show_confirmed_at ?? null,
    stage_deadline_at: row.stage_deadline_at ?? null,
    coupon_id: row.coupon_id ? String(row.coupon_id) : null,

    subtotal_amount: Number(row.subtotal_amount || 0),
    platform_commission_amount: Number(row.platform_commission_amount || 0),
    delivery_base_fee: Number(row.delivery_base_fee || 0),
    delivery_distance_km: row.delivery_distance_km ? Number(row.delivery_distance_km) : null,
    delivery_rate_per_km: Number(row.delivery_rate_per_km || 0),
    delivery_fee_amount: Number(row.delivery_fee_amount || 0),
    discount_amount: Number(row.discount_amount || 0),
    total_amount: Number(row.total_amount || 0),
    money: mapMoneySnapshot(row),

    payment_method: row.payment_method || "cash_on_delivery",
    payment_status: row.payment_status || "pending",
    status: (row.status as OrderStatus) || "pending",

    note: row.note || null,
    restaurant_note: row.restaurant_note || null,
    driver_note: row.driver_note || null,
    driver_accept_deadline: row.driver_accept_deadline || null,
    estimated_prep_time_minutes: toNumberOrNull(row.estimated_prep_time_minutes),
    failure_reason: row.failure_reason ?? null,
    reject_reason: row.reject_reason ?? null,
    cancel_reason: row.cancel_reason ?? null,
    restaurant_accepted_at: row.restaurant_accepted_at ?? null,
    driver_arrived_at: row.driver_arrived_at ?? null,
    late_status: (row.late_status as OrderStatus | null) ?? null,
    late_at: row.late_at ?? null,
    created_at: row.created_at || new Date().toISOString(),
    updated_at: row.updated_at || new Date().toISOString(),

    restaurant: row.restaurant
      ? {
          id: String(row.restaurant.id),
          restaurant_name: row.restaurant.restaurant_name || "مطعم مسجل",
          phone: row.restaurant.phone || "",
          address: row.restaurant.address || "",
          logo_url: row.restaurant.logo_url || null,
          logoUrl: row.restaurant.logo_url || null,
        }
      : undefined,

    driver: row.driver
      ? {
          id: String(row.driver.id),
          full_name: row.driver.full_name || "كابتن التوصيل",
          phone: row.driver.phone || "",
          avatar_url: row.driver.avatar_url || null,
        }
      : null,

    address: row.address
      ? {
          id: String(row.address.id),
          label: row.address.label ?? null,
          address: row.address.address ?? null,
          city: row.address.city ?? null,
          latitude: toNumberOrNull(row.address.latitude),
          longitude: toNumberOrNull(row.address.longitude),
        }
      : undefined,

    customer: row.customer
      ? {
          id: String(row.customer.id),
          full_name: row.customer.full_name ?? null,
          phone: row.customer.phone ?? null,
          username: row.customer.username ?? null,
        }
      : undefined,

    items: Array.isArray(row.items)
      ? row.items.map((it: any) => ({
          id: String(it.id),
          order_id: String(it.order_id || row.id),
          menu_item_id: it.menu_item_id ? String(it.menu_item_id) : null,
          item_name: it.item_name || "صنف وجبة",
          item_image_url: it.item_image_url || null,
          quantity: Number(it.quantity || 1),
          unit_price: Number(it.unit_price || 0),
          total_price: Number(it.total_price || 0),
          commission_base: toNumberOrNull(it.commission_base),
          tax_amount: toNumberOrNull(it.tax_amount),
          created_at: it.created_at,
        }))
      : [],

    history: Array.isArray(row.history)
      ? row.history
          .map((h: any) => ({
            id: String(h.id),
            order_id: String(h.order_id || row.id),
            status: h.status as OrderStatus,
            changed_by: h.changed_by ? String(h.changed_by) : null,
            changed_by_name: h.actor?.full_name || (h.changed_by ? "مستخدم" : "النظام"),
            changed_at: h.changed_at || new Date().toISOString(),
          }))
          .sort(
            (x: { changed_at: string }, y: { changed_at: string }) =>
              new Date(x.changed_at).getTime() - new Date(y.changed_at).getTime()
          )
      : [],

    offers: Array.isArray(row.offers)
      ? (row.offers as OrderOfferRow[])
          .map(mapOrderOffer)
          .sort((x, y) => new Date(x.offered_at).getTime() - new Date(y.offered_at).getTime())
      : [],

    discounts: Array.isArray(row.discounts)
      ? (row.discounts as OrderDiscountRow[]).map(mapOrderDiscount)
      : [],
  };
}

/**
 * user_id يشير إلى auth.users لا profiles، فنجلب الزبائن باستعلام ثانٍ.
 * فشل هذا الاستعلام لا يُسقط الطلبات.
 */
async function attachCustomers(orders: Order[]): Promise<Order[]> {
  const ids = Array.from(new Set(orders.map((o) => o.user_id).filter(Boolean)));
  if (ids.length === 0) return orders;

  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, phone, username")
    .in("id", ids);

  if (error) {
    console.warn("Failed to load order customers:", error.message);
    return orders;
  }

  const byId = new Map<
    string,
    { id: string; full_name: string | null; phone: string | null; username: string | null }
  >();
  for (const p of data || []) {
    byId.set(String(p.id), {
      id: String(p.id),
      full_name: p.full_name ?? null,
      phone: p.phone ?? null,
      username: p.username ?? null,
    });
  }

  return orders.map((o) => ({ ...o, customer: byId.get(o.user_id) }));
}

export const ordersApi = {
  /**
   * Fetch active Live Orders directly from Supabase
   */
  async getLiveOrders(): Promise<Order[]> {
    const { data, error } = await supabase
      .from("orders")
      .select(ORDER_SELECT)
      .in("status", LIVE_STATUSES)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return attachCustomers((data || []).map(mapRowToOrder));
  },

  /**
   * Fetch completed/archived orders directly from Supabase with server-side pagination & filters
   */
  async getOrderArchive(filters: OrderArchiveFilters): Promise<PaginatedOrdersResponse> {
    let query = supabase
      .from("orders")
      .select(ORDER_SELECT, { count: "exact" })
      .in("status", ARCHIVE_STATUSES);

    if (filters.status && filters.status !== "all") {
      query = query.eq("status", filters.status);
    }
    if (filters.paymentStatus && filters.paymentStatus !== "all") {
      query = query.eq("payment_status", filters.paymentStatus);
      // طلب استلام مسلَّم دُفع نقده للمطعم وإن بقي pending
      if (filters.paymentStatus === "pending") query = query.or("order_type.neq.pickup,status.neq.delivered");
    }
    if (filters.orderType && filters.orderType !== "all") {
      query = query.eq("order_type", filters.orderType);
    }
    if (filters.restaurantId && filters.restaurantId !== "all") {
      query = query.eq("restaurant_id", filters.restaurantId);
    }
    const search = filters.search?.trim().replace(/^#/, "").replace(/["\\]/g, "");
    if (search) {
      // shortcut: أول 200 زبون مطابق فقط، يُنقل إلى RPC إن كبر العدد. من لا يملك customers.view يبحث برقم الطلب فقط.
      const { data: customers, error: customersError } = await supabase.rpc("admin_customers", {
        p_search: search,
        p_limit: 200,
      });
      const denied = customersError?.code === "42501" || customersError?.message?.includes("FORBIDDEN");
      if (customersError && !denied) throw customersError;
      const ids = ((customers ?? []) as { id: string }[]).map((c) => c.id);
      const byNumber = `order_number.ilike."%${search}%"`;
      query = query.or(ids.length ? `${byNumber},user_id.in.(${ids.join(",")})` : byNumber);
    }
    if (filters.startDate) {
      query = query.gte("created_at", filters.startDate);
    }
    if (filters.endDate) {
      query = query.lte("created_at", filters.endDate);
    }

    const from = (filters.page - 1) * filters.pageSize;
    const to = from + filters.pageSize - 1;
    query = query.order("created_at", { ascending: false }).range(from, to);

    const { data, count, error } = await query;

    if (error) throw error;

    const totalCount = count || (data?.length ?? 0);
    return {
      data: await attachCustomers((data || []).map(mapRowToOrder)),
      totalCount,
      page: filters.page,
      pageSize: filters.pageSize,
      totalPages: Math.ceil(totalCount / filters.pageSize) || 1,
    };
  },

  /**
   * Fetch single order details by ID from Supabase
   */
  async getOrderById(id: string): Promise<Order> {
    const { data, error } = await supabase
      .from("orders")
      .select(ORDER_SELECT)
      .eq("id", id)
      .single();

    if (error || !data) {
      throw new AppError({
        message: "الطلب المطلوب غير موجود.",
        status: 404,
        code: "ORDER_NOT_FOUND",
      });
    }

    const [order] = await attachCustomers([mapRowToOrder(data)]);
    return order;
  },

  /**
   * Change order status via the server function (validates transitions, writes audit log)
   */
  async updateOrderStatus(payload: UpdateOrderStatusPayload): Promise<Order> {
    const { data, error } = await supabase.rpc("admin_set_order_status", {
      p_order_id: payload.order_id,
      p_status: payload.next_status,
      p_reason: payload.reason?.trim() || null,
      p_force: !!payload.is_force_override,
    });

    if (error) throw new Error(mapOrderRpcError(error));
    return mapRowToOrder(data);
  },

  /**
   * Assign a courier, or release the current one (driver_id "release"; the server re-offers to the next)
   */
  async assignDriver(payload: AssignDriverPayload): Promise<Order> {
    const { data, error } = await supabase.rpc("admin_assign_driver", {
      p_order_id: payload.order_id,
      p_driver_id:
        payload.driver_id === "broadcast" || payload.driver_id === "release"
          ? null
          : payload.driver_id,
    });

    if (error) throw new Error(mapOrderRpcError(error));
    return mapRowToOrder(data);
  },

  /**
   * Confirm cash collection (server enforces admin-only)
   */
  async confirmPaymentCollection(orderId: string): Promise<Order> {
    const { data, error } = await supabase.rpc("admin_confirm_payment", {
      p_order_id: orderId,
    });

    if (error) throw new Error(mapOrderRpcError(error));
    return mapRowToOrder(data);
  },

  /**
   * Record that the customer refused delivery (out_for_delivery only; the server compensates the courier)
   */
  async markCustomerRefusal(orderId: string, reason: string): Promise<Order> {
    const { data, error } = await supabase.rpc("admin_mark_customer_refusal", {
      p_order_id: orderId,
      p_reason: reason.trim(),
    });

    if (error) throw new Error(mapOrderRpcError(error));
    return mapRowToOrder(data);
  },

  /**
   * Charge the restaurant for the courier's fee after it cancelled/rejected an order with a courier on it
   */
  async applyRestaurantCancelCharge(orderId: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc("admin_apply_restaurant_cancel_charge", {
      p_order_id: orderId,
      p_reason: reason.trim(),
    });

    if (error) throw new Error(mapOrderRpcError(error));
  },

  /**
   * Active, approved couriers merged with their driver_profiles (online first, then by name)
   */
  async getAvailableDrivers(): Promise<AvailableDriver[]> {
    const { data: profiles, error } = await supabase
      .from("profiles")
      .select("id, full_name, phone, avatar_url")
      .eq("role", "driver")
      .eq("is_active", true)
      .eq("is_approved", true);

    if (error) throw error;
    const list = profiles || [];
    if (list.length === 0) return [];

    const ids = list.map((p) => String(p.id));
    const { data: dps, error: dpError } = await supabase
      .from("driver_profiles")
      .select("driver_id, is_online, vehicle_type, plate_number")
      .in("driver_id", ids);

    if (dpError) console.warn("Failed to load driver profiles:", dpError.message);

    const dpById = new Map<string, any>();
    for (const d of dps || []) dpById.set(String(d.driver_id), d);

    return list
      .map((p) => {
        const dp = dpById.get(String(p.id));
        return {
          id: String(p.id),
          full_name: p.full_name || "كابتن",
          phone: p.phone || "",
          avatar_url: p.avatar_url || null,
          is_online: Boolean(dp?.is_online),
          vehicle_type: dp?.vehicle_type || null,
          plate_number: dp?.plate_number || null,
        } as AvailableDriver;
      })
      .sort((a, b) => {
        if (a.is_online !== b.is_online) return a.is_online ? -1 : 1;
        return a.full_name.localeCompare(b.full_name, "ar");
      });
  },
};
