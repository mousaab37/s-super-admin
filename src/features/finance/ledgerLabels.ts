import type {
  LedgerAccountType,
  SettlementDirection,
  SettlementMethod,
  SettlementStatus,
} from "./types";

export const ACCOUNT_TYPE_LABELS_AR: Record<LedgerAccountType, string> = {
  restaurant: "مطعم",
  driver: "كابتن",
};

export const SETTLEMENT_METHOD_LABELS_AR: Record<SettlementMethod, string> = {
  shamcash: "شام كاش",
  postal_transfer: "حوالة بريدية",
};

export const SETTLEMENT_DIRECTION_LABELS_AR: Record<SettlementDirection, string> = {
  to_platform: "استلام من الطرف (سداد دَين)",
  to_party: "دفع للطرف",
};

export const SETTLEMENT_STATUS_LABELS_AR: Record<SettlementStatus, string> = {
  pending: "بانتظار المراجعة",
  confirmed: "مؤكَّدة",
  rejected: "مرفوضة",
};

export const SETTLEMENT_STATUS_VARIANT: Record<SettlementStatus, "warning" | "success" | "destructive"> = {
  pending: "warning",
  confirmed: "success",
  rejected: "destructive",
};

export function settlementMethodLabel(method: SettlementMethod): string {
  return SETTLEMENT_METHOD_LABELS_AR[method] ?? method;
}

export const LEDGER_ENTRY_LABELS_AR: Record<string, string> = {
  commission: "عمولة المنصة",
  platform_discount_compensation: "تعويض خصم المنصة",
  delivery_commission: "حصة المنصة من التوصيل",
  delivery_discount_compensation: "تعويض خصم التوصيل",
  free_delivery_payout: "مستحق توصيل مجاني",
  settlement: "تسوية",
  adjustment: "تعديل يدوي",
  refusal_compensation: "تعويض رفض الطلب",
  restaurant_cancel_payout: "تعويض إلغاء المطعم",
  restaurant_cancel_charge: "رسم إلغاء المطعم",
  rounding_writeoff: "فرق تقريب (شُطب)",
  driver_late_charge: "ثمن طعام لم يُستلم (تأخر الكابتن)",
  driver_late_payout: "تعويض طعام لم يستلمه الكابتن",
};

export function ledgerEntryLabel(type: string): string {
  return LEDGER_ENTRY_LABELS_AR[type] ?? type;
}

export type BalanceTone = "warning" | "success" | "muted";

export interface BalanceLabel {
  text: string;
  tone: BalanceTone;
}

/** الإشارة فقط تحدد النص واللون. المبلغ يُعرض بلا إشارة بجانبه. */
export function balanceLabel(amount: number): BalanceLabel {
  if (amount < 0) return { text: "عليه للمنصة", tone: "warning" };
  if (amount > 0) return { text: "له عند المنصة", tone: "success" };
  return { text: "متوازن", tone: "muted" };
}
