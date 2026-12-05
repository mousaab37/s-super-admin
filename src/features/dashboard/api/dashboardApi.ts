import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../../lib/supabase/client";
import { COMMON_RPC_ERROR_MESSAGES, mapRpcError } from "../../../lib/http/rpcErrorMap";
import type { ProfitRange } from "../../finance/types";

export interface DashboardTopEntry {
  id: string;
  name: string;
  delivered: number;
}

export interface DashboardFinance {
  sales: number;
  netProfit: number;
  restaurantCommissions: number;
  deliveryCommissions: number;
}

export interface DashboardData {
  totals: {
    orders: number;
    restaurants: number;
    activeRestaurants: number;
    drivers: number;
    activeDrivers: number;
    menuItems: number;
    customers: number;
    newCustomers: number;
  };
  statusCounts: Record<string, number>;
  topRestaurants: DashboardTopEntry[];
  topDrivers: DashboardTopEntry[];
  /** null لمن لا يملك صلاحية المالية (الدعم). */
  finance: DashboardFinance | null;
}

type Raw = Record<string, unknown>;

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function mapTop(value: unknown): DashboardTopEntry[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    const r = (item ?? {}) as Raw;
    return { id: String(r.id ?? ""), name: String(r.name ?? ""), delivered: num(r.delivered) };
  });
}

function mapDashboard(raw: Raw): DashboardData {
  const totals = (raw.totals ?? {}) as Raw;
  const counts = (raw.status_counts ?? {}) as Raw;
  const fin = raw.finance as Raw | null | undefined;
  return {
    totals: {
      orders: num(totals.orders),
      restaurants: num(totals.restaurants),
      activeRestaurants: num(totals.active_restaurants),
      drivers: num(totals.drivers),
      activeDrivers: num(totals.active_drivers),
      menuItems: num(totals.menu_items),
      customers: num(totals.customers),
      newCustomers: num(totals.new_customers),
    },
    statusCounts: Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, num(v)])),
    topRestaurants: mapTop(raw.top_restaurants),
    topDrivers: mapTop(raw.top_drivers),
    finance: fin
      ? {
          sales: num(fin.sales),
          netProfit: num(fin.net_profit),
          restaurantCommissions: num(fin.restaurant_commissions),
          deliveryCommissions: num(fin.delivery_commissions),
        }
      : null,
  };
}

export async function getDashboard(range: ProfitRange): Promise<DashboardData> {
  const { data, error } = await supabase.rpc("admin_dashboard", {
    p_from: range.from ?? null,
    p_to: range.to ?? null,
  });
  if (error) throw mapRpcError(error, COMMON_RPC_ERROR_MESSAGES, "تعذّر تحميل لوحة المعلومات");
  return mapDashboard((data ?? {}) as Raw);
}

export function useDashboard(range: ProfitRange, enabled = true) {
  return useQuery({
    queryKey: ["admin-dashboard", range.from ?? null, range.to ?? null],
    queryFn: () => getDashboard(range),
    enabled,
  });
}
