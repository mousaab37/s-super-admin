import { supabase } from "../../../lib/supabase/client";
import type { Restaurant } from "../../../types";

export interface SupabaseRestaurantRow {
  id: string;
  restaurant_name: string;
  restaurant_description?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  phone?: string | null;
  category_id?: string | null;
  logo_url?: string | null;
  thumbnail_url?: string | null;
  rating?: number | null;
  total_reviews?: number | null;
  commission_rate?: number | null;
  minimum_order?: number | null;
  preparation_time_minutes?: number | null;
  is_open?: boolean | null;
  is_featured?: boolean | null;
  is_familiar_brand?: boolean | null;
  price_matches?: boolean | null;
  is_active?: boolean | null;
  created_at?: string | null;
  owner_id?: string | null;
}

const isUuid = (val?: string | null): boolean =>
  !!val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

export function mapRowToRestaurant(row: SupabaseRestaurantRow): Restaurant {
  return {
    id: String(row.id),
    ownerId: row.owner_id || undefined,
    restaurantName: row.restaurant_name || "مطعم بدون اسم",
    restaurantDescription: row.restaurant_description || "",
    address: row.address || "دير الزور، سوريا",
    latitude: Number(row.latitude) || 35.3359,
    longitude: Number(row.longitude) || 40.1408,
    phone: row.phone || "",
    categoryId: row.category_id || undefined,
    logoUrl: row.logo_url || undefined,
    thumbnailUrl: row.thumbnail_url || undefined,
    rating: row.rating != null ? Number(row.rating) : null,
    totalReviews: Number(row.total_reviews) || 0,
    commissionRate: Number(row.commission_rate),
    minimumOrder: Number(row.minimum_order) || 0,
    preparationTimeMinutes: Number(row.preparation_time_minutes) || 25,
    isOpen: row.is_open ?? true,
    isFeatured: row.is_featured ?? false,
    isFamiliarBrand: row.is_familiar_brand ?? false,
    priceMatches: row.price_matches ?? true,
    isActive: row.is_active ?? true,
    isApproved: true,
    createdAt: row.created_at || new Date().toISOString(),
  };
}

export interface RestaurantAreaRow {
  restaurantId: string;
  areaId: string | null;
  areaName: string | null;
}

/** Arabic messages for server errors raised when saving a restaurant. */
export function restaurantSaveErrorMessage(error: any): string | null {
  const msg = String(error?.message || "");
  if (msg.includes("OUTSIDE_SERVICE_AREA")) {
    return "موقع المطعم خارج منطقة الخدمة. ارسم المنطقة أولاً من صفحة مناطق الخدمة";
  }
  return null;
}

export async function getRestaurantAreas(): Promise<RestaurantAreaRow[]> {
  const { data, error } = await supabase.rpc("admin_restaurant_areas");
  if (error) throw error;
  return ((data as any[]) || []).map((r) => ({
    restaurantId: String(r.restaurant_id),
    areaId: r.area_id ? String(r.area_id) : null,
    areaName: r.area_name ?? null,
  }));
}

/** Preview only: the server decides whether a location is accepted. */
export async function getServiceAreaAt(
  lat: number,
  lng: number
): Promise<{ areaId: string; areaName: string } | null> {
  const { data, error } = await supabase.rpc("service_area_at", { p_lat: lat, p_lng: lng });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || !row.area_id) return null;
  return { areaId: String(row.area_id), areaName: String(row.area_name ?? "") };
}

export interface VendorWithoutRestaurant {
  id: string;
  fullName: string;
  username: string | null;
  phone: string | null;
}

export const restaurantsSupabaseApi = {
  /** حسابات التجار التي لا يملك أي منها مطعماً (الخطوة 2 لم تكتمل) */
  async getVendorsWithoutRestaurant(ownerIds: Set<string>): Promise<VendorWithoutRestaurant[]> {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, username, phone, created_at")
      .eq("role", "vendor")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data || [])
      .filter((p: any) => !ownerIds.has(String(p.id)))
      .map((p: any) => ({
        id: String(p.id),
        fullName: p.full_name || "",
        username: p.username ?? null,
        phone: p.phone ?? null,
      }));
  },

  /**
   * Fetch all real restaurants from Supabase
   */
  async getRestaurants(): Promise<{ data: Restaurant[]; error: any }> {
    try {
      const { data, error } = await supabase
        .from("restaurants")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        console.warn("Supabase fetch restaurants error:", error);
        return { data: [], error };
      }

      const mapped = (data || []).map((row: any) => mapRowToRestaurant(row));

      // Merge service areas; a failure here must not break the page
      try {
        const areas = await getRestaurantAreas();
        const byId = new Map(areas.map((a) => [a.restaurantId, a]));
        for (const r of mapped) {
          const a = byId.get(r.id);
          r.areaKnown = true;
          r.areaId = a?.areaId ?? null;
          r.areaName = a?.areaName ?? null;
        }
      } catch (areaErr) {
        console.warn("admin_restaurant_areas failed:", areaErr);
        for (const r of mapped) r.areaKnown = false;
      }

      return { data: mapped, error: null };
    } catch (err) {
      console.error("Exception fetching restaurants from Supabase:", err);
      return { data: [], error: err };
    }
  },

  /**
    * Insert a new real restaurant into Supabase
   */
  async createRestaurant(
    payload: Omit<Restaurant, "id" | "rating" | "totalReviews" | "isApproved" | "createdAt"> & {
      owner_id?: string | null;
      ownerId?: string | null;
    }
  ): Promise<{ data: Restaurant | null; error: any }> {
    try {
      const ownerUuid = payload.owner_id || payload.ownerId;
      const insertData: Record<string, any> = {
        restaurant_name: payload.restaurantName,
        restaurant_description: payload.restaurantDescription || "",
        address: payload.address || "دير الزور، سوريا",
        latitude: payload.latitude || 35.3359,
        longitude: payload.longitude || 40.1408,
        phone: payload.phone || "",
        category_id: isUuid(payload.categoryId) ? payload.categoryId : null,
        logo_url: payload.logoUrl || null,
        thumbnail_url: payload.thumbnailUrl || null,
        commission_rate: payload.commissionRate ?? 15.0,
        minimum_order: payload.minimumOrder ?? 15.0,
        preparation_time_minutes: payload.preparationTimeMinutes ?? 25,
        is_open: payload.isOpen ?? true,
        is_featured: payload.isFeatured ?? false,
        is_familiar_brand: payload.isFamiliarBrand ?? false,
        price_matches: payload.priceMatches ?? true,
        is_active: payload.isActive ?? true,
      };

      if (ownerUuid && isUuid(ownerUuid)) {
        insertData.owner_id = ownerUuid;
      }

      const { data, error } = await supabase
        .from("restaurants")
        .insert([insertData])
        .select()
        .single();

      if (error) {
        return { data: null, error };
      }

      return { data: mapRowToRestaurant(data), error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  },

  /**
   * Update an existing restaurant in Supabase
   */
  async updateRestaurant(
    id: string,
    updates: Partial<Restaurant>
  ): Promise<{ data: Restaurant | null; error: any }> {
    try {
      const updateData: Record<string, any> = {};
      if (updates.restaurantName !== undefined) updateData.restaurant_name = updates.restaurantName;
      if (updates.restaurantDescription !== undefined) updateData.restaurant_description = updates.restaurantDescription;
      if (updates.address !== undefined) updateData.address = updates.address;
      if (updates.latitude !== undefined) updateData.latitude = updates.latitude;
      if (updates.longitude !== undefined) updateData.longitude = updates.longitude;
      if (updates.phone !== undefined) updateData.phone = updates.phone;
      if (updates.categoryId !== undefined) updateData.category_id = isUuid(updates.categoryId) ? updates.categoryId : null;
      if (updates.logoUrl !== undefined) updateData.logo_url = updates.logoUrl;
      if (updates.thumbnailUrl !== undefined) updateData.thumbnail_url = updates.thumbnailUrl;
      if (updates.commissionRate !== undefined) updateData.commission_rate = updates.commissionRate;
      if (updates.minimumOrder !== undefined) updateData.minimum_order = updates.minimumOrder;
      if (updates.preparationTimeMinutes !== undefined) updateData.preparation_time_minutes = updates.preparationTimeMinutes;
      if (updates.isOpen !== undefined) updateData.is_open = updates.isOpen;
      if (updates.isFeatured !== undefined) updateData.is_featured = updates.isFeatured;
      if (updates.isFamiliarBrand !== undefined)
        updateData.is_familiar_brand = updates.isFamiliarBrand;
      if (updates.priceMatches !== undefined) updateData.price_matches = updates.priceMatches;
      if (updates.isActive !== undefined) updateData.is_active = updates.isActive;

      const { data, error } = await supabase
        .from("restaurants")
        .update(updateData)
        .eq("id", id)
        .select()
        .single();

      if (error) {
        return { data: null, error };
      }

      return { data: mapRowToRestaurant(data), error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  },

  /**
   * Delete a restaurant from Supabase
   */
  async deleteRestaurant(id: string): Promise<{ success: boolean; error: any }> {
    try {
      const { data, error } = await supabase
        .from("restaurants")
        .delete()
        .eq("id", id)
        .select("id");

      if (error) {
        return { success: false, error };
      }
      // RLS hides rows the caller may not delete: 0 rows means it was refused, not deleted.
      if (!data || data.length === 0) {
        return { success: false, error: { code: "42501" } };
      }

      return { success: true, error: null };
    } catch (err) {
      return { success: false, error: err };
    }
  },

  /**
   * Toggle restaurant open/closed in Supabase
   */
  async toggleOpen(id: string, currentIsOpen: boolean): Promise<{ success: boolean; error: any }> {
    try {
      const { data, error } = await supabase
        .from("restaurants")
        .update({ is_open: !currentIsOpen })
        .eq("id", id)
        .select("id");

      if (error) return { success: false, error };
      // RLS hides rows the caller may not update: 0 rows means it was refused.
      if (!data?.length) return { success: false, error: { code: "42501" } };
      return { success: true, error: null };
    } catch (err) {
      return { success: false, error: err };
    }
  },

  /**
   * Toggle restaurant active/inactive in Supabase
   */
  async toggleActive(id: string, currentIsActive: boolean): Promise<{ success: boolean; error: any }> {
    try {
      const { data, error } = await supabase
        .from("restaurants")
        .update({ is_active: !currentIsActive })
        .eq("id", id)
        .select("id");

      if (error) return { success: false, error };
      // RLS hides rows the caller may not update: 0 rows means it was refused.
      if (!data?.length) return { success: false, error: { code: "42501" } };
      return { success: true, error: null };
    } catch (err) {
      return { success: false, error: err };
    }
  },

  /**
   * Subscribe to real-time changes
   */
  subscribeToChanges(onUpdate: () => void) {
    const channel = supabase
      .channel("public:restaurants")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "restaurants" },
        () => {
          onUpdate();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },
};
