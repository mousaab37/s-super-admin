import { AmountRow } from "./AmountRow";
import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../../../components/ui/card";
import { formatCurrencyExact } from "../../../lib/utils";
import type { PlatformProfitReport } from "../types";

interface ProfitBreakdownCardProps {
  report: PlatformProfitReport;
}

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div>
    <h4 className="mb-1 text-xs font-medium text-muted-foreground">{title}</h4>
    <div className="divide-y divide-border">{children}</div>
  </div>
);

export const ProfitBreakdownCard: React.FC<ProfitBreakdownCardProps> = ({ report }) => (
  <Card className="border bg-card">
    <CardHeader className="border-b border-border pb-3">
      <CardTitle className="text-sm font-semibold">تفصيل الربح</CardTitle>
    </CardHeader>
    <CardContent className="space-y-4 p-4">
      <Section title="الإيرادات">
        <AmountRow label="عمولات المطاعم">{formatCurrencyExact(report.restaurant_commissions)}</AmountRow>
        <AmountRow label="حصة المنصة من التوصيل">{formatCurrencyExact(report.delivery_commissions)}</AmountRow>
      </Section>
      <Section title="التكاليف">
        <AmountRow label="خصومات المنصة (عروض وكوبونات)">{formatCurrencyExact(report.platform_discount_costs)}</AmountRow>
        <AmountRow label="التوصيل المجاني">{formatCurrencyExact(report.free_delivery_costs)}</AmountRow>
        <AmountRow label="خسائر رفض الاستلام">{formatCurrencyExact(report.refusal_losses)}</AmountRow>
      </Section>
      <Section title="القيود اليدوية والتقريب">
        <AmountRow label="أثر القيود اليدوية على المنصة">{formatCurrencyExact(report.adjustments_net)}</AmountRow>
        <AmountRow label="فروق التقريب المشطوبة">{formatCurrencyExact(report.rounding_net)}</AmountRow>
      </Section>
      <div className="border-t border-border pt-2">
        <AmountRow label="الصافي" strong>{formatCurrencyExact(report.net_profit)}</AmountRow>
      </div>
      <p className="text-xs tabular-nums text-muted-foreground">
        أجرة كباتن على المطاعم: {formatCurrencyExact(report.restaurant_cancel_charges)} (صافيها صفر على المنصة)
      </p>
    </CardContent>
  </Card>
);
