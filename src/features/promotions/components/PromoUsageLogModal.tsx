import React, { useState, useEffect } from "react";
import {
  FileText,
  RotateCcw,
  CheckCircle2,
  RefreshCw,
  ShoppingBag,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "../../../components/ui/dialog";
import { LoadError } from "../../../components/shared/LoadError";
import { Badge } from "../../../components/ui/badge";
import { Card } from "../../../components/ui/card";
import { formatCurrency, formatDate } from "../../../lib/utils";
import { promotionsApi } from "../api/promotionsApi";
import type { OrderDiscountRecord } from "../../../types";

interface PromoUsageLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  codeOrLabel: string;
  source: OrderDiscountRecord["source"];
  targetId: string;
  usedCount: number;
  spentAmount: number;
  budgetAmount?: number | null;
  totalRedemptionLimit?: number | null;
}

export const PromoUsageLogModal: React.FC<PromoUsageLogModalProps> = ({
  isOpen,
  onClose,
  title,
  codeOrLabel,
  source,
  targetId,
  usedCount,
  spentAmount,
  budgetAmount,
  totalRedemptionLimit,
}) => {
  const [logs, setLogs] = useState<OrderDiscountRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (isOpen && targetId) {
      loadLogs();
    }
  }, [isOpen, targetId]);

  const loadLogs = async () => {
    setIsLoading(true);
    setLoadError(false);
    try {
      const res = await promotionsApi.getOrderDiscounts({
        source,
        id: targetId,
      });
      if (res.error) throw res.error;
      setLogs(res.data || []);
    } catch (err) {
      console.warn("Failed to load discount usage logs:", err);
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  };

  const remainingBudget =
    budgetAmount != null ? Math.max(0, budgetAmount - spentAmount) : null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between gap-4 pe-8">
            <div className="flex items-center gap-2.5">
              <div className="text-primary flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold flex items-center gap-2">
                  <span>سجل الاستخدام والتدقيق المالي</span>
                  <Badge variant="default" className="font-mono">
                    {codeOrLabel}
                  </Badge>
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  {title} • بيانات التوزيع المحسوبة في جدول public.order_discounts
                </DialogDescription>
              </div>
            </div>
            <button
              onClick={loadLogs}
              disabled={isLoading}
              className="p-1.5 rounded-lg border border-border/60 hover:bg-muted text-muted-foreground transition-colors"
              title="تحديث السجل"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </DialogHeader>

        {/* Financial KPI Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-1">
          <Card className="p-3 bg-muted/20 border-border/60">
            <span className="text-xs text-muted-foreground">الاستخدامات الفعلية</span>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-lg font-bold text-foreground font-mono">{usedCount}</span>
              {totalRedemptionLimit && (
                <span className="text-xs text-muted-foreground font-mono">/ {totalRedemptionLimit}</span>
              )}
            </div>
          </Card>

          <Card className="p-3 bg-muted/20 border-border/60">
            <span className="text-xs text-muted-foreground">الخصومات الممنوحة</span>
            <div className="mt-1 text-base font-bold text-success-strong font-mono">
              {formatCurrency(spentAmount)}
            </div>
          </Card>

          <Card className="p-3 bg-muted/20 border-border/60">
            <span className="text-xs text-muted-foreground">الميزانية المرصودة</span>
            <div className="mt-1 text-base font-bold text-foreground font-mono">
              {budgetAmount != null ? formatCurrency(budgetAmount) : "غير محددة"}
            </div>
          </Card>

          <Card className="p-3 bg-muted/20 border-border/60">
            <span className="text-xs text-muted-foreground">الميزانية المتبقية</span>
            <div className="mt-1 text-base font-bold text-info font-mono">
              {remainingBudget != null ? formatCurrency(remainingBudget) : "متاحة"}
            </div>
          </Card>
        </div>

        {/* Audit Log Table */}
        <div className="space-y-2 pt-2 min-w-0">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-foreground">
              سجل الطلبات المستفيدة ({logs.length})
            </span>
            <span className="text-muted-foreground text-xs">
              القيود غير قابلة للحذف • المعكوسات تظهر بعلامة "مسترد"
            </span>
          </div>

          {loadError && <LoadError onRetry={loadLogs} />}

          <div className="border rounded-lg overflow-hidden bg-background">
            <div className="max-h-[360px] overflow-y-auto">
              {isLoading ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                  <RefreshCw className="w-5 h-5 animate-spin text-primary" />
                  <span className="text-xs">جارٍ قراءة سجل الخصومات...</span>
                </div>
              ) : loadError && logs.length === 0 ? null : logs.length === 0 ? (
                <div className="py-10 text-center text-muted-foreground space-y-1">
                  <ShoppingBag className="w-8 h-8 mx-auto text-muted-foreground/40 mb-1" />
                  <p className="text-xs font-medium">لم يتم تسجيل أي استخدام فعلي حتى الآن</p>
                  <p className="text-xs">
                    عندما يطبق العملاء هذا {source === "COUPON" ? "الكوبون" : "العرض"} في طلباتهم، ستظهر العمليات هنا فوراً.
                  </p>
                </div>
              ) : (
                <table className="w-full text-sm text-right">
                  <thead className="text-xs bg-muted/50 text-muted-foreground font-medium border-b sticky top-0">
                    <tr>
                      <th className="py-2.5 px-3">رقم الطلب</th>
                      <th className="py-2.5 px-3">الزبون</th>
                      <th className="py-2.5 px-3">المطعم</th>
                      <th className="py-2.5 px-3">مبلغ الخصم</th>
                      <th className="py-2.5 px-3">تاريخ التطبيق</th>
                      <th className="py-2.5 px-3 text-center">حالة القيد</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {logs.map((record) => {
                      const isReversed = Boolean(record.reversedAt);
                      return (
                        <tr
                          key={record.id}
                          className={`hover:bg-muted/30 transition-colors ${
                            isReversed ? "opacity-60 bg-destructive/[0.02]" : ""
                          }`}
                        >
                          <td className="py-2.5 px-3 font-mono font-semibold text-foreground">
                            #{record.orderNumber}
                          </td>
                          <td className="py-2.5 px-3 text-foreground">
                            {record.customerName || record.customerPhone ? (
                              <>
                                <div>{record.customerName || "—"}</div>
                                {record.customerPhone && (
                                  <div dir="ltr" className="text-xs text-muted-foreground font-mono text-right">
                                    {record.customerPhone}
                                  </div>
                                )}
                              </>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-muted-foreground">
                            {record.restaurantName || "مطعم مسجل"}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-foreground">
                            {formatCurrency(record.discountAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-muted-foreground text-xs">
                            {formatDate(record.createdAt)}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {isReversed ? (
                              <Badge variant="destructive" className="gap-1">
                                <RotateCcw className="w-3 h-3" />
                                <span>مسترد (ملغى)</span>
                              </Badge>
                            ) : (
                              <Badge variant="success" className="gap-1">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>مطبق فعلياً</span>
                              </Badge>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
