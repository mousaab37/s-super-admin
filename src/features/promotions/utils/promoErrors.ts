export const RLS_MESSAGE = "ليست لديك صلاحية لهذه العملية.";

/** رفض صلاحيات من القاعدة (RLS أو trigger بـ 42501) */
export function isRlsError(err: { code?: string; message?: string } | null | undefined): boolean {
  return err?.code === "42501" || Boolean(err?.message?.includes("row-level security"));
}

interface PromoLimitSettings {
  promoMaxDiscountPercent?: number;
  promoMaxDiscountAmount?: number | null;
}

/** يحوّل أخطاء سقف الخصم من الـ trigger (PROMO_MAX_PERCENT / PROMO_MAX_AMOUNT) إلى رسالة عربية، أو null إن لم يكن الخطأ منها */
export function promoLimitMessage(
  err: { message?: string; details?: string } | null | undefined,
  settings?: PromoLimitSettings | null
): string | null {
  const text = `${err?.message ?? ""} ${err?.details ?? ""}`;
  const fromDetails = (err?.details ?? "").match(/max\s+([\d.]+)/i)?.[1];
  if (text.includes("PROMO_MAX_PERCENT")) {
    const x = fromDetails ?? settings?.promoMaxDiscountPercent;
    return x != null
      ? `النسبة تتجاوز سقف الخصم المسموح (${x}%)`
      : "النسبة تتجاوز سقف الخصم المسموح";
  }
  if (text.includes("PROMO_MAX_AMOUNT")) {
    const x = fromDetails ?? settings?.promoMaxDiscountAmount;
    return x != null
      ? `المبلغ يتجاوز سقف الخصم الثابت (${x} ل.س)`
      : "المبلغ يتجاوز سقف الخصم الثابت";
  }
  return null;
}
