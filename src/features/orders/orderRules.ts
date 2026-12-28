import { ORDER_STATUS_LABELS_AR } from "./statusLabels";
import type { Order, OrderStatus } from "./types";

const NEXT_STATUS_OPTIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["cancelled", "no_driver_found"],
  accepted: [],
  preparing: ["ready_for_pickup", "cancelled"],
  ready_for_pickup: ["cancelled"],
  out_for_delivery: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
  rejected: [],
  no_driver_found: [],
};

/** الخادم يرفضهما لطلب الاستلام حتى مع التجاوز */
const DRIVER_ONLY_STATUSES: OrderStatus[] = ["out_for_delivery", "no_driver_found"];

export function allowedNextStatuses(
  order: Pick<Order, "status" | "order_type">,
  isForceOverride: boolean,
): OrderStatus[] {
  const pickup = order.order_type === "pickup";
  const options = isForceOverride
    ? (Object.keys(ORDER_STATUS_LABELS_AR) as OrderStatus[]).filter(
        (s) => s !== order.status && s !== "accepted",
      )
    : pickup && order.status === "ready_for_pickup"
      ? (["delivered", "cancelled"] as OrderStatus[])
      : NEXT_STATUS_OPTIONS[order.status] || [];

  return pickup ? options.filter((s) => !DRIVER_ONLY_STATUSES.includes(s)) : options;
}

/** طلب يحتاج تدخلاً: ينتظر التأكيد، أو طلب توصيل قيد التحضير بلا كابتن */
export const isOrderUrgent = (order: Pick<Order, "status" | "order_type" | "driver_id">) =>
  order.status === "pending" ||
  (order.status === "preparing" && order.order_type !== "pickup" && !order.driver_id);

/** طلب استلام جاهز تجاوز مهلته ولم يأخذه الزبون */
export const isPickupOverdue = (
  order: Pick<Order, "status" | "order_type" | "stage_deadline_at">,
  now = Date.now(),
) =>
  order.order_type === "pickup" &&
  order.status === "ready_for_pickup" &&
  !!order.stage_deadline_at &&
  new Date(order.stage_deadline_at).getTime() < now;

/** الخادم يعلّم الخطوة المتأخرة في late_status؛ تبقى بعد الانتقال فنقارنها بالحالة الحالية */
export const isOrderLate = (
  order: Pick<Order, "status" | "order_type" | "late_status" | "stage_deadline_at">,
  now = Date.now(),
) => (!!order.late_status && order.late_status === order.status) || isPickupOverdue(order, now);

/** طلب استلام سُلّم: النقد دُفع للمطعم، وإن بقيت payment_status = pending (كالتصحيح من الإلغاء) */
export const isPaidAtPickup = (order: Pick<Order, "status" | "order_type" | "payment_status">) =>
  order.order_type === "pickup" && order.status === "delivered" && order.payment_status === "pending";
