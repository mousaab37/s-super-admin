import { supabase } from "../../../lib/supabase/client";
import { COMMON_RPC_ERROR_MESSAGES, mapRpcError } from "../../../lib/http/rpcErrorMap";

export type RatingKind = "restaurant" | "driver";
export type RatingTypeFilter = "all" | RatingKind;

export interface RatingRow {
  kind: RatingKind;
  id: string;
  created_at: string;
  rating: number;
  /** للمطعم فقط */
  review: string | null;
  target_id: string | null;
  target_name: string | null;
  order_id: string | null;
  order_number: string | null;
  customer_id: string | null;
  customer_name: string | null;
}

export interface RatingsQuery {
  type: RatingTypeFilter;
  target: string;
  /** 1–5، أو "" للكل */
  rating: string;
  search: string;
  /** ISO، شامل */
  from: string;
  /** ISO، غير شامل */
  to: string;
  page: number;
  pageSize: number;
}

export interface RestaurantRatingSummary {
  id: string;
  restaurant_name: string;
  rating: number | null;
  total_reviews: number | null;
}

export const ratingsApi = {
  async listRatings({
    type,
    target,
    rating,
    search,
    from,
    to,
    page,
    pageSize,
  }: RatingsQuery): Promise<{ rows: RatingRow[]; total: number }> {
    const { data, error } = await supabase.rpc("admin_ratings", {
      p_type: type,
      p_target: target || null,
      p_rating: rating ? Number(rating) : null,
      p_search: search || null,
      p_from: from || null,
      p_to: to || null,
      p_limit: pageSize,
      p_offset: page * pageSize,
    });
    if (error) throw mapRpcError(error, COMMON_RPC_ERROR_MESSAGES, "تعذّر تحميل التقييمات");
    const raws = (data ?? []) as any[];
    const str = (v: unknown) => (v == null || v === "" ? null : String(v));
    return {
      rows: raws.map((r) => ({
        kind: r.kind === "driver" ? "driver" : "restaurant",
        id: String(r.id),
        created_at: String(r.created_at),
        rating: Number(r.rating),
        review: str(r.review),
        target_id: str(r.target_id),
        target_name: str(r.target_name),
        order_id: str(r.order_id),
        order_number: str(r.order_number),
        customer_id: str(r.customer_id),
        customer_name: str(r.customer_name),
      })),
      total: raws.length ? Number(raws[0].total_count ?? 0) : 0,
    };
  },

  async getRestaurantRatingSummary(): Promise<RestaurantRatingSummary[]> {
    const { data, error } = await supabase
      .from("restaurants")
      .select("id, restaurant_name, rating, total_reviews")
      .order("rating", { ascending: false, nullsFirst: false });

    if (error) throw error;

    return ((data || []) as any[]).map((r) => ({
      id: String(r.id),
      restaurant_name: r.restaurant_name,
      rating: r.rating != null ? Number(r.rating) : null,
      total_reviews: r.total_reviews != null ? Number(r.total_reviews) : null,
    }));
  },
};
