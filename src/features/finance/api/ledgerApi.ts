import { COMMON_RPC_ERROR_MESSAGES, mapRpcError, type RpcErrorMessages } from "../../../lib/http/rpcErrorMap";
import { supabase } from "../../../lib/supabase/client";
import type { PromoFunder } from "../../../types";
import type {
  AddAdjustmentInput,
  CampaignCostRow,
  CampaignSource,
  DebtLevel,
  DebtOverviewRow,
  LedgerAccountType,
  LedgerBalanceRow,
  LedgerEntryDetail,
  LedgerSettlementDetail,
  LedgerStatementDetails,
  LedgerStatementParams,
  LedgerStatementRow,
  PlatformProfitDailyPoint,
  PlatformProfitReport,
  ProfitRange,
  RecordSettlementInput,
  RefusalRow,
  ReviewRefusalInput,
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
const LEDGER_ERROR_MESSAGES: RpcErrorMessages = [
  ["FORBIDDEN", LEDGER_FORBIDDEN_MESSAGE],
  ["AMOUNT_NOT_ROUNDED", "المبلغ يجب أن يكون من مضاعفات 10 ل.س"],
  ["INVALID_AMOUNT", "المبلغ غير صالح"],
  ["DUPLICATE_REFERENCE", "رقم الحوالة هذا مسجَّل من قبل"],
  ["ACCOUNT_NOT_FOUND", "الحساب غير موجود"],
  ["SETTLEMENT_NOT_FOUND", "طلب التسوية غير موجود"],
  ["SETTLEMENT_NOT_PENDING", "تمت مراجعة هذا الطلب من قبل"],
  ["ALREADY_CONFIRMED", "تمت مراجعة هذا التعويض من قبل"],
  ["INVALID_TRANSITION", "تغيّرت حالة الطلب، ولم يعد مرفوضاً من الزبون"],
  ["INVALID_ACCOUNT_TYPE", "نوع الحساب غير صالح"],
  ["SETTLEMENT_BY_PARTY_ONLY", "سداد الدين يُرسله المطعم أو الكابتن، والإدارة تقبله من طلبات التسوية"],
];

function mapLedgerRpcError(error: unknown, fallback: string = LEDGER_LOAD_ERROR): Error {
  return mapRpcError(error, [...LEDGER_ERROR_MESSAGES, ...COMMON_RPC_ERROR_MESSAGES], fallback);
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
    delivery_discount_amount: toNumberOrNull(raw.delivery_discount_amount),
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

type NumericRaw = number | string | null;

interface ProfitDailyRaw {
  day: string;
  net_profit: NumericRaw;
  commissions: NumericRaw;
  costs: NumericRaw;
}

type ProfitNumericField = Exclude<keyof PlatformProfitReport, "daily">;
type PlatformProfitRaw = Partial<Record<ProfitNumericField, NumericRaw>> & {
  daily?: ProfitDailyRaw[] | null;
};

interface CampaignCostRpcRow {
  source: CampaignSource;
  campaign_id: string;
  title: string | null;
  funder: PromoFunder;
  scope: string | null;
  is_active: boolean | null;
  orders_count: NumericRaw;
  discount_amount: NumericRaw;
  free_delivery_cost: NumericRaw;
  total_cost: NumericRaw;
  budget_amount: NumericRaw;
  used_count: NumericRaw;
  spent_amount: NumericRaw;
}

function mapDailyPoint(raw: ProfitDailyRaw): PlatformProfitDailyPoint {
  return {
    day: String(raw.day),
    net_profit: toNumber(raw.net_profit),
    commissions: toNumber(raw.commissions),
    costs: toNumber(raw.costs),
  };
}

function mapPlatformProfit(raw: PlatformProfitRaw): PlatformProfitReport {
  return {
    net_profit: toNumber(raw.net_profit),
    restaurant_commissions: toNumber(raw.restaurant_commissions),
    delivery_commissions: toNumber(raw.delivery_commissions),
    platform_discount_costs: toNumber(raw.platform_discount_costs),
    free_delivery_costs: toNumber(raw.free_delivery_costs),
    refusal_losses: toNumber(raw.refusal_losses),
    restaurant_cancel_payouts: toNumber(raw.restaurant_cancel_payouts),
    restaurant_cancel_charges: toNumber(raw.restaurant_cancel_charges),
    adjustments_net: toNumber(raw.adjustments_net),
    rounding_net: toNumber(raw.rounding_net),
    delivered_orders: toNumber(raw.delivered_orders),
    refused_orders: toNumber(raw.refused_orders),
    gmv: toNumber(raw.gmv),
    paid_to_restaurants: toNumber(raw.paid_to_restaurants),
    settlements_received: toNumber(raw.settlements_received),
    settlements_paid_out: toNumber(raw.settlements_paid_out),
    settlements_pending: toNumber(raw.settlements_pending),
    owed_by_restaurants: toNumber(raw.owed_by_restaurants),
    owed_to_restaurants: toNumber(raw.owed_to_restaurants),
    owed_by_drivers: toNumber(raw.owed_by_drivers),
    owed_to_drivers: toNumber(raw.owed_to_drivers),
    daily: Array.isArray(raw.daily) ? raw.daily.map(mapDailyPoint) : [],
  };
}

export const ledgerApi = {
  async getPlatformProfit(range: ProfitRange): Promise<PlatformProfitReport> {
    const { data, error } = await supabase.rpc("admin_platform_profit", {
      p_from: range.from ?? null,
      p_to: range.to ?? null,
    });
    if (error) throw mapLedgerRpcError(error);
    return mapPlatformProfit((data ?? {}) as PlatformProfitRaw);
  },

  async getCampaignCosts(range: ProfitRange): Promise<CampaignCostRow[]> {
    const { data, error } = await supabase.rpc("admin_campaign_costs", {
      p_from: range.from ?? null,
      p_to: range.to ?? null,
    });
    if (error) throw mapLedgerRpcError(error);

    return ((data ?? []) as CampaignCostRpcRow[]).map((row) => ({
      source: row.source,
      campaign_id: String(row.campaign_id),
      title: String(row.title ?? ""),
      funder: row.funder,
      scope: String(row.scope ?? ""),
      is_active: Boolean(row.is_active),
      orders_count: toNumber(row.orders_count),
      discount_amount: toNumber(row.discount_amount),
      free_delivery_cost: toNumber(row.free_delivery_cost),
      total_cost: toNumber(row.total_cost),
      budget_amount: toNumberOrNull(row.budget_amount),
      used_count: toNumber(row.used_count),
      spent_amount: toNumber(row.spent_amount),
    }));
  },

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

  /** بلاغات رفض الزبون التي لم يُراجَع تعويضها، والأقدم أولاً. */
  async listPendingRefusals(): Promise<RefusalRow[]> {
    const { data, error } = await supabase
      .from("orders")
      .select(
        "id, order_number, cancel_reason, updated_at, pickup_payment_amount, driver_payout_amount, driver:profiles!orders_driver_id_fkey(full_name, phone)",
      )
      .eq("status", "cancelled")
      .eq("failure_reason", "customer_refused")
      .is("refusal_reviewed_at", null)
      .order("updated_at");
    if (error) throw mapLedgerRpcError(error);

    return ((data ?? []) as any[]).map((row) => {
      const pickup = toNumber(row.pickup_payment_amount);
      const payout = toNumber(row.driver_payout_amount);
      return {
        id: String(row.id),
        order_number: String(row.order_number ?? ""),
        driver_name: row.driver?.full_name ?? "—",
        driver_phone: row.driver?.phone ?? null,
        pickup_payment: pickup,
        driver_payout: payout,
        amount: pickup + payout,
        reason: row.cancel_reason ?? null,
        reported_at: String(row.updated_at),
      };
    });
  },

  async reviewRefusal(input: ReviewRefusalInput): Promise<void> {
    const { error } = await supabase.rpc("admin_review_refusal", {
      p_order_id: input.orderId,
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
