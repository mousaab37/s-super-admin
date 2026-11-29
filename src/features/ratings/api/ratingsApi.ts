import { supabase } from "../../../lib/supabase/client";

export interface RatingCustomer {
  id: string;
  full_name: string | null;
  phone: string | null;
}

export interface RatingRow {
  id: string;
  restaurant_id: string;
  user_id: string;
  order_id: string | null;
  rating: number;
  review: string | null;
  created_at: string;
  restaurant: { id: string; restaurant_name: string } | null;
  order: { id: string; order_number: string | number | null } | null;
  customer: RatingCustomer | null;
}

export interface RestaurantRatingSummary {
  id: string;
  restaurant_name: string;
  rating: number | null;
  total_reviews: number | null;
}

export const ratingsApi = {
  async getRatings(): Promise<{ rows: RatingRow[]; total: number }> {
    const { data, error, count } = await supabase
      .from("restaurant_ratings")
      .select(
        "id, restaurant_id, user_id, order_id, rating, review, created_at, restaurant:restaurants(id, restaurant_name), order:orders(id, order_number)",
        { count: "exact" }
      )
      .order("created_at", { ascending: false })
      .limit(500);

    if (error) throw error;

    const rows = (data || []) as any[];
    const userIds = Array.from(new Set(rows.map((r) => r.user_id).filter(Boolean)));

    const customers = new Map<string, RatingCustomer>();
    if (userIds.length > 0) {
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, full_name, phone")
        .in("id", userIds);
      if (profilesError) {
        console.warn("Failed to load rating customers:", profilesError);
      }
      for (const p of (profiles || []) as RatingCustomer[]) {
        customers.set(p.id, p);
      }
    }

    return {
      rows: rows.map((r) => ({
        id: String(r.id),
        restaurant_id: String(r.restaurant_id),
        user_id: String(r.user_id),
        order_id: r.order_id ? String(r.order_id) : null,
        rating: Number(r.rating),
        review: r.review ?? null,
        created_at: r.created_at,
        restaurant: r.restaurant ?? null,
        order: r.order ?? null,
        customer: customers.get(r.user_id) ?? null,
      })),
      total: count ?? rows.length,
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
