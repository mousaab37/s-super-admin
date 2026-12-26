import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../../../components/ui/dialog";
import { Button } from "../../../components/ui/button";
import { Label } from "../../../components/ui/label";
import { Input } from "../../../components/ui/input";
import { OrderStatusBadge } from "./OrderStatusBadge";
import { ORDER_STATUS_LABELS_AR } from "../statusLabels";
import type { Order, OrderStatus } from "../types";
import { useAuthStore } from "../../../store/authStore";
import { ShieldAlert, AlertTriangle } from "lucide-react";
import { isSuperAdmin as checkSuperAdmin } from "../../../lib/roles";
import { ARCHIVE_STATUSES } from "../api/ordersApi";

interface OrderStatusTransitionModalProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (params: {
    order_id: string;
    next_status: OrderStatus;
    reason?: string;
    is_force_override?: boolean;
  }) => Promise<void>;
  isLoading?: boolean;
}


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

export const OrderStatusTransitionModal: React.FC<OrderStatusTransitionModalProps> = ({
  order,
  isOpen,
  onClose,
  onConfirm,
  isLoading = false,
}) => {
  const { user } = useAuthStore();
  const isSuperAdmin = checkSuperAdmin(user);

  const [selectedStatus, setSelectedStatus] = useState<OrderStatus | "">("");
  const [reason, setReason] = useState("");
  const [isForceOverride, setIsForceOverride] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reset state when modal opens with an order
  React.useEffect(() => {
    if (order) {
      const allowed = NEXT_STATUS_OPTIONS[order.status] || [];
      setSelectedStatus(allowed[0] || "");
      setReason("");
      setIsForceOverride(false);
      setErrorMsg(null);
    }
  }, [order, isOpen]);

  if (!order) return null;

  // الخادم يرفض أي خروج من «تم التوصيل» لأن قيوده المالية سُجّلت
  const isLocked = order.status === "delivered";

  const allowedStatuses = isForceOverride
    ? (Object.keys(ORDER_STATUS_LABELS_AR) as OrderStatus[]).filter(
        (s) => s !== order.status && s !== "accepted"
      )
    : NEXT_STATUS_OPTIONS[order.status] || [];

  const requiresReason =
    selectedStatus === "cancelled" ||
    selectedStatus === "rejected" ||
    isForceOverride;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedStatus) {
      setErrorMsg("يرجى اختيار الحالة الجديدة للطلب.");
      return;
    }

    if (requiresReason && (!reason || reason.trim().length < 3)) {
      setErrorMsg("يجب كتابة سبب (3 أحرف على الأقل)");
      return;
    }

    try {
      await onConfirm({
        order_id: order.id,
        next_status: selectedStatus,
        reason: reason.trim() || undefined,
        is_force_override: isForceOverride,
      });
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "فشل تحديث الحالة.");
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg text-start">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <span>تحديث حالة الطلب #{order.order_number}</span>
          </DialogTitle>
          <DialogDescription>
            تغيير مسار الطلب التشغيلي مع التحقق الصارم من مصفوفة حالات النظام.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          {/* Current State Info */}
          <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/40 text-sm">
            <span className="text-muted-foreground">الحالة الراهنة للطلب:</span>
            <OrderStatusBadge status={order.status} />
          </div>

          {/* Force Override Toggle (Super Admin only) */}
          {isSuperAdmin && !isLocked && (
            <div className="flex items-center justify-between p-2.5 rounded-lg border border-warning/30 bg-warning/5 text-xs">
              <div className="flex items-center gap-2 text-warning-strong">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>تجاوز قسري لتسلسل الحالات</span>
              </div>
              <input
                type="checkbox"
                id="force_override"
                checked={isForceOverride}
                onChange={(e) => {
                  setIsForceOverride(e.target.checked);
                  setErrorMsg(null);
                }}
                className="rounded border-warning/30 text-warning-strong focus:ring-warning h-4 w-4 cursor-pointer"
              />
            </div>
          )}

          {/* Target Status Selection */}
          {isLocked ? (
            <div className="p-3 text-sm text-muted-foreground border rounded-lg bg-muted/20">
              تم توصيل هذا الطلب وسُجّلت مبالغه، فلا يمكن تغيير حالته. لتصحيح مبلغ استعمل قيد التسوية في صفحات المالية.
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="next_status">اختر الحالة التالية المتاحة:</Label>
              {allowedStatuses.length === 0 ? (
                <div className="p-3 text-sm text-muted-foreground border rounded-lg bg-muted/20">
                  {ARCHIVE_STATUSES.includes(order.status)
                    ? `هذا الطلب وصل إلى حالة نهائية (${ORDER_STATUS_LABELS_AR[order.status]}). لا يمكن تغييره إلا بالتجاوز القسري للإدارة العليا.`
                    : isSuperAdmin
                      ? "لا انتقالات عادية من هذه الحالة. استعمل التجاوز القسري إن لزم."
                      : "لا انتقالات متاحة من هذه الحالة."}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2">
                  {allowedStatuses.map((st) => (
                    <label
                      key={st}
                      className={`flex items-center justify-between p-2.5 border rounded-lg cursor-pointer transition-colors ${
                        selectedStatus === st
                          ? "border-primary bg-primary/5 font-medium"
                          : "border-border hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="next_status"
                          value={st}
                          checked={selectedStatus === st}
                          onChange={() => setSelectedStatus(st)}
                          className="text-primary focus:ring-primary"
                        />
                        <span className="text-sm">{ORDER_STATUS_LABELS_AR[st]}</span>
                      </div>
                      <OrderStatusBadge status={st} />
                    </label>
                  ))}
                </div>
              )}
              {order.status === "pending" && !isForceOverride && (
                <p className="text-xs text-muted-foreground">
                  الطلب يتأكّد تلقائياً حين يقبل المطعم وكابتن. يمكنك هنا إلغاؤه فقط.
                </p>
              )}
            </div>
          )}

          {/* Mandatory Reason Input */}
          {requiresReason && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <Label htmlFor="reason" className="text-destructive font-semibold flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>سبب التغيير (إلزامي للتدقيق والامتثال):</span>
                </Label>
                <span className="text-xs text-muted-foreground">3 أحرف كحد أدنى</span>
              </div>
              <Input
                id="reason"
                placeholder="أدخل سبب الإلغاء أو الرفض أو التجاوز بالتفصيل..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                className="border-destructive/50 focus-visible:ring-destructive"
              />
            </div>
          )}

          {/* Error Message */}
          {errorMsg && (
            <div className="p-2.5 text-xs text-destructive bg-destructive/10 rounded-md border border-destructive/20">
              {errorMsg}
            </div>
          )}

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isLoading}
            >
              إلغاء
            </Button>
            {!isLocked && (
              <Button
                type="submit"
                size="sm"
                disabled={isLoading || !selectedStatus}
                variant={
                  selectedStatus === "cancelled" || selectedStatus === "rejected"
                    ? "destructive"
                    : "default"
                }
              >
                {isLoading ? "جارِ التحديث..." : "تأكيد تغيير الحالة"}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
