/** أثر تأكيد المخالفة. `current`/`limit` تكون null إن تعذّرت قراءتها؛ والحد 0 يعني بلا منع. */
export function confirmNoShowText(current: number | null, limit: number | null): string {
  if (current === null) return "ستزيد مخالفات هذا الزبون بواحدة.";
  const next = current + 1;
  if (!limit) return `ستصبح مخالفات هذا الزبون ${next}.`;
  return `ستصبح مخالفات هذا الزبون ${next} من ${limit}${next >= limit ? "، وسيُمنع من الطلب" : ""}.`;
}

/** الخادم يضيف رقم الطلب إلى نهاية ملاحظة القيد اليدوي */
export const endsWithOrderNumber = (note: string | null, orderNumber: string) =>
  !!note && note.trim().endsWith(orderNumber);
