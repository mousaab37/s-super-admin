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
import { DebtBlockedBadge } from "../../finance/components/DebtBlockedBadge";
import { useBlockedDriverIds } from "../../finance/hooks/useBlockedDrivers";
import { useAvailableDrivers } from "../hooks/useOrders";
import { ARCHIVE_STATUSES } from "../api/ordersApi";
import type { Order } from "../types";
import { Bike, Phone, Loader2 } from "lucide-react";

interface AssignDriverModalProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
  onAssign: (params: { order_id: string; driver_id: string; reason?: string }) => Promise<void>;
  isLoading?: boolean;
}

export const AssignDriverModal: React.FC<AssignDriverModalProps> = ({
  order,
  isOpen,
  onClose,
  onAssign,
  isLoading = false,
}) => {
  const {
    data: drivers = [],
    isLoading: isLoadingDrivers,
    isError: isDriversError,
    refetch: refetchDrivers,
  } = useAvailableDrivers(isOpen && !!order);
  const blockedDriverIds = useBlockedDriverIds();
  const [selectedDriverId, setSelectedDriverId] = useState<string>("");
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  React.useEffect(() => {
    if (order) {
      setSelectedDriverId("");
      setReason("");
      setErrorMsg(null);
    }
  }, [order, isOpen]);

  if (!order) return null;

  const isClosed = ARCHIVE_STATUSES.includes(order.status);
  const canRelease = order.status === "pending" && !!order.driver;
  const isReplacing = order.status !== "pending" && !!order.driver;

  const handleRelease = async () => {
    setErrorMsg(null);
    try {
      await onAssign({ order_id: order.id, driver_id: "release" });
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "فشل إلغاء تعيين الكابتن.");
    }
  };

  const handleDriverAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedDriverId) {
      setErrorMsg("يرجى تحديد الكابتن.");
      return;
    }

    try {
      await onAssign({
        order_id: order.id,
        driver_id: selectedDriverId,
        reason: reason.trim() || undefined,
      });
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "فشل تعيين الكابتن.");
    }
  };

  if (isClosed) {
    return (
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-md text-start">
          <DialogHeader>
            <DialogTitle className="text-lg">تعيين كابتن</DialogTitle>
            <DialogDescription className="text-xs">
              الطلب مغلق ولا يمكن تعديل الكابتن.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              إغلاق
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md text-start">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Bike className="w-5 h-5 text-primary" />
            <span>
              تعيين كابتن للطلب{" "}
              <span dir="ltr" className="font-mono">
                #{order.order_number}
              </span>
            </span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            يمكنك تعيين كابتن يدوياً للطلب، أو إلغاء تعيين الكابتن الحالي ليُعرض على التالي.
          </DialogDescription>
        </DialogHeader>

        {/* Current State Notice */}
        <div className="p-3 rounded-lg border border-primary/20 bg-primary/5 text-xs flex items-center justify-between">
          <span className="font-semibold text-primary">الكابتن الحالي:</span>
          {order.driver ? (
            <span className="font-semibold text-success-strong">
              {order.driver.full_name}
            </span>
          ) : (
            <span className="font-semibold text-warning-strong">
              لا يوجد كابتن معيَّن
            </span>
          )}
        </div>

        {/* Action: release current driver and re-offer to the next one */}
        {canRelease && (
          <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-border bg-card">
            <div className="text-xs">
              <div className="font-semibold text-foreground">
                إلغاء تعيين الكابتن وعرض الطلب على التالي
              </div>
              <div className="text-xs text-muted-foreground">
                قد يُلغى الطلب (لا كابتن) إن لم يبقَ كابتن متاح.
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRelease}
              disabled={isLoading}
              className="text-xs shrink-0"
            >
              إلغاء التعيين
            </Button>
          </div>
        )}

        <form onSubmit={handleDriverAccept} className="space-y-4 pt-1">
          <div className="space-y-2">
            <Label className="text-xs font-semibold">
              {isReplacing ? "استبدال الكابتن:" : "تعيين كابتن محدد للطلب:"}
            </Label>
            <p className="text-xs text-muted-foreground">
              يمكنك تعيين كابتن غير متصل (بعد التواصل معه). الكابتن المشغول بطلب آخر سيُرفض.
            </p>
            <div className="space-y-2 max-h-52 overflow-y-auto pe-1">
              {isLoadingDrivers ? (
                <div className="p-4 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جارٍ تحميل الكباتن...</span>
                </div>
              ) : isDriversError ? (
                <div className="p-4 text-center text-xs text-muted-foreground border border-dashed rounded-lg space-y-2">
                  <div>تعذّر تحميل قائمة الكباتن</div>
                  <Button type="button" variant="outline" size="sm" onClick={() => refetchDrivers()}>
                    إعادة المحاولة
                  </Button>
                </div>
              ) : drivers.length === 0 ? (
                <div className="p-4 text-center text-xs text-muted-foreground border border-dashed rounded-lg">
                  لا يوجد كباتن مسجّلون بعد
                </div>
              ) : (
                drivers.map((driver) => {
                  const isSelected = selectedDriverId === driver.id;
                  return (
                    <label
                      key={driver.id}
                      className={`flex items-center justify-between p-3 border rounded-lg cursor-pointer transition-colors ${
                        isSelected
                          ? "border-primary bg-primary/5 ring-1 ring-primary"
                          : "border-border hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="driver_choice"
                          value={driver.id}
                          checked={isSelected}
                          onChange={() => setSelectedDriverId(driver.id)}
                          className="text-primary focus:ring-primary h-4 w-4"
                        />
                        <div>
                          <div className="font-medium text-sm flex items-center gap-1.5">
                            <span
                              className={`w-2 h-2 rounded-full ${
                                driver.is_online ? "bg-success" : "bg-muted-foreground/40"
                              }`}
                              title={driver.is_online ? "متصل" : "غير متصل"}
                            />
                            {driver.full_name}
                            {blockedDriverIds.has(driver.id) && (
                              <DebtBlockedBadge title="فوق سقف الدين. يمكنك تعيينه يدوياً" />
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5 flex-wrap">
                            <span>{driver.vehicle_type || "—"}</span>
                            <span>•</span>
                            <span dir="ltr">{driver.plate_number || "—"}</span>
                            <span>•</span>
                            <span dir="ltr" className="flex items-center gap-1 font-mono">
                              <Phone className="w-3 h-3" />
                              {driver.phone || "—"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="assign_reason" className="text-xs">
              ملاحظة (اختياري):
            </Label>
            <Input
              id="assign_reason"
              placeholder="مثال: تم الاتصال بالكابتن وهو بجانب المطعم..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="h-8 text-xs border-border"
            />
          </div>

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
              إغلاق
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isLoading || !selectedDriverId}
              className=""
            >
              {isLoading ? "جارِ التحديث..." : isReplacing ? "تأكيد استبدال الكابتن" : "تأكيد تعيين الكابتن"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
