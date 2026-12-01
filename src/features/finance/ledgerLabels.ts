export const LEDGER_ENTRY_LABELS_AR: Record<string, string> = {
  commission: "عمولة المنصة",
  platform_discount_compensation: "تعويض خصم المنصة",
  delivery_commission: "حصة المنصة من التوصيل",
  free_delivery_payout: "مستحق توصيل مجاني",
  settlement: "تسوية",
  adjustment: "تعديل يدوي",
  refusal_compensation: "تعويض رفض الطلب",
  restaurant_cancel_payout: "تعويض إلغاء المطعم",
  restaurant_cancel_charge: "رسم إلغاء المطعم",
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
