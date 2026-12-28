export const ALREADY_CONFIRMED_MESSAGE = "أكّدها موظف آخر";

const RPC_ERROR_MESSAGES: Array<[string, string]> = [
  ["FORBIDDEN", "ليست لديك صلاحية لهذه العملية"],
  ["ORDER_NOT_FOUND", "الطلب غير موجود"],
  ["ORDER_NOT_DELIVERED", "لا يمكن تأكيد التحصيل قبل توصيل الطلب"],
  ["ORDER_DELIVERED_LOCKED", "تم توصيل هذا الطلب، فلا يمكن تغيير حالته"],
  ["INVALID_TRANSITION", "لا يمكن نقل الطلب إلى هذه الحالة من حالته الحالية"],
  ["REASON_REQUIRED", "يجب كتابة سبب (3 أحرف على الأقل)"],
  ["FORCE_ADMIN_ONLY", "التجاوز القسري للمشرف العام فقط"],
  ["DRIVER_REQUIRED", "هذه العملية تحتاج كابتناً معيَّناً للطلب"],
  ["ORDER_CLOSED", "الطلب مغلق ولا يمكن تعديل الكابتن"],
  ["HAS_ACTIVE_ORDER", "هذا الكابتن مشغول بطلب آخر"],
  ["DRIVER_HAS_PENDING_OFFER", "هذا الكابتن لديه عرض طلب آخر بانتظار رده"],
  ["DRIVER_NOT_AVAILABLE", "هذا الكابتن غير مفعّل أو غير معتمد"],
  ["ALREADY_COLLECTED", "تم تأكيد تحصيل هذا الطلب مسبقاً"],
  ["ALREADY_CHARGED", "تم تحميل المطعم لهذا الطلب من قبل"],
  ["ORDER_NOT_CANCELLED", "هذا الإجراء للطلبات الملغاة أو المرفوضة فقط"],
  ["ALREADY_CONFIRMED", ALREADY_CONFIRMED_MESSAGE],
  ["NOT_PICKUP", "هذا الطلب ليس طلب استلام"],
];

import { DEFAULT_RPC_ERROR } from "../../../lib/http/rpcErrorMap";
export { DEFAULT_RPC_ERROR };

/** يحوّل خطأ دالة الخادم (رمز داخل `error.message`) إلى رسالة عربية. */
export function mapOrderRpcError(error: any): string {
  const message = String(error?.message ?? "");
  for (const [code, text] of RPC_ERROR_MESSAGES) {
    if (message.includes(code)) return text;
  }
  return DEFAULT_RPC_ERROR;
}
