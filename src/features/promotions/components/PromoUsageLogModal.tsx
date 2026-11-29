import React, { useState, useEffect } from "react";
import {
  FileText,
  Clock,
  RotateCcw,
  CheckCircle2,
  Coins,
  RefreshCw,
  ShoppingBag,
  ExternalLink,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "../../../components/ui/dialog";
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
  source: "COUPON" | "OFFER";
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

  useEffect(() => {
    if (isOpen && targetId) {
      loadLogs();
    }
  }, [isOpen, targetId]);

  const loadLogs = async () => {
    setIsLoading(true);
    try {
      const res = await promotionsApi.getOrderDiscounts({
        source,
        id: targetId,
      });
      setLogs(res.data || []);
    } catch (err) {
      console.warn("Failed to load discount usage logs:", err);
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
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold flex items-center gap-2">
                  <span>سجل الاستخدام والتدقيق المالي</span>
                  <Badge variant="outline" className="font-mono text-xs px-2 py-0.5 bg-primary/5 text-primary border-primary/20">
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
            <span className="text-[11px] text-muted-foreground">الاستخدامات الفعلية</span>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-lg font-bold text-foreground font-mono">{usedCount}</span>
              {totalRedemptionLimit && (
                <span className="text-xs text-muted-foreground font-mono">/ {totalRedemptionLimit}</span>
              )}
            </div>
          </Card>

          <Card className="p-3 bg-muted/20 border-border/60">
            <span className="text-[11px] text-muted-foreground">الخصومات الممنوحة</span>
            <div className="mt-1 text-base font-bold text-emerald-600 dark:text-emerald-400 font-mono">
              {formatCurrency(spentAmount)}
            </div>
          </Card>

          <Card className="p-3 bg-muted/20 border-border/60">
            <span className="text-[11px] text-muted-foreground">الميزانية المرصودة</span>
            <div className="mt-1 text-base font-bold text-foreground font-mono">
              {budgetAmount != null ? formatCurrency(budgetAmount) : "غير محددة"}
            </div>
          </Card>

          <Card className="p-3 bg-muted/20 border-border/60">
            <span className="text-[11px] text-muted-foreground">الميزانية المتبقية</span>
            <div className="mt-1 text-base font-bold text-sky-600 dark:text-sky-400 font-mono">
              {remainingBudget != null ? formatCurrency(remainingBudget) : "متاحة"}
            </div>
          </Card>
        </div>

        {/* Audit Log Table */}
        <div className="space-y-2 pt-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-foreground">
              سجل الطلبات المستفيدة ({logs.length})
            </span>
            <span className="text-muted-foreground text-[11px]">
              القيود غير قابلة للحذف • المعكوسات تظهر بعلامة "مسترد"
            </span>
          </div>

          <div className="border rounded-xl overflow-hidden bg-background">
            <div className="max-h-[360px] overflow-y-auto">
              {isLoading ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                  <RefreshCw className="w-5 h-5 animate-spin text-primary" />
                  <span className="text-xs">جارٍ قراءة سجل الخصومات...</span>
                </div>
              ) : logs.length === 0 ? (
                <div className="py-10 text-center text-muted-foreground space-y-1">
                  <ShoppingBag className="w-8 h-8 mx-auto text-muted-foreground/40 mb-1" />
                  <p className="text-xs font-medium">لم يتم تسجيل أي استخدام فعلي حتى الآن</p>
                  <p className="text-[11px]">
                    عندما يطبق العملاء هذا {source === "COUPON" ? "الكوبون" : "العرض"} في طلباتهم، ستظهر العمليات هنا فوراً.
                  </p>
                </div>
              ) : (
                <table className="w-full text-xs text-right">
                  <thead className="bg-muted/50 text-muted-foreground font-medium border-b sticky top-0">
                    <tr>
                      <th className="py-2.5 px-3">رقم الطلب</th>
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
                            isReversed ? "opacity-60 bg-rose-500/[0.02]" : ""
                          }`}
                        >
                          <td className="py-2.5 px-3 font-mono font-semibold text-foreground">
                            #{record.orderNumber}
                          </td>
                          <td className="py-2.5 px-3 text-muted-foreground">
                            {record.restaurantName || "مطعم مسجل"}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-foreground">
                            {formatCurrency(record.discountAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-muted-foreground text-[11px]">
                            {formatDate(record.createdAt)}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {isReversed ? (
                              <Badge
                                variant="outline"
                                className="bg-rose-500/10 text-rose-600 border-rose-500/20 text-[10px] gap-1 px-1.5 py-0.5"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>مسترد (ملغى)</span>
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px] gap-1 px-1.5 py-0.5"
                              >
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
