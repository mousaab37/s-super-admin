export type LedgerAccountType = "restaurant" | "driver";

export interface LedgerBalanceRow {
  account_id: string;
  account_name: string;
  phone: string | null;
  is_active: boolean;
  balance: number;
  balance_rounded: number;
  entries_count: number;
  last_entry_at: string | null;
}

export interface LedgerEntryDetail {
  entry_type: string;
  amount: number;
  created_at: string;
}

export interface LedgerStatementDetails {
  entries: LedgerEntryDetail[];
  pickup_payment_amount: number | null;
  customer_payment_amount: number | null;
  delivery_fee_amount: number | null;
  is_free_delivery: boolean;
  commission_amount: number | null;
  platform_discount_amount: number | null;
  driver_payout_amount: number | null;
}

export interface LedgerStatementRow {
  row_key: string;
  occurred_at: string;
  kind: string;
  order_id: string | null;
  order_number: string | null;
  net_amount: number;
  running_balance: number;
  details: LedgerStatementDetails | null;
  note: string | null;
}

export interface LedgerStatementParams {
  accountType: LedgerAccountType;
  accountId: string;
  from?: string;
  to?: string;
}
