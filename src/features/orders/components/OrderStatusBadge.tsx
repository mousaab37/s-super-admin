import React from "react";
import { StatusBadge } from "../../../components/shared/StatusBadge";
import { Badge } from "../../../components/ui/badge";
import { ORDER_STATUS_LABELS_AR } from "../statusLabels";
import { isOrderLate, isPickupOverdue } from "../orderRules";
import type { Order, OrderStatus } from "../types";

/** شارة حالة الطلب: النص من مصدر واحد هو ORDER_STATUS_LABELS_AR */
export const OrderStatusBadge: React.FC<{ status: OrderStatus; className?: string }> = ({
  status,
  className,
}) => (
  <StatusBadge
    status={status}
    customLabel={ORDER_STATUS_LABELS_AR[status] ?? status}
    className={className}
  />
);

/** شارة طلب الاستلام؛ طلبات التوصيل بلا شارة */
export const PickupBadge: React.FC<{ order: Pick<Order, "order_type"> }> = ({ order }) =>
  order.order_type === "pickup" ? <Badge variant="info">استلام</Badge> : null;

/** شارة "متأخر" مع المدة منذ تجاوز المهلة، ولا شيء إن لم يكن الطلب متأخراً */
export const OrderLateBadge: React.FC<{
  order: Pick<Order, "status" | "order_type" | "late_status" | "late_at" | "stage_deadline_at">;
}> = ({ order }) => {
  if (!isOrderLate(order)) return null;
  if (isPickupOverdue(order)) return <Badge variant="destructive">الزبون لم يستلم بعد</Badge>;
  const mins = order.late_at
    ? Math.max(0, Math.floor((Date.now() - new Date(order.late_at).getTime()) / 60000))
    : 0;
  return <Badge variant="destructive">متأخر{mins > 0 ? ` ${mins} د` : ""}</Badge>;
};
