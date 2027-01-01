import { CallPill } from "../../../components/shared/CallPill";
import { DEFAULT_RPC_ERROR } from "../../../lib/http/rpcErrorMap";
import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../../../components/ui/dialog";
import { Button } from "../../../components/ui/button";
import { ReasonDialog } from "../../../components/shared/ReasonDialog";
import { useApplyRestaurantCancelCharge, useMarkCustomerRefusal } from "../hooks/useOrders";
import { OrderStatusBadge, OrderLateBadge, PickupBadge } from "./OrderStatusBadge";
import { isPaidAtPickup } from "../orderRules";
import { OrderMoneyBreakdown } from "./OrderMoneyBreakdown";
import type { Order } from "../types";
import { OFFER_RESPONSE_LABELS_AR, failureReasonLabel } from "../statusLabels";
import { useAuthStore } from "../../../store/authStore";
import {
  ShoppingBag,
  User,
  MapPin,
  UtensilsCrossed,
  Bike,
  Clock,
  CheckCircle2,
  AlertCircle,
  Phone,
  FileText,
} from "lucide-react";
import { hasPermission } from "../../../lib/roles";
import { formatCurrency, formatCurrencyExact, formatDate, formatNumber, formatTime } from "../../../lib/utils";
import { Badge } from "../../../components/ui/badge";

/** Outline button for the two irreversible money exceptions. */
const DESTRUCTIVE_OUTLINE = "border-destructive text-destructive hover:bg-destructive/10";

interface OrderDetailsDialogProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenTransition: (order: Order) => void;
  onOpenAssignDriver: (order: Order) => void;
  onConfirmPayment: (orderId: string) => Promise<void>;
  isConfirmingPayment?: boolean;
}

export const OrderDetailsDialog: React.FC<OrderDetailsDialogProps> = ({
  order,
  isOpen,
  onClose,
  onOpenTransition,
  onOpenAssignDriver,
  onConfirmPayment,
  isConfirmingPayment = false,
}) => {
  const { user } = useAuthStore();
  const canChangeStatus = hasPermission(user, "orders.change_status");
  const canManageFinance = hasPermission(user, "finance.manage");
  const canAssignDriverPermission = hasPermission(user, "orders.assign_driver");
  const [exception, setException] = useState<"refusal" | "cancel_charge" | null>(null);
  const refusal = useMarkCustomerRefusal();
  const cancelCharge = useApplyRestaurantCancelCharge();

  if (!order) return null;

  const isPickup = order.order_type === "pickup";
  const canAssignDriver = canAssignDriverPermission && !isPickup;

  const canMarkRefusal = canChangeStatus && order.status === "out_for_delivery";
  const canChargeRestaurant =
    canManageFinance && (order.status === "cancelled" || order.status === "rejected") && !!order.driver;

  const submitException = async (reason: string): Promise<string | null> => {
    try {
      if (exception === "refusal") {
        await refusal.mutateAsync({ orderId: order.id, reason });
      } else {
        await cancelCharge.mutateAsync({ orderId: order.id, reason });
      }
      setException(null);
      onClose();
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : DEFAULT_RPC_ERROR;
    }
  };

  const formattedDate = formatDate(order.created_at);
  const failureLabel = failureReasonLabel(order.failure_reason);
  const offers = order.offers ?? [];

  const addressText = [
    order.address?.label,
    [order.address?.address, order.address?.city].filter(Boolean).join("، "),
  ]
    .filter(Boolean)
    .join(" — ");
  const showItemTax =
    order.money !== null && (order.items ?? []).some((it) => (it.tax_amount ?? 0) > 0);
  const hasCoords = order.address?.latitude != null && order.address?.longitude != null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto text-start">
        <DialogHeader className="border-b pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <DialogTitle className="text-xl font-bold flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-primary" />
                <span>
                  تفاصيل الطلب{" "}
                  <span dir="ltr" className="font-mono">
                    #{order.order_number}
                  </span>
                </span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                <Clock className="w-3.5 h-3.5" />
                <span>تاريخ الإنشاء: {formattedDate}</span>
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2">
              {hasPermission(user, "audit.view") && order.order_number && (
                <Link
                  to={`/logs/order?order=${encodeURIComponent(order.order_number)}`}
                  className="text-xs text-primary underline underline-offset-2"
                >
                  قصة الطلب
                </Link>
              )}
              <OrderStatusBadge status={order.status} />
              <PickupBadge order={order} />
              <OrderLateBadge order={order} />
              {order.payment_status === "collected" ? (
                <Badge variant="success">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  تم تحصيل النقد
                </Badge>
              ) : isPaidAtPickup(order) ? null : (
                <Badge variant="warning">
                  <AlertCircle className="w-3.5 h-3.5" />
                  النقد معلق (لم يُحصّل)
                </Badge>
              )}
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-6 py-2">
          {/* Main Info 3-Column Grid */}
          <div className={`grid grid-cols-1 gap-3 ${isPickup ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
            {/* Customer Box */}
            <div className="p-3.5 rounded-lg border bg-muted/20 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                <User className="w-4 h-4 text-primary" />
                <span>بيانات الزبون</span>
              </div>
              <div className="font-semibold text-sm">
                {order.customer?.full_name || "زبون غير معروف"}
              </div>
              <div dir="ltr" className="text-xs text-muted-foreground flex items-center gap-1">
                <Phone className="w-3 h-3 text-muted-foreground" />
                {order.customer?.phone ? (
                  <>
                    <span>{order.customer.phone}</span>
                    <CallPill phone={order.customer.phone} />
                  </>
                ) : (
                  <span>—</span>
                )}
              </div>
              {isPickup ? (
                <div className="text-xs text-muted-foreground pt-1 border-t flex items-start gap-1">
                  <MapPin className="w-3.5 h-3.5 shrink-0 text-muted-foreground mt-0.5" />
                  <span>استلام من المطعم</span>
                </div>
              ) : (
                <div className="text-xs text-muted-foreground pt-1 border-t flex items-start gap-1">
                  <MapPin className="w-3.5 h-3.5 shrink-0 text-muted-foreground mt-0.5" />
                  <div className="space-y-0.5">
                    <span>{addressText || "—"}</span>
                    {hasCoords && (
                      <a
                        href={`https://www.google.com/maps?q=${order.address!.latitude},${order.address!.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="block text-primary hover:underline"
                      >
                        فتح في الخريطة
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Restaurant Box */}
            <div className="p-3.5 rounded-lg border bg-muted/20 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                <UtensilsCrossed className="w-4 h-4 text-primary" />
                <span>{isPickup ? "الاستلام من" : "المطعم والفرع"}</span>
              </div>
              <div className="font-semibold text-sm">{order.restaurant?.restaurant_name}</div>
              <div dir="ltr" className="text-xs text-muted-foreground flex items-center gap-1">
                <Phone className="w-3 h-3 text-muted-foreground" />
                <span>{order.restaurant?.phone || "—"}</span>
              </div>
              <div className="text-xs text-muted-foreground pt-1 border-t">
                {order.restaurant?.address}
              </div>
              {order.estimated_prep_time_minutes != null && (
                <div className="text-xs text-muted-foreground">
                  وقت التحضير المتوقع: {order.estimated_prep_time_minutes} دقيقة
                </div>
              )}
            </div>

            {/* Courier / Driver Box */}
            {!isPickup && (
            <div className="p-3.5 rounded-lg border border-border bg-card space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                  <Bike className="w-4 h-4 text-primary" />
                  <span>كابتن التوصيل</span>
                </div>
                {canAssignDriver && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-xs px-2 text-primary"
                    onClick={() => onOpenAssignDriver(order)}
                  >
                    {order.driver ? "تغيير الكابتن" : "تعيين كابتن"}
                  </Button>
                )}
              </div>

              {order.driver ? (
                <>
                  <div className="flex items-center justify-between">
                    <div className="font-semibold text-sm">{order.driver.full_name}</div>
                    <Badge variant="success">معيَّن</Badge>
                  </div>
                  <div dir="ltr" className="text-xs text-muted-foreground flex items-center gap-1 font-mono">
                    <Phone className="w-3 h-3 text-muted-foreground" />
                    <span>{order.driver.phone}</span>
                  </div>
                  {order.driver_arrived_at && (
                    <div className="text-xs text-muted-foreground">
                      وصل للمطعم: {formatDate(order.driver_arrived_at)}
                    </div>
                  )}
                </>
              ) : (
                <div className="py-2 text-xs text-warning-strong">
                  لا يوجد كابتن معيَّن بعد.
                </div>
              )}
            </div>
            )}
          </div>

          {/* Failure reason */}
          {failureLabel && (
            <div className="p-3 rounded-lg border border-destructive/30 bg-destructive/10 text-xs space-y-1">
              <div className="font-semibold text-destructive">سبب الإغلاق: {failureLabel}</div>
              {order.reject_reason && (
                <div className="text-muted-foreground">سبب المطعم: {order.reject_reason}</div>
              )}
              {order.cancel_reason && (
                <div className="text-muted-foreground">سبب الزبون: {order.cancel_reason}</div>
              )}
            </div>
          )}

          {/* Pending confirmation progress */}
          {order.status === "pending" && (
            <div className="p-3 rounded-lg border border-warning/20 bg-warning/5 text-xs text-warning-strong">
              {order.restaurant_accepted_at
                ? `قبل المطعم في ${formatDate(order.restaurant_accepted_at)}${isPickup ? "" : "، بانتظار كابتن"}`
                : "بانتظار رد المطعم"}
            </div>
          )}

          {/* Customer notes, each in its own box */}
          {[
            { label: "ملاحظة الزبون", text: order.note },
            { label: "ملاحظة للمطعم", text: order.restaurant_note, className: "whitespace-pre-line" },
            { label: "تعليمات للكابتن", text: isPickup ? null : order.driver_note, className: "whitespace-pre-line" },
          ].map(({ label, text, className = "" }) =>
            text ? (
              <div key={label} className="p-3 rounded-lg border border-warning/20 bg-warning/5 text-xs flex items-start gap-2">
                <FileText className="w-4 h-4 text-warning-strong shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-warning-strong">
                    {label}:{" "}
                  </span>
                  <span className={`text-muted-foreground ${className}`}>{text}</span>
                </div>
              </div>
            ) : null
          )}

          {/* Order Items Table */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-primary" />
              <span>الأصناف المطلوبة ({order.items?.length || 0})</span>
            </h4>
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="text-xs bg-muted text-muted-foreground border-b">
                  <tr>
                    <th className="py-2.5 px-3 text-start">الصنف</th>
                    <th className="py-2.5 px-3 text-center">الكمية</th>
                    <th className="py-2.5 px-3 text-end">سعر الوحدة</th>
                    {showItemTax && <th className="py-2.5 px-3 text-end">الضريبة</th>}
                    <th className="py-2.5 px-3 text-end">الإجمالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(order.items || []).map((item) => (
                    <tr key={item.id} className="hover:bg-muted/30">
                      <td className="py-2.5 px-3 font-medium">{item.item_name}</td>
                      <td className="py-2.5 px-3 text-center">{item.quantity}</td>
                      <td className="py-2.5 px-3 text-end font-mono">
                        {formatCurrency(item.unit_price)}
                      </td>
                      {showItemTax && (
                        <td className="py-2.5 px-3 text-end font-mono">
                          {item.tax_amount == null ? "—" : formatCurrencyExact(item.tax_amount)}
                        </td>
                      )}
                      <td className="py-2.5 px-3 text-end font-mono font-semibold">
                        {formatCurrency(item.total_price)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <OrderMoneyBreakdown order={order} />

          {/* Driver Offers */}
          {offers.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <Bike className="w-4 h-4 text-primary" />
                <span>عروض الكباتن ({offers.length})</span>
              </h4>
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="text-xs bg-muted text-muted-foreground border-b">
                    <tr>
                      <th className="py-2.5 px-3 text-start">الكابتن</th>
                      <th className="py-2.5 px-3 text-start">وقت العرض</th>
                      <th className="py-2.5 px-3 text-start">المهلة</th>
                      <th className="py-2.5 px-3 text-start">المسافة</th>
                      <th className="py-2.5 px-3 text-start">الرد</th>
                      <th className="py-2.5 px-3 text-start">وقت الرد</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {offers.map((offer) => (
                      <tr key={offer.id} className="hover:bg-muted/30">
                        <td className="py-2.5 px-3 font-medium">
                          {offer.driver?.full_name ?? "—"}
                          {offer.assigned_by && (
                            <Badge className="ms-1.5">تعيين يدوي</Badge>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono">{formatDate(offer.offered_at)}</td>
                        <td className="py-2.5 px-3 font-mono">{formatDate(offer.expires_at)}</td>
                        <td className="py-2.5 px-3">
                          {offer.distance_km != null
                            ? `${formatNumber(offer.distance_km)} كم${offer.ring != null ? ` · الحلقة ${offer.ring}` : ""}`
                            : "—"}
                        </td>
                        <td className="py-2.5 px-3">{OFFER_RESPONSE_LABELS_AR[offer.response]}</td>
                        <td className="py-2.5 px-3 font-mono">
                          {offer.responded_at ? formatDate(offer.responded_at) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Timeline History */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" />
              <span>الخط الزمني وسجل تتبع الحالات</span>
            </h4>

            <div className="relative border-s-2 border-primary/20 ms-3 space-y-4 ps-4 py-1">
              {(order.history || []).map((h) => (
                <div key={h.id} className="relative group">
                  <div className="absolute -start-[23px] top-1 w-3 h-3 rounded-full bg-primary ring-4 ring-background" />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <OrderStatusBadge status={h.status} />
                      <span className="text-xs font-semibold text-foreground">
                        {h.changed_by_name || "النظام"}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground font-mono">
                      {formatTime(h.changed_at)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 border-t pt-3 flex-wrap">
          {/* Admin Payment Collection Action */}
          {canManageFinance && order.payment_status === "pending" && order.status === "delivered" && !isPickup && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onConfirmPayment(order.id)}
              disabled={isConfirmingPayment}
              className="border-success text-success-strong hover:bg-success/10"
            >
              <CheckCircle2 className="w-4 h-4 me-1.5" />
              {isConfirmingPayment ? "جارِ التحصيل..." : "تأكيد تحصيل النقد"}
            </Button>
          )}

          {canMarkRefusal && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setException("refusal")}
              className={DESTRUCTIVE_OUTLINE}
            >
              رفض الزبون الاستلام
            </Button>
          )}

          {canChargeRestaurant && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setException("cancel_charge")}
              className={DESTRUCTIVE_OUTLINE}
            >
              تحميل المطعم أجرة الكابتن
            </Button>
          )}

          {canAssignDriver && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenAssignDriver(order)}
            >
              <Bike className="w-4 h-4 me-1.5" />
              تعيين كابتن
            </Button>
          )}

          {canChangeStatus && order.status !== "delivered" && (
            <Button
              size="sm"
              onClick={() => onOpenTransition(order)}
            >
              تغيير حالة الطلب
            </Button>
          )}

          <Button variant="secondary" size="sm" onClick={onClose}>
            إغلاق
          </Button>
        </DialogFooter>
      </DialogContent>

      <ReasonDialog
        open={exception === "refusal"}
        onClose={() => setException(null)}
        title="رفض الزبون الاستلام"
        description="سيُلغى الطلب، ويُعوَّض الكابتن بدفعة الاستلام ومستحقه، ويُحسب رفض على الزبون. لا يمكن التراجع"
        confirmLabel="تسجيل الرفض"
        isPending={refusal.isPending}
        onSubmit={submitException}
      />
      <ReasonDialog
        open={exception === "cancel_charge"}
        onClose={() => setException(null)}
        title="تحميل المطعم أجرة الكابتن"
        description="سيُدفع للكابتن الحد الأدنى للتوصيل ناقص عمولته، ويُخصم نفس المبلغ من رصيد المطعم. مرة واحدة لكل طلب"
        confirmLabel="تحميل المطعم"
        isPending={cancelCharge.isPending}
        onSubmit={submitException}
      />
    </Dialog>
  );
};
