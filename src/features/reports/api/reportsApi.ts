import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { supabase } from "../../../lib/supabase/client";
import { COMMON_RPC_ERROR_MESSAGES, mapRpcError } from "../../../lib/http/rpcErrorMap";
import type { ProfitRange } from "../../finance/types";
import { LOG_PAGE_SIZE } from "../../audit/components/LogFilters";

export type CustomersSort = "orders" | "total" | "avg" | "last";
export type DriversSort = "orders" | "earnings" | "fees" | "commission" | "balance";
export type RestaurantsSort = "orders" | "sales" | "commission" | "balance";

export interface ReportPage<T> {
  rows: T[];
  total: number;
}

export interface CustomerReportRow {
  rank: number;
  customerId: string;
  fullName: string;
  phone: string;
  deliveredOrders: number;
  totalSpent: number;
  avgOrder: number | null;
  lastOrderAt: string | null;
}

export interface DriverReportRow {
  rank: number;
  driverId: string;
  fullName: string;
  phone: string;
  isActive: boolean;
  deliveredOrders: number;
  deliveryFees: number;
  driverEarnings: number;
  /** null لمن لا يملك finance.view. */
  platformCommission: number | null;
  /** الرصيد الحالي؛ null لمن لا يملك finance.view. */
  balance: number | null;
}

export interface RestaurantReportRow {
  rank: number;
  restaurantId: string;
  restaurantName: string;
  isActive: boolean;
  deliveredOrders: number;
  sales: number;
  platformCommission: number | null;
  balance: number | null;
}

type Raw = Record<string, unknown>;

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function numOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function str(value: unknown): string {
  return value === null || value === undefined ? "" : String(value);
}

interface Params {
  range: ProfitRange;
  sort: string;
  search: string;
  page: number;
}

async function fetchReport<T>(fn: string, params: Params, map: (r: Raw) => T): Promise<ReportPage<T>> {
  const { data, error } = await supabase.rpc(fn, {
    p_from: params.range.from ?? null,
    p_to: params.range.to ?? null,
    p_sort: params.sort,
    p_search: params.search || null,
    p_limit: LOG_PAGE_SIZE,
    p_offset: params.page * LOG_PAGE_SIZE,
  });
  if (error) throw mapRpcError(error, COMMON_RPC_ERROR_MESSAGES, "تعذّر تحميل التقرير");
  const raw = (Array.isArray(data) ? data : []) as Raw[];
  return { rows: raw.map(map), total: raw.length > 0 ? num(raw[0].total_count) : 0 };
}

export const getCustomersReport = (p: Params) =>
  fetchReport<CustomerReportRow>("admin_report_customers", p, (r) => ({
    rank: num(r.rank),
    customerId: str(r.customer_id),
    fullName: str(r.full_name),
    phone: str(r.phone),
    deliveredOrders: num(r.delivered_orders),
    totalSpent: num(r.total_spent),
    avgOrder: numOrNull(r.avg_order),
    lastOrderAt: r.last_order_at ? str(r.last_order_at) : null,
  }));

export const getDriversReport = (p: Params) =>
  fetchReport<DriverReportRow>("admin_report_drivers", p, (r) => ({
    rank: num(r.rank),
    driverId: str(r.driver_id),
    fullName: str(r.full_name),
    phone: str(r.phone),
    isActive: Boolean(r.is_active),
    deliveredOrders: num(r.delivered_orders),
    deliveryFees: num(r.delivery_fees),
    driverEarnings: num(r.driver_earnings),
    platformCommission: numOrNull(r.platform_commission),
    balance: numOrNull(r.balance),
  }));

export const getRestaurantsReport = (p: Params) =>
  fetchReport<RestaurantReportRow>("admin_report_restaurants", p, (r) => ({
    rank: num(r.rank),
    restaurantId: str(r.restaurant_id),
    restaurantName: str(r.restaurant_name),
    isActive: Boolean(r.is_active),
    deliveredOrders: num(r.delivered_orders),
    sales: num(r.sales),
    platformCommission: numOrNull(r.platform_commission),
    balance: numOrNull(r.balance),
  }));

export function useCustomersReport(range: ProfitRange, sort: CustomersSort, search: string, page: number, enabled = true) {
  return useQuery({
    queryKey: ["admin-report-customers", range.from ?? null, range.to ?? null, sort, search, page],
    queryFn: () => getCustomersReport({ range, sort, search, page }),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useDriversReport(range: ProfitRange, sort: DriversSort, search: string, page: number, enabled = true) {
  return useQuery({
    queryKey: ["admin-report-drivers", range.from ?? null, range.to ?? null, sort, search, page],
    queryFn: () => getDriversReport({ range, sort, search, page }),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useRestaurantsReport(range: ProfitRange, sort: RestaurantsSort, search: string, page: number, enabled = true) {
  return useQuery({
    queryKey: ["admin-report-restaurants", range.from ?? null, range.to ?? null, sort, search, page],
    queryFn: () => getRestaurantsReport({ range, sort, search, page }),
    enabled,
    placeholderData: keepPreviousData,
  });
}
