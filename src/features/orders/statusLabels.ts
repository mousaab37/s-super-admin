import type { OrderStatus } from "./types";

export const ORDER_STATUS_LABELS_AR: Record<OrderStatus, string> = {
  pending: "بانتظار المطعم",
  accepted: "مقبول",
  preparing: "قيد التحضير",
  ready_for_pickup: "جاهز للاستلام",
  out_for_delivery: "في الطريق",
  delivered: "تم التسليم",
  cancelled: "ملغي",
  rejected: "مرفوض",
  no_driver_found: "لا يوجد كابتن",
};
