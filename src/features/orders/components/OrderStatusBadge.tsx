import React from "react";
import { StatusBadge } from "../../../components/shared/StatusBadge";
import { Badge } from "../../../components/ui/badge";
import { ORDER_STATUS_LABELS_AR } from "../statusLabels";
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

/** الخادم يعلّم الخطوة المتأخرة في late_status؛ تبقى بعد الانتقال فنقارنها بالحالة الحالية */
export const isOrderLate = (order: Pick<Order, "status" | "late_status">) =>
  !!order.late_status && order.late_status === order.status;

/** شارة "متأخر" مع المدة منذ تجاوز المهلة، ولا شيء إن لم يكن الطلب متأخراً */
export const OrderLateBadge: React.FC<{ order: Pick<Order, "status" | "late_status" | "late_at"> }> = ({
  order,
}) => {
  if (!isOrderLate(order)) return null;
  const mins = order.late_at
    ? Math.max(0, Math.floor((Date.now() - new Date(order.late_at).getTime()) / 60000))
    : 0;
  return <Badge variant="destructive">متأخر{mins > 0 ? ` ${mins} د` : ""}</Badge>;
};
