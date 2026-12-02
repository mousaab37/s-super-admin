import { COMMON_RPC_ERROR_MESSAGES, mapRpcError } from "../../../lib/http/rpcErrorMap";
import { supabase } from "../../../lib/supabase/client";
import type { RefusalCustomer } from "../types";

const LOAD_ERROR = "تعذّر تحميل الزبائن، حاول مرة أخرى";

interface RefusalCustomerRow {
  user_id: string;
  full_name: string | null;
  phone: string | null;
  delivery_refusals: number | string | null;
  ordering_blocked_at: string | null;
  ordering_block_reason: string | null;
  last_refusal_at: string | null;
}

function mapRow(row: RefusalCustomerRow): RefusalCustomer {
  return {
    user_id: String(row.user_id),
    full_name: row.full_name ?? null,
    phone: row.phone ?? null,
    delivery_refusals: Number(row.delivery_refusals ?? 0),
    ordering_blocked_at: row.ordering_blocked_at ?? null,
    ordering_block_reason: row.ordering_block_reason ?? null,
    last_refusal_at: row.last_refusal_at ?? null,
  };
}

export const refusalsApi = {
  /** الزبائن الذين لهم رفضات أو منع، والممنوعون أولاً (ترتيب الخادم). */
  async listRefusalCustomers(): Promise<RefusalCustomer[]> {
    const { data, error } = await supabase.rpc("admin_refusal_customers");
    if (error) throw mapRpcError(error, COMMON_RPC_ERROR_MESSAGES, LOAD_ERROR);
    return ((data ?? []) as RefusalCustomerRow[]).map(mapRow);
  },

  async unblockCustomer(userId: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc("admin_unblock_customer", {
      p_user_id: userId,
      p_reason: reason.trim(),
    });
    if (error) throw mapRpcError(error, COMMON_RPC_ERROR_MESSAGES);
  },
};
