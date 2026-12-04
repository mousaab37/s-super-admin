import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../../lib/supabase/client";

export type QuickSearchResult = {
  restaurants: { id: string; name: string; isActive: boolean }[];
  drivers: { id: string; name: string; phone: string }[];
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
    orders: (d.orders ?? []).map((r: any) => ({
      id: String(r.id),
      orderNumber: String(r.order_number ?? ""),
      status: r.status ?? "",
    })),
  };
}

/** بحث الهيدر بتأخير 300ms، ويعمل من حرفين */
export function useQuickSearch(rawQuery: string) {
  const [debounced, setDebounced] = useState(rawQuery.trim());
  useEffect(() => {
    const t = setTimeout(() => setDebounced(rawQuery.trim()), 300);
    return () => clearTimeout(t);
  }, [rawQuery]);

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
