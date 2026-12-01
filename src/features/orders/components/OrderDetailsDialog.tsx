import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../../../components/ui/dialog";
import { Button } from "../../../components/ui/button";
import { StatusBadge } from "../../../components/shared/StatusBadge";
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
  DollarSign,
  CheckCircle2,
  AlertCircle,
  Phone,
  FileText,
  Percent,
} from "lucide-react";
import { isSuperAdmin as checkSuperAdmin } from "../../../lib/roles";
import { formatCurrency, formatDate, formatTime } from "../../../lib/utils";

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
  const isSuperAdmin = checkSuperAdmin(user);

  if (!order) return null;

  const formattedDate = formatDate(order.created_at);
  const failureLabel = failureReasonLabel(order.failure_reason);
  const offers = order.offers ?? [];

  const addressText = [
    order.address?.label,
    [order.address?.address, order.address?.city].filter(Boolean).join("، "),
  ]
    .filter(Boolean)
    .join(" — ");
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
              <StatusBadge status={order.status} />
              {order.payment_status === "collected" ? (
                <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-transparent text-emerald-600 border border-emerald-500 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  تم تحصيل النقد
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-transparent text-amber-600 border border-amber-500 font-medium">
                  <AlertCircle className="w-3.5 h-3.5" />
                  النقد معلق (لم يُحصّل)
                </span>
              )}
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-6 py-2">
          {/* Main Info 3-Column Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Customer Box */}
            <div className="p-3.5 rounded-lg border bg-muted/20 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <User className="w-4 h-4 text-primary" />
                <span>بيانات الزبون</span>
              </div>
              <div className="font-semibold text-sm">
                {order.customer?.full_name || "زبون غير معروف"}
              </div>
              <div dir="ltr" className="text-xs text-muted-foreground flex items-center gap-1">
                <Phone className="w-3 h-3 text-muted-foreground" />
                {order.customer?.phone ? (
                  <a href={`tel:${order.customer.phone}`} className="hover:underline">
                    {order.customer.phone}
                  </a>
                ) : (
                  <span>—</span>
                )}
              </div>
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
            </div>

            {/* Restaurant Box */}
            <div className="p-3.5 rounded-lg border bg-muted/20 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <UtensilsCrossed className="w-4 h-4 text-primary" />
                <span>المطعم والفرع</span>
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
            <div className="p-3.5 rounded-xl border border-border bg-card space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  <Bike className="w-4 h-4 text-primary" />
                  <span>كابتن التوصيل</span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 text-[11px] px-2 text-primary"
                  onClick={() => onOpenAssignDriver(order)}
                >
                  {order.driver ? "تغيير الكابتن" : "تعيين كابتن"}
                </Button>
              </div>

              {order.driver ? (
                <>
                  <div className="flex items-center justify-between">
                    <div className="font-semibold text-sm">{order.driver.full_name}</div>
                    <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                      قبل الطلب
                    </span>
                  </div>
                  <div dir="ltr" className="text-xs text-muted-foreground flex items-center gap-1 font-mono">
                    <Phone className="w-3 h-3 text-muted-foreground" />
                    <span>{order.driver.phone}</span>
                  </div>
                </>
              ) : (
                <div className="py-2 text-xs text-amber-600 dark:text-amber-400">
                  لا يوجد كابتن معيَّن بعد.
                </div>
              )}
            </div>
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
            <div className="p-3 rounded-lg border border-amber-500/20 bg-amber-500/5 text-xs text-amber-800 dark:text-amber-400">
              {order.restaurant_accepted_at
                ? `قبل المطعم في ${formatDate(order.restaurant_accepted_at)}، بانتظار كابتن`
                : "بانتظار رد المطعم"}
            </div>
          )}

          {/* Customer Note if exists */}
          {order.note && (
            <div className="p-3 rounded-lg border border-amber-500/20 bg-amber-500/5 text-xs flex items-start gap-2">
              <FileText className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-amber-800 dark:text-amber-400">
                  ملاحظة الزبون:{" "}
                </span>
                <span className="text-muted-foreground">{order.note}</span>
              </div>
            </div>
          )}

          {/* Order Items Table */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-primary" />
              <span>الأصناف المطلوبة ({order.items?.length || 0})</span>
            </h4>
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-muted text-muted-foreground border-b">
                  <tr>
                    <th className="py-2.5 px-3 text-start">الصنف</th>
                    <th className="py-2.5 px-3 text-center">الكمية</th>
                    <th className="py-2.5 px-3 text-end">سعر الوحدة</th>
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
                      <td className="py-2.5 px-3 text-end font-mono font-semibold">
                        {formatCurrency(item.total_price)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Financial Breakdown */}
          <div className="p-4 rounded-lg border bg-muted/10 space-y-2.5 text-xs">
            <h4 className="font-semibold text-sm flex items-center gap-1.5 pb-1 border-b">
              <DollarSign className="w-4 h-4 text-primary" />
              <span>تفصيل الحسابات المالية (وفق تسعير المنصة)</span>
            </h4>

            <div className="flex justify-between items-center text-muted-foreground">
              <span>مجموع الوجبات (Subtotal):</span>
              <span className="font-mono font-medium">{formatCurrency(order.subtotal_amount)}</span>
            </div>

            <div className="flex justify-between items-center text-muted-foreground">
              <span>
                رسوم التوصيل ({order.delivery_distance_km || 0} كم ×{" "}
                {formatCurrency(order.delivery_rate_per_km)} + الأساسي{" "}
                {formatCurrency(order.delivery_base_fee)}):
              </span>
              <span className="font-mono font-medium">
                +{formatCurrency(order.delivery_fee_amount)}
              </span>
            </div>

            {order.discount_amount > 0 && (
              <div className="flex justify-between items-center text-emerald-600 font-medium">
                <span className="flex items-center gap-1">
                  <Percent className="w-3.5 h-3.5" />
                  خصم الكوبون:
                </span>
                <span className="font-mono">-{formatCurrency(order.discount_amount)}</span>
              </div>
            )}

            <div className="flex justify-between items-center pt-2 border-t text-sm font-bold text-foreground">
              <span>المجموع النهائي المطلوب كاش (Total):</span>
              <span className="font-mono text-base text-primary">
                {formatCurrency(order.total_amount)}
              </span>
            </div>

            <div className="flex justify-between items-center pt-1 text-[11px] text-muted-foreground/80">
              <span>عمولة المنصة المقررة من المطعم:</span>
              <span className="font-mono">
                {formatCurrency(order.platform_commission_amount)}
              </span>
            </div>
          </div>

          {/* Driver Offers */}
          {offers.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <Bike className="w-4 h-4 text-primary" />
                <span>عروض الكباتن ({offers.length})</span>
              </h4>
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-muted text-muted-foreground border-b">
                    <tr>
                      <th className="py-2.5 px-3 text-start">الكابتن</th>
                      <th className="py-2.5 px-3 text-start">وقت العرض</th>
                      <th className="py-2.5 px-3 text-start">المهلة</th>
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
                            <span className="ms-1.5 text-[10px] px-1.5 py-0.5 rounded-full border border-primary/30 text-primary">
                              تعيين يدوي
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono">{formatDate(offer.offered_at)}</td>
                        <td className="py-2.5 px-3 font-mono">{formatDate(offer.expires_at)}</td>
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
              <span>الخط الزمني وسجل تتبع الحالات (Order Status Timeline)</span>
            </h4>

            <div className="relative border-s-2 border-primary/20 ms-3 space-y-4 ps-4 py-1">
              {(order.history || []).map((h) => (
                <div key={h.id} className="relative group">
                  <div className="absolute -start-[23px] top-1 w-3 h-3 rounded-full bg-primary ring-4 ring-background" />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={h.status} />
                      <span className="text-xs font-semibold text-foreground">
                        {h.changed_by_name || "النظام"}
                      </span>
                    </div>
                    <span className="text-[11px] text-muted-foreground font-mono">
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
          {isSuperAdmin && order.payment_status === "pending" && order.status === "delivered" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onConfirmPayment(order.id)}
              disabled={isConfirmingPayment}
              className="border-emerald-500 text-emerald-600 hover:bg-emerald-500/10"
            >
              <CheckCircle2 className="w-4 h-4 me-1.5" />
              {isConfirmingPayment ? "جارِ التحصيل..." : "تأكيد تحصيل النقد (Admin)"}
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenAssignDriver(order)}
          >
            <Bike className="w-4 h-4 me-1.5" />
            تعيين كابتن
          </Button>

          <Button
            size="sm"
            onClick={() => onOpenTransition(order)}
          >
            تغيير حالة الطلب
          </Button>

          <Button variant="secondary" size="sm" onClick={onClose}>
            إغلاق
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
