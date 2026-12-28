import { supabase } from "../../lib/supabase/client";
import { mapOrderRpcError } from "../orders/api/errors";

export type NoShowFilter = "pending" | "confirmed";

export interface NoShowRow {
  id: string;
  order_number: string;
  restaurant_id: string;
  restaurant_name: string;
  customer_name: string | null;
  customer_phone: string | null;
  /** null إن تعذّرت قراءة ملف الزبون */
  refusals: number | null;
  total_amount: number;
  failure_reason: string;
  no_show_confirmed_at: string | null;
  ready_at: string | null;
  cancelled_at: string | null;
}

const NO_SHOW_REASONS = ["customer_no_show", "pickup_expired"];
const DAY_MS = 24 * 60 * 60 * 1000;

const inFlight = new Map<string, Promise<void>>();

async function confirmOnce(orderId: string, reason: string): Promise<void> {
  const { error } = await supabase.rpc("admin_confirm_no_show", { p_order_id: orderId, p_reason: reason.trim() });
  if (error) throw new Error(mapOrderRpcError(error));
}

export const noShowApi = {
  async list(filter: NoShowFilter, page: number, pageSize: number): Promise<{ rows: NoShowRow[]; total: number }> {
    let query = supabase
      .from("orders")
      .select(
        "id, order_number, user_id, restaurant_id, total_amount, failure_reason, no_show_confirmed_at, restaurant:restaurants(restaurant_name), history:order_status_history(status, changed_at)",
        { count: "exact" },
      )
      .eq("order_type", "pickup")
      .in("failure_reason", NO_SHOW_REASONS);
    query =
      filter === "pending"
        ? query.is("no_show_confirmed_at", null)
        : query.not("no_show_confirmed_at", "is", null);

    const { data, count, error } = await query
      .order("created_at", { ascending: false })
      .range(page * pageSize, (page + 1) * pageSize - 1);
    if (error) throw error;

    const orders = (data ?? []) as any[];
    const ids = [...new Set(orders.map((o) => String(o.user_id)))];
    const customers = new Map<string, any>();
    if (ids.length) {
      // فشل قراءة الزبائن لا يُسقط القائمة
      const res = await supabase.from("profiles").select("id, full_name, phone, delivery_refusals").in("id", ids);
      for (const p of res.data ?? []) customers.set(String(p.id), p);
    }

    const rows = orders.map((o): NoShowRow => {
      const customer = customers.get(String(o.user_id));
      // آخر مرة دخل فيها الطلب هذه الحالة
      const lastAt = (status: string): string | null =>
        (o.history ?? [])
          .filter((h: any) => h.status === status)
          .map((h: any) => String(h.changed_at))
          .sort()
          .at(-1) ?? null;
      return {
        id: String(o.id),
        order_number: String(o.order_number ?? ""),
        restaurant_id: String(o.restaurant_id),
        restaurant_name: o.restaurant?.restaurant_name ?? "—",
        customer_name: customer?.full_name ?? null,
        customer_phone: customer?.phone ?? null,
        refusals: customer ? Number(customer.delivery_refusals ?? 0) : null,
        total_amount: Number(o.total_amount || 0),
        failure_reason: String(o.failure_reason),
        no_show_confirmed_at: o.no_show_confirmed_at ?? null,
        ready_at: lastAt("ready_for_pickup"),
        cancelled_at: lastAt("cancelled"),
      };
    });

    return { rows, total: count ?? rows.length };
  },

  /** حالات عدم الحضور من طلبات الاستلام في آخر 30 يوماً. عدّ على الخادم لأن جلب الصفوف يقف عند 1000. */
  async restaurantRate(restaurantId: string): Promise<{ noShows: number; total: number }> {
    const since = new Date(Date.now() - 30 * DAY_MS).toISOString();
    const base = () =>
      supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("restaurant_id", restaurantId)
        .eq("order_type", "pickup")
        .gte("created_at", since);
    const [all, noShows] = await Promise.all([base(), base().in("failure_reason", NO_SHOW_REASONS)]);
    if (all.error || noShows.error) throw all.error ?? noShows.error;
    return { noShows: noShows.count ?? 0, total: all.count ?? 0 };
  },

  /** حد المنع من الإعدادات، أو null إن تعذّرت قراءته */
  async refusalLimit(): Promise<number | null> {
    const { data, error } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "customer_refusals_before_block")
      .maybeSingle();
    if (error || data?.value == null) return null;
    const limit = Number(data.value);
    return Number.isFinite(limit) ? limit : null;
  },

  /** طلب واحد لكل أمر مهما تكرر الضغط أثناء الإرسال */
  confirm(orderId: string, reason: string): Promise<void> {
    let pending = inFlight.get(orderId);
    if (!pending) {
      pending = confirmOnce(orderId, reason).finally(() => inFlight.delete(orderId));
      inFlight.set(orderId, pending);
    }
    return pending;
  },
};
