import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../../lib/supabase/client";
import { useDebouncedValue } from "../../../lib/useDebouncedValue";

export type QuickSearchResult = {
  restaurants: { id: string; name: string; isActive: boolean }[];
  drivers: { id: string; name: string; phone: string }[];
  customers: { id: string; name: string; phone: string }[];
  orders: { id: string; orderNumber: string; status: string }[];
};

export const QUICK_SEARCH_MIN_CHARS = 2;

export async function quickSearch(q: string): Promise<QuickSearchResult> {
  const { data, error } = await supabase.rpc("admin_quick_search", { p_q: q });
  if (error) throw error;
  const d = (data ?? {}) as any;
  return {
    restaurants: (d.restaurants ?? []).map((r: any) => ({
      id: String(r.id),
      name: r.name ?? "",
      isActive: r.is_active !== false,
    })),
    drivers: (d.drivers ?? []).map((r: any) => ({
      id: String(r.id),
      name: r.name ?? "",
      phone: r.phone ?? "",
    })),
    customers: (d.customers ?? []).map((r: any) => ({
      id: String(r.id),
      name: r.name ?? "",
      phone: r.phone ?? "",
    })),
    orders: (d.orders ?? []).map((r: any) => ({
      id: String(r.id),
      orderNumber: String(r.order_number ?? ""),
      status: r.status ?? "",
    })),
  };
}

/** بحث الهيدر بتأخير 300ms، ويعمل من حرفين */
export function useQuickSearch(rawQuery: string) {
  const debounced = useDebouncedValue(rawQuery.trim());
  const enabled = debounced.length >= QUICK_SEARCH_MIN_CHARS;
  const query = useQuery({
    queryKey: ["quick-search", debounced],
    queryFn: () => quickSearch(debounced),
    enabled,
    staleTime: 30_000,
  });
  const pending = rawQuery.trim() !== debounced;
  return { ...query, enabled, pending };
}
