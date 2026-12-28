import type { OrderOfferResponse, OrderStatus, PaymentStatus } from "./types";

export const ORDER_STATUS_LABELS_AR: Record<OrderStatus, string> = {
  pending: "بانتظار التأكيد",
  accepted: "مقبول (قديم)",
  preparing: "مؤكَّد، قيد التحضير",
  ready_for_pickup: "جاهز للاستلام",
  out_for_delivery: "في الطريق",
  delivered: "تم التسليم",
  cancelled: "ملغي",
  rejected: "مرفوض",
  no_driver_found: "لا يوجد كابتن",
};

export const FAILURE_REASON_LABELS_AR: Record<string, string> = {
  restaurant_rejected: "رفضه المطعم",
  restaurant_timeout: "المطعم لم يرد في المهلة",
  restaurant_late: "أُلغي تلقائياً: تأخر المطعم",
  driver_late: "أُلغي تلقائياً: تأخر الكابتن",
  no_driver: "لم يقبله أي كابتن",
  customer_cancelled: "ألغاه الزبون",
  admin_cancelled: "ألغته الإدارة",
  customer_refused: "رفض الزبون الاستلام",
  restaurant_cancelled: "ألغاه المطعم بعد القبول",
  customer_no_show: "لم يحضر الزبون",
  pickup_expired: "انتهت مهلة الاستلام",
};

export function failureReasonLabel(code: string | null | undefined): string | null {
  if (!code) return null;
  return FAILURE_REASON_LABELS_AR[code] ?? `سبب آخر (${code})`;
}

export const OFFER_RESPONSE_LABELS_AR: Record<OrderOfferResponse, string> = {
  pending: "بانتظار الرد",
  accepted: "قَبِل",
  declined: "رفض",
  expired: "انتهت المهلة",
  withdrawn: "سُحب",
};

export const PAYMENT_STATUS_LABELS_AR: Record<PaymentStatus, string> = {
  pending: "لم يُحصّل",
  collected: "تم التحصيل",
};
