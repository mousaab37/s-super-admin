import { supabase } from "../../../lib/supabase/client";
import type { RefusalCustomer } from "../types";

const LOAD_ERROR = "تعذّر تحميل الزبائن، حاول مرة أخرى";
const ACTION_ERROR = "تعذّر تنفيذ العملية، حاول مرة أخرى";

/** رموز أخطاء الخادم (تظهر داخل رسالة الاستثناء) ورسالتها العربية. */
const REFUSAL_ERROR_MESSAGES: ReadonlyArray<readonly [code: string, message: string]> = [
  ["FORBIDDEN", "هذه العملية للإدارة فقط"],
  ["REASON_REQUIRED", "يجب كتابة سبب (3 أحرف على الأقل)"],
];

function mapRefusalError(error: unknown, fallback: string): Error {
  const message = String((error as { message?: unknown } | null)?.message ?? "");
  const known = REFUSAL_ERROR_MESSAGES.find(([code]) => message.includes(code));
  return new Error(known ? known[1] : fallback);
}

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
    if (error) throw mapRefusalError(error, LOAD_ERROR);
    return ((data ?? []) as RefusalCustomerRow[]).map(mapRow);
  },

  async unblockCustomer(userId: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc("admin_unblock_customer", {
      p_user_id: userId,
      p_reason: reason.trim(),
    });
    if (error) throw mapRefusalError(error, ACTION_ERROR);
  },
};
