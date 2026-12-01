import { supabase } from "../../../lib/supabase/client";
import type {
  LedgerAccountType,
  LedgerBalanceRow,
  LedgerEntryDetail,
  LedgerStatementDetails,
  LedgerStatementParams,
  LedgerStatementRow,
} from "../types";

export const LEDGER_FORBIDDEN_MESSAGE = "هذه الصفحة للإدارة فقط";
const LEDGER_DEFAULT_ERROR = "تعذّر تحميل البيانات، حاول مرة أخرى";

function mapLedgerRpcError(error: unknown): Error {
  const message = String((error as { message?: unknown } | null)?.message ?? "");
  return new Error(message.includes("FORBIDDEN") ? LEDGER_FORBIDDEN_MESSAGE : LEDGER_DEFAULT_ERROR);
}

const toNumber = (v: unknown): number => Number(v ?? 0);
const toNumberOrNull = (v: unknown): number | null =>
  v === null || v === undefined || v === "" ? null : Number(v);

function mapEntry(raw: any): LedgerEntryDetail {
  return {
    entry_type: String(raw?.entry_type ?? ""),
    amount: toNumber(raw?.amount),
    created_at: String(raw?.created_at ?? ""),
  };
}

function mapDetails(raw: any): LedgerStatementDetails | null {
  if (!raw || typeof raw !== "object") return null;
  return {
    entries: Array.isArray(raw.entries) ? raw.entries.map(mapEntry) : [],
    pickup_payment_amount: toNumberOrNull(raw.pickup_payment_amount),
    customer_payment_amount: toNumberOrNull(raw.customer_payment_amount),
    delivery_fee_amount: toNumberOrNull(raw.delivery_fee_amount),
    is_free_delivery: Boolean(raw.is_free_delivery),
    commission_amount: toNumberOrNull(raw.commission_amount),
    platform_discount_amount: toNumberOrNull(raw.platform_discount_amount),
    driver_payout_amount: toNumberOrNull(raw.driver_payout_amount),
  };
}

export const ledgerApi = {
  async getLedgerBalances(accountType: LedgerAccountType): Promise<LedgerBalanceRow[]> {
    const { data, error } = await supabase.rpc("admin_ledger_balances", {
      p_account_type: accountType,
    });
    if (error) throw mapLedgerRpcError(error);

    return ((data ?? []) as any[]).map((row) => ({
      account_id: String(row.account_id),
      account_name: String(row.account_name ?? ""),
      phone: row.phone ?? null,
      is_active: Boolean(row.is_active),
      balance: toNumber(row.balance),
      balance_rounded: toNumber(row.balance_rounded),
      entries_count: toNumber(row.entries_count),
      last_entry_at: row.last_entry_at ?? null,
    }));
  },

  async getLedgerStatement(params: LedgerStatementParams): Promise<LedgerStatementRow[]> {
    const { data, error } = await supabase.rpc("ledger_statement", {
      p_account_type: params.accountType,
      p_account_id: params.accountId,
      p_from: params.from ?? null,
      p_to: params.to ?? null,
    });
    if (error) throw mapLedgerRpcError(error);

    return ((data ?? []) as any[]).map((row) => ({
      row_key: String(row.row_key),
      occurred_at: String(row.occurred_at),
      kind: String(row.kind),
      order_id: row.order_id ?? null,
      order_number: row.order_number ?? null,
      net_amount: toNumber(row.net_amount),
      running_balance: toNumber(row.running_balance),
      details: mapDetails(row.details),
      note: row.note ?? null,
    }));
  },
};
