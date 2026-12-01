import React from "react";
import { StatusBadge } from "../../../components/shared/StatusBadge";
import { ORDER_STATUS_LABELS_AR } from "../statusLabels";
import type { OrderStatus } from "../types";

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
