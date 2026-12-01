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

/** الحد الأدنى من بيانات الطرف لفتح كشفه وتسويته (يصلح لصف الأرصدة وصف المتأخرين). */
export type LedgerAccountRef = Pick<LedgerBalanceRow, "account_id" | "account_name" | "balance_rounded">;

export type DebtLevel = "warning" | "over";

export interface DebtOverviewRow {
  account_type: LedgerAccountType;
  account_id: string;
  account_name: string;
  phone: string | null;
  balance: number;
  balance_rounded: number;
  debt_limit: number;
  usage_percent: number;
  level: DebtLevel;
  dispatch_blocked: boolean;
  level_since: string | null;
}

export interface LedgerEntryDetail {
  entry_type: string;
  amount: number;
  created_at: string;
}

export interface LedgerSettlementDetail {
  id: string;
  direction: SettlementDirection;
  amount: number;
  method: SettlementMethod;
  reference: string;
  submitted_at: string | null;
  reviewed_at: string | null;
}

export interface LedgerStatementDetails {
  entries: LedgerEntryDetail[];
  settlement: LedgerSettlementDetail | null;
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

export type SettlementDirection = "to_platform" | "to_party";
export type SettlementMethod = "shamcash" | "postal_transfer";
export type SettlementStatus = "pending" | "confirmed" | "rejected";

export interface SettlementRow {
  id: string;
  account_type: LedgerAccountType;
  account_id: string;
  account_name: string;
  direction: SettlementDirection;
  amount: number;
  method: SettlementMethod;
  reference: string;
  note: string | null;
  status: SettlementStatus;
  submitted_by_name: string | null;
  submitted_at: string;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  review_reason: string | null;
}

export interface SettlementFilter {
  status?: SettlementStatus;
  accountType?: LedgerAccountType;
}

export interface RecordSettlementInput {
  accountType: LedgerAccountType;
  accountId: string;
  direction: SettlementDirection;
  amount: number;
  method: SettlementMethod;
  reference: string;
  note?: string;
}

export interface ReviewSettlementInput {
  settlementId: string;
  approve: boolean;
  reason?: string;
}

export interface AddAdjustmentInput {
  accountType: LedgerAccountType;
  accountId: string;
  /** المبلغ بإشارته: موجب = للطرف، سالب = عليه. */
  amount: number;
  reason: string;
  orderId?: string;
}
