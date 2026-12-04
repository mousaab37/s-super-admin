import { COMMON_RPC_ERROR_MESSAGES, mapRpcError, type RpcErrorMessages } from "../../../lib/http/rpcErrorMap";
import { supabase } from "../../../lib/supabase/client";
import type {
  CustomerAddress,
  CustomerDetail,
  CustomerOrder,
  CustomerRow,
  CustomersPage,
  CustomersQuery,
} from "../types";

const LOAD_ERROR = "تعذّر تحميل الزبائن، حاول مرة أخرى";

export const CUSTOMER_RPC_ERRORS: RpcErrorMessages = [
  ["ALREADY_BLOCKED", "الزبون ممنوع من الطلب أصلاً"],
  ["ACCOUNT_NOT_FOUND", "الحساب غير موجود"],
  ...COMMON_RPC_ERROR_MESSAGES,
];

type Raw = Record<string, unknown>;

const str = (v: unknown): string | null => (v === null || v === undefined ? null : String(v));
const num = (v: unknown): number => Number(v ?? 0);
const numOrNull = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

function mapRow(r: Raw): CustomerRow {
  return {
    id: String(r.id),
    full_name: str(r.full_name),
    phone: str(r.phone),
    created_at: String(r.created_at),
    orders_count: num(r.orders_count),
    delivered_count: num(r.delivered_count),
    delivered_total: num(r.delivered_total),
    last_order_at: str(r.last_order_at),
    delivery_refusals: num(r.delivery_refusals),
    ordering_blocked_at: str(r.ordering_blocked_at),
    ordering_block_reason: str(r.ordering_block_reason),
    ordering_blocked_by: str(r.ordering_blocked_by),
    blocked_by_name: str(r.blocked_by_name),
  };
}

function mapAddress(r: Raw): CustomerAddress {
  return {
    id: String(r.id),
    label: str(r.label),
    address: str(r.address),
    city: str(r.city),
    latitude: numOrNull(r.latitude),
    longitude: numOrNull(r.longitude),
    is_default: Boolean(r.is_default),
  };
}

function mapOrder(r: Raw): CustomerOrder {
  return {
    id: String(r.id),
    order_number: str(r.order_number),
    created_at: String(r.created_at),
    status: String(r.status ?? ""),
    restaurant_name: str(r.restaurant_name),
    amount: num(r.amount),
    failure_reason: str(r.failure_reason),
  };
}

export const customersApi = {
  async listCustomers({ search, filter, page, pageSize }: CustomersQuery): Promise<CustomersPage> {
    const { data, error } = await supabase.rpc("admin_customers", {
      p_search: search.trim() || null,
      p_filter: filter,
      p_limit: pageSize,
      p_offset: page * pageSize,
    });
    if (error) throw mapRpcError(error, CUSTOMER_RPC_ERRORS, LOAD_ERROR);
    const raws = (data ?? []) as Raw[];
    return { rows: raws.map(mapRow), total: raws.length ? num(raws[0].total_count) : 0 };
  },

  async getCustomerDetail(id: string): Promise<CustomerDetail> {
    const { data, error } = await supabase.rpc("admin_customer_detail", { p_user_id: id });
    if (error) throw mapRpcError(error, CUSTOMER_RPC_ERRORS, LOAD_ERROR);
    const d = (data ?? {}) as Raw;
    return {
      id: String(d.id),
      full_name: str(d.full_name),
      phone: str(d.phone),
      whatsapp_number: str(d.whatsapp_number),
      created_at: String(d.created_at),
      delivery_refusals: num(d.delivery_refusals),
      ordering_blocked_at: str(d.ordering_blocked_at),
      ordering_block_reason: str(d.ordering_block_reason),
      ordering_blocked_by: str(d.ordering_blocked_by),
      blocked_by_name: str(d.blocked_by_name),
      addresses: ((d.addresses ?? []) as Raw[]).map(mapAddress),
      orders: ((d.orders ?? []) as Raw[]).map(mapOrder),
    };
  },

  async blockCustomer(id: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc("admin_block_customer", { p_user_id: id, p_reason: reason.trim() });
    if (error) throw mapRpcError(error, CUSTOMER_RPC_ERRORS);
  },

  async unblockCustomer(id: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc("admin_unblock_customer", { p_user_id: id, p_reason: reason.trim() });
    if (error) throw mapRpcError(error, CUSTOMER_RPC_ERRORS);
  },
};
