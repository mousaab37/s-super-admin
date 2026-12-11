import React from "react";
import type { OrderingStatus } from "../api/orderingApi";
import { reasonText, untilText } from "../statusText";
import { cn } from "../../../lib/utils";

interface Props {
  status: OrderingStatus;
  /** تفاصيل كاملة (سبب، رسالة، حتى متى) تحت الشارة */
  detailed?: boolean;
  className?: string;
}

/** شارة حالة المنصة: تستقبل الطلبات / متوقفة */
export const OrderingStatusBadge: React.FC<Props> = ({ status, detailed = false, className }) => {
  const ok = status.accepting;
  return (
    <div
      className={cn(
        "rounded-lg border px-3 py-2 text-xs",
        ok ? "border-success/30 bg-success-soft text-success-strong" : "border-destructive/30 bg-destructive/5 text-destructive",
        className
      )}
    >
      <div className="flex items-center gap-2 font-semibold">
        <span className={cn("w-2 h-2 rounded-full", ok ? "bg-success" : "bg-destructive")} />
        {ok ? (
          <span>تستقبل الطلبات</span>
        ) : (
          <span>
            متوقفة: {reasonText(status)} {untilText(status)}
          </span>
        )}
      </div>
      {detailed && !ok && status.message && (
        <p className="mt-1 text-foreground/80">رسالة الزبون: {status.message}</p>
      )}
    </div>
  );
};
