import React from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../../../components/ui/card";
import { Coins, CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { formatCurrency } from "../../../lib/utils";

interface CashCollectionSummaryProps {
  collectedAmount: number;
  pendingAmount: number;
  collectedCount: number;
  pendingCount: number;
}

export const CashCollectionSummary: React.FC<CashCollectionSummaryProps> = ({
  collectedAmount,
  pendingAmount,
  collectedCount,
  pendingCount,
}) => {
  const totalCash = collectedAmount + pendingAmount;
  const collectionRate = totalCash > 0 ? (collectedAmount / totalCash) * 100 : 0;

  return (
    <Card className="border shadow-xs">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold">
              متابعة التحصيل النقدي (الدفع عند الاستلام)
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              مراقبة مبالغ الكاش المستلمة عبر الكباتن والمبالغ الجاري تسويتها
            </CardDescription>
          </div>
          <div className="text-amber-500 dark:text-amber-400 flex items-center justify-center">
            <Coins className="w-5 h-5" />
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-1">
        {/* Progress Bar */}
        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-muted-foreground">نسبة التحصيل المؤكد:</span>
            <span className="font-mono font-bold text-foreground">
              {collectionRate.toFixed(1)}%
            </span>
          </div>
          <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(0, collectionRate))}%` }}
            />
          </div>
        </div>

        {/* Breakdown cards */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-lg border border-border bg-card">
            <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>مبالغ تم تحصيلها</span>
            </div>
            <p className="text-lg font-bold font-mono text-foreground mt-1">
              {formatCurrency(collectedAmount)}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5 font-mono">
              {collectedCount} طلب مكتمل التسوية
            </p>
          </div>

          <div className="p-3 rounded-lg border border-border bg-card">
            <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-medium">
              <Clock className="w-3.5 h-3.5" />
              <span>قيد التحصيل والتسليم</span>
            </div>
            <p className="text-lg font-bold font-mono text-foreground mt-1">
              {formatCurrency(pendingAmount)}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5 font-mono">
              {pendingCount} طلب قيد التوصيل/التسليم
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs pt-2 border-t text-muted-foreground">
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-primary" />
            <span>إجمالي المبالغ النقدية المتداولة:</span>
          </span>
          <span className="font-mono font-bold text-foreground">
            {formatCurrency(totalCash)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
};
