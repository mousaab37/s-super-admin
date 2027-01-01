import { ROLE_LABELS } from "../../lib/roles";
import { FAILURE_REASON_LABELS_AR, ORDER_STATUS_LABELS_AR, OFFER_RESPONSE_LABELS_AR } from "../orders/statusLabels";
import type { OrderOfferResponse, OrderStatus } from "../orders/types";
import type { AuditEntry, TimelineEvent } from "./types";

export const ACTION_LABELS_AR: Record<string, string> = {
  settlement_recorded: "تسجيل تسوية",
  settlement_confirmed: "قبول طلب تسوية",
  settlement_rejected: "رفض طلب تسوية",
  ledger_adjustment: "قيد يدوي",
  "profile.status_changed": "تغيير حالة حساب",
  "profile.role_changed": "تغيير دور موظف",
  "user.created": "إنشاء حساب",
  "restaurant.commission_updated": "تعديل عمولة مطعم",
  restaurant_cancel_charge: "رسوم إلغاء على مطعم",
  customer_blocked: "منع زبون من الطلب",
  customer_unblocked: "رفع منع زبون",
  customer_refusal: "تسجيل رفض استلام",
  refusal_approved: "الموافقة على تعويض رفض استلام",
  refusal_rejected: "رفض تعويض رفض استلام",
  "order.status_changed": "تغيير حالة طلب",
  "order.driver_assigned": "تعيين كابتن",
  "order.payment_collected": "تأكيد تحصيل الدفع",
  "order.no_show_confirmed": "تأكيد عدم حضور زبون",
  "driver.acceptance_reset": "تصفير نسبة قبول كابتن",
  "driver.rating_unblocked": "رفع حظر تقييم كابتن",
  "support.reply": "رد على تذكرة دعم",
  "support.status": "تغيير حالة تذكرة دعم",
};

const TABLE_LABELS_AR: Record<string, string> = {
  app_settings: "إعداد",
  app_versions: "إصدار تطبيق",
  coupons: "كوبون",
  item_discounts: "عرض صنف",
  platform_offers: "عرض منصة",
  offers: "بانر إعلاني",
  welcome_screens: "شاشة ترحيب",
  categories: "تصنيف مطاعم",
  restaurants: "مطعم",
  menu_items: "صنف",
  menu_categories: "تصنيف منيو",
  restaurant_opening_hours: "ساعات عمل",
  admin_notification_campaigns: "حملة إشعارات",
  service_areas: "منطقة خدمة",
  customer_coupons: "كوبون زبون",
  ordering_exceptions: "استثناء إيقاف الطلبات",
  faqs: "سؤال شائع",
  app_policies: "سياسة خصوصية",
  support_tickets: "تذكرة دعم",
};

const VERB_LABELS_AR: Record<string, string> = {
  insert: "إضافة",
  update: "تعديل",
  delete: "حذف",
};

const DB_ACTION_RE = /^db\.([a-z_]+)\.(insert|update|delete)$/;

export function actionLabel(code: string): string {
  const known = ACTION_LABELS_AR[code];
  if (known) return known;
  const m = DB_ACTION_RE.exec(code);
  if (m) {
    const table = TABLE_LABELS_AR[m[1]] ?? m[1];
    return `${VERB_LABELS_AR[m[2]]} ${table}`;
  }
  return `إجراء: ${code}`;
}

/** Label of a full audit row: special cases for ordering settings, else actionLabel(action). */
export function auditEntryLabel(entry: Pick<AuditEntry, "action" | "entity_label" | "after_data">): string {
  const { action } = entry;
  if (action === "db.app_settings.update") {
    if (entry.entity_label === "ordering_pause") {
      const value = entry.after_data?.value as { active?: unknown } | undefined;
      if (value && typeof value === "object" && value.active === true) return "إيقاف استقبال الطلبات";
      if (value && typeof value === "object" && value.active === false) return "تشغيل استقبال الطلبات";
      return "إيقاف/تشغيل استقبال الطلبات";
    }
    if (entry.entity_label === "ordering_hours") return "تعديل ساعات الطلب";
    if (entry.entity_label === "service_areas_enforced") return "تفعيل/تعطيل قيود مناطق الخدمة";
  }
  const m = /^db\.ordering_exceptions\.(insert|update|delete)$/.exec(action);
  if (m) return `${VERB_LABELS_AR[m[1]]} استثناء إيقاف الطلبات`;
  return actionLabel(action);
}

export function roleLabel(role: string | null | undefined): string | null {
  if (!role) return null;
  if (role in ROLE_LABELS) return ROLE_LABELS[role as keyof typeof ROLE_LABELS];
  if (role === "customer") return "زبون";
  if (role === "vendor") return "مطعم";
  if (role === "driver") return "كابتن";
  return role;
}

export function entityTypeLabel(type: string | null): string | null {
  if (!type) return null;
  const labels: Record<string, string> = {
    order: "طلب",
    orders: "طلب",
    profile: "حساب",
    profiles: "حساب",
    restaurant: "مطعم",
    driver: "كابتن",
    customer: "زبون",
    settlement: "تسوية",
    ledger: "حساب مالي",
    ...TABLE_LABELS_AR,
  };
  return labels[type] ?? type;
}

const text = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

/** "مدة التحضير N دقيقة" when prep_minutes is a finite number > 0, else null. */
function prepMinutesText(details: Record<string, unknown>): string | null {
  const raw = details.prep_minutes;
  if (raw == null || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? `مدة التحضير ${n} دقيقة` : null;
}

const CANCELLER_LABELS_AR: Record<string, string> = { customer: "الزبون", vendor: "المطعم", driver: "الكابتن" };

/** Arabic sentence for one timeline event. */
export function timelineSentence(e: TimelineEvent): string {
  const d = e.details;
  if (e.kind === "order") return "أنشأ الزبون الطلب";
  if (e.kind === "restaurant") {
    if (e.event === "accepted") {
      const name = text(d.restaurant_name);
      const base = name ? `قبل المطعم ${name} الطلب` : "قبل المطعم الطلب";
      const prep = prepMinutesText(d);
      return prep ? `${base} · ${prep}` : base;
    }
    return e.event;
  }
  if (e.kind === "status") {
    if (e.event === "preparing") return "اكتمل التأكيد (المطعم والكابتن) وبدأ التحضير";
    if (e.event === "no_driver_found") return "لم يُعثر على كابتن";
    if (e.event === "ready_for_pickup" && e.actor_role === "vendor") return "جهّز المطعم الطلب للاستلام";
    if (e.event === "cancelled") {
      if (!e.actor_name && !e.actor_id) return "أُلغي الطلب تلقائياً";
      return `ألغى ${CANCELLER_LABELS_AR[e.actor_role ?? ""] ?? "الإدارة"} الطلب`;
    }
    if (e.event === "rejected" && !e.actor_name && d.failure_reason === "restaurant_timeout") {
      return "رُفض تلقائياً: المطعم لم يرد";
    }
    if (e.event === "out_for_delivery" && e.actor_role === "driver") return "استلم الكابتن الطلب";
    if (e.event === "delivered") return "تم التسليم";
    return ORDER_STATUS_LABELS_AR[e.event as OrderStatus] ?? `تغيّرت الحالة إلى ${e.event}`;
  }
  if (e.kind === "driver_offer") {
    const name = text(d.driver_name) ?? "كابتن";
    if (e.event === "offered") {
      return d.manual === true ? `عيّنت الإدارة الكابتن ${name}` : `عُرض الطلب على الكابتن ${name}`;
    }
    const resp = OFFER_RESPONSE_LABELS_AR[e.event as OrderOfferResponse];
    return resp ? `الكابتن ${name}: ${resp}` : `الكابتن ${name}: ${e.event}`;
  }
  if (e.kind === "driver") {
    if (e.event === "released") return "تحرّر الكابتن من الطلب";
    if (e.event === "arrived_at_restaurant") return "وصل الكابتن إلى المطعم";
    return e.event;
  }
  if (e.kind === "admin") return `تدخل الإدارة: ${actionLabel(e.event)}`;
  return e.event;
}

/** Secondary reason text of a timeline event, if any. */
export function timelineReason(e: TimelineEvent): string | null {
  const d = e.details;
  const failure = text(d.failure_reason);
  const parts = [
    text(d.reject_reason),
    text(d.cancel_reason),
    failure ? (FAILURE_REASON_LABELS_AR[failure] ?? failure) : null,
    text(d.reason),
  ].filter((x): x is string => Boolean(x));
  return parts.length ? [...new Set(parts)].join(" · ") : null;
}

const DRIVER_EVENT_LABELS_AR: Record<string, string> = {
  offered: "عُرض عليه طلب",
  accepted: "قبل الطلب",
  declined: "رفض الطلب",
  expired: "انتهت مهلة العرض",
  withdrawn: "سُحب العرض",
  arrived_at_restaurant: "وصل إلى المطعم",
  picked_up: "استلم الطلب",
  delivered: "سلّم الطلب",
  released: "تحرّر من الطلب",
  refusal_reported: "أبلغ عن رفض الزبون الاستلام",
};

/** Arabic label of a driver-log event. */
export function driverEventLabel(event: string, details: Record<string, unknown> = {}): string {
  if (event === "offered" && details.manual === true) return "عيّنته الإدارة على الطلب";
  const known = DRIVER_EVENT_LABELS_AR[event];
  if (known) return known;
  if (event.startsWith("status_")) {
    const status = event.slice("status_".length) as OrderStatus;
    const label = ORDER_STATUS_LABELS_AR[status];
    return label ? `غيّر حالة الطلب إلى «${label}»` : `غيّر حالة الطلب إلى ${status}`;
  }
  return event;
}

/** Short reason text of a driver-log event, if any. */
export function driverEventReason(details: Record<string, unknown>): string | null {
  return text(details.reason) ?? text(details.cancel_reason);
}

const RESTAURANT_EVENT_LABELS_AR: Record<string, string> = {
  order_accepted: "قبل الطلب",
  order_rejected: "رفض الطلب",
  order_timeout: "لم يرد في المهلة فرُفض الطلب تلقائياً",
  order_ready: "جهّز الطلب",
  order_cancelled: "ألغى الطلب",
  "menu_items.insert": "أضاف صنفاً",
  "menu_items.update": "عدّل صنفاً",
  "menu_items.delete": "حذف صنفاً",
  "menu_items.price_changed": "غيّر سعر صنف",
  "menu_categories.insert": "أضاف تصنيفاً",
  "menu_categories.update": "عدّل تصنيفاً",
  "menu_categories.delete": "حذف تصنيفاً",
  "restaurant_opening_hours.insert": "أضاف ساعات عمل",
  "restaurant_opening_hours.update": "عدّل ساعات العمل",
  "restaurant_opening_hours.delete": "حذف ساعات عمل",
  "restaurants.insert": "أُنشئ المطعم",
  "restaurants.update": "عدّل بيانات المطعم",
};

export function restaurantEventLabel(event: string): string {
  return RESTAURANT_EVENT_LABELS_AR[event] ?? event;
}

/** Short reason text of a restaurant-log event, if any. */
export function restaurantEventReason(event: string, details: Record<string, unknown>): string | null {
  if (event === "order_accepted") {
    return prepMinutesText(details);
  }
  if (event === "order_rejected") return text(details.reject_reason);
  if (event === "order_cancelled") return text(details.cancel_reason);
  if (event === "menu_items.price_changed") {
    const price = details.price as { old?: unknown; new?: unknown } | undefined;
    if (price && typeof price === "object") return `${price.old ?? "—"} ← ${price.new ?? "—"}`;
  }
  return null;
}

const DAY_NAMES_AR = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

/** entity_label of opening hours comes as `day N`; turn it into the day name. */
export function restaurantEntityLabel(event: string, label: string | null): string | null {
  if (!label) return null;
  if (event.startsWith("restaurant_opening_hours")) {
    const m = /^day\s+(\d)$/.exec(label.trim());
    if (m && DAY_NAMES_AR[Number(m[1])]) return DAY_NAMES_AR[Number(m[1])];
  }
  return label;
}
