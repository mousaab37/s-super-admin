import { supabase } from "../../../lib/supabase/client";
import type {
  AddAdjustmentInput,
  DebtLevel,
  DebtOverviewRow,
  LedgerAccountType,
  LedgerBalanceRow,
  LedgerEntryDetail,
  LedgerSettlementDetail,
  LedgerStatementDetails,
  LedgerStatementParams,
  LedgerStatementRow,
  RecordSettlementInput,
  ReviewSettlementInput,
  SettlementDirection,
  SettlementFilter,
  SettlementMethod,
  SettlementRow,
  SettlementStatus,
} from "../types";

export const LEDGER_FORBIDDEN_MESSAGE = "هذه الصفحة للإدارة فقط";
const LEDGER_LOAD_ERROR = "تعذّر تحميل البيانات، حاول مرة أخرى";
const LEDGER_ACTION_ERROR = "تعذّرت العملية، حاول مرة أخرى";

/** رموز أخطاء الخادم (تظهر داخل رسالة الاستثناء) ورسالتها العربية. مكان واحد لكل الشاشات. */
const LEDGER_ERROR_MESSAGES: ReadonlyArray<readonly [code: string, message: string]> = [
  ["FORBIDDEN", LEDGER_FORBIDDEN_MESSAGE],
  ["AMOUNT_NOT_ROUNDED", "المبلغ يجب أن يكون من مضاعفات 10 ل.س"],
  ["INVALID_AMOUNT", "المبلغ غير صالح"],
  ["DUPLICATE_REFERENCE", "رقم الحوالة هذا مسجَّل من قبل"],
  ["ACCOUNT_NOT_FOUND", "الحساب غير موجود"],
  ["REASON_REQUIRED", "اكتب السبب (3 أحرف على الأقل)"],
  ["SETTLEMENT_NOT_FOUND", "طلب التسوية غير موجود"],
  ["SETTLEMENT_NOT_PENDING", "تمت مراجعة هذا الطلب من قبل"],
  ["INVALID_ACCOUNT_TYPE", "نوع الحساب غير صالح"],
];

function mapLedgerRpcError(error: unknown, fallback: string = LEDGER_LOAD_ERROR): Error {
  const message = String((error as { message?: unknown } | null)?.message ?? "");
  const known = LEDGER_ERROR_MESSAGES.find(([code]) => message.includes(code));
  return new Error(known ? known[1] : fallback);
}

const toNumber = (v: unknown): number => Number(v ?? 0);
const toNumberOrNull = (v: unknown): number | null =>
  v === null || v === undefined || v === "" ? null : Number(v);

type RawRecord = Record<string, unknown>;

function mapEntry(raw: RawRecord): LedgerEntryDetail {
  return {
    entry_type: String(raw?.entry_type ?? ""),
    amount: toNumber(raw?.amount),
    created_at: String(raw?.created_at ?? ""),
  };
}

function mapSettlementDetail(raw: unknown): LedgerSettlementDetail | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  return {
    id: String(r.id ?? ""),
    direction: r.direction as SettlementDirection,
    amount: toNumber(r.amount),
    method: r.method as SettlementMethod,
    reference: String(r.reference ?? ""),
    submitted_at: (r.submitted_at as string | null | undefined) ?? null,
    reviewed_at: (r.reviewed_at as string | null | undefined) ?? null,
  };
}

function mapDetails(value: unknown): LedgerStatementDetails | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as RawRecord;
  return {
    entries: Array.isArray(raw.entries) ? (raw.entries as RawRecord[]).map(mapEntry) : [],
    settlement: mapSettlementDetail(raw.settlement),
    pickup_payment_amount: toNumberOrNull(raw.pickup_payment_amount),
    customer_payment_amount: toNumberOrNull(raw.customer_payment_amount),
    delivery_fee_amount: toNumberOrNull(raw.delivery_fee_amount),
    is_free_delivery: Boolean(raw.is_free_delivery),
    commission_amount: toNumberOrNull(raw.commission_amount),
    platform_discount_amount: toNumberOrNull(raw.platform_discount_amount),
    driver_payout_amount: toNumberOrNull(raw.driver_payout_amount),
  };
}

interface BalanceRpcRow {
  account_id: string;
  account_name: string | null;
  phone: string | null;
  is_active: boolean | null;
  balance: number | string;
  balance_rounded: number | string;
  entries_count: number | string;
  last_entry_at: string | null;
}

interface DebtOverviewRpcRow {
  account_type: LedgerAccountType;
  account_id: string;
  account_name: string | null;
  phone: string | null;
  balance: number | string;
  balance_rounded: number | string;
  debt_limit: number | string;
  usage_percent: number | string;
  level: DebtLevel;
  dispatch_blocked: boolean | null;
  level_since: string | null;
}

interface StatementRpcRow {
  row_key: string;
  occurred_at: string;
  kind: string;
  order_id: string | null;
  order_number: string | null;
  net_amount: number | string;
  running_balance: number | string;
  details: unknown;
  note: string | null;
}

interface SettlementRpcRow {
  id: string;
  account_type: LedgerAccountType;
  account_id: string;
  account_name: string | null;
  direction: SettlementDirection;
  amount: number | string;
  method: SettlementMethod;
  reference: string | null;
  note: string | null;
  status: SettlementStatus;
  submitted_by_name: string | null;
  submitted_at: string;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  review_reason: string | null;
}

export const ledgerApi = {
  async getLedgerBalances(accountType: LedgerAccountType): Promise<LedgerBalanceRow[]> {
    const { data, error } = await supabase.rpc("admin_ledger_balances", {
      p_account_type: accountType,
    });
    if (error) throw mapLedgerRpcError(error);

    return ((data ?? []) as BalanceRpcRow[]).map((row) => ({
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

  async getDebtOverview(): Promise<DebtOverviewRow[]> {
    const { data, error } = await supabase.rpc("admin_debt_overview");
    if (error) throw mapLedgerRpcError(error);

    return ((data ?? []) as DebtOverviewRpcRow[]).map((row) => ({
      account_type: row.account_type,
      account_id: String(row.account_id),
      account_name: String(row.account_name ?? ""),
      phone: row.phone ?? null,
      balance: toNumber(row.balance),
      balance_rounded: toNumber(row.balance_rounded),
      debt_limit: toNumber(row.debt_limit),
      usage_percent: toNumber(row.usage_percent),
      level: row.level,
      dispatch_blocked: Boolean(row.dispatch_blocked),
      level_since: row.level_since ?? null,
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

    return ((data ?? []) as StatementRpcRow[]).map((row) => ({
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

  async listSettlements(filter: SettlementFilter = {}): Promise<SettlementRow[]> {
    const { data, error } = await supabase.rpc("admin_settlements", {
      p_status: filter.status ?? null,
      p_account_type: filter.accountType ?? null,
    });
    if (error) throw mapLedgerRpcError(error);

    return ((data ?? []) as SettlementRpcRow[]).map((row) => ({
      id: String(row.id),
      account_type: row.account_type,
      account_id: String(row.account_id),
      account_name: String(row.account_name ?? ""),
      direction: row.direction,
      amount: toNumber(row.amount),
      method: row.method,
      reference: String(row.reference ?? ""),
      note: row.note ?? null,
      status: row.status,
      submitted_by_name: row.submitted_by_name ?? null,
      submitted_at: String(row.submitted_at),
      reviewed_by_name: row.reviewed_by_name ?? null,
      reviewed_at: row.reviewed_at ?? null,
      review_reason: row.review_reason ?? null,
    }));
  },

  async recordSettlement(input: RecordSettlementInput): Promise<void> {
    const { error } = await supabase.rpc("admin_record_settlement", {
      p_account_type: input.accountType,
      p_account_id: input.accountId,
      p_direction: input.direction,
      p_amount: input.amount,
      p_method: input.method,
      p_reference: input.reference,
      p_note: input.note || null,
    });
    if (error) throw mapLedgerRpcError(error, LEDGER_ACTION_ERROR);
  },

  async reviewSettlement(input: ReviewSettlementInput): Promise<void> {
    const { error } = await supabase.rpc("admin_review_settlement", {
      p_settlement_id: input.settlementId,
      p_approve: input.approve,
      p_reason: input.reason || null,
    });
    if (error) throw mapLedgerRpcError(error, LEDGER_ACTION_ERROR);
  },

  async addAdjustment(input: AddAdjustmentInput): Promise<void> {
    const { error } = await supabase.rpc("admin_ledger_adjustment", {
      p_account_type: input.accountType,
      p_account_id: input.accountId,
      p_amount: input.amount,
      p_reason: input.reason,
      p_order_id: input.orderId ?? null,
    });
    if (error) throw mapLedgerRpcError(error, LEDGER_ACTION_ERROR);
  },

  /** يبحث عن طلب برقمه (AAA000) ويعيد معرّفه، أو null إن لم يوجد. */
  async findOrderIdByNumber(orderNumber: string): Promise<string | null> {
    const { data, error } = await supabase
      .from("orders")
      .select("id")
      .eq("order_number", orderNumber)
      .maybeSingle();
    if (error) throw new Error(LEDGER_ACTION_ERROR);
    return data?.id ?? null;
  },
};
