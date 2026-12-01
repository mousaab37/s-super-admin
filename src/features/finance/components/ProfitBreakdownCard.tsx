import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../../../components/ui/card";
import { cn, formatCurrencyExact } from "../../../lib/utils";
import type { PlatformProfitReport } from "../types";

interface ProfitBreakdownCardProps {
  report: PlatformProfitReport;
}

const Line: React.FC<{ label: string; amount: number; strong?: boolean }> = ({ label, amount, strong }) => (
  <div className="flex items-center justify-between gap-3 py-1.5 text-sm">
    <span className={cn(strong ? "font-semibold text-foreground" : "text-muted-foreground")}>{label}</span>
    <span className={cn("tabular-nums text-foreground", strong && "font-semibold")}>
      {formatCurrencyExact(amount)}
    </span>
  </div>
);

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
        <Line label="عمولات المطاعم" amount={report.restaurant_commissions} />
        <Line label="حصة المنصة من التوصيل" amount={report.delivery_commissions} />
      </Section>
      <Section title="التكاليف">
        <Line label="خصومات المنصة (عروض وكوبونات)" amount={report.platform_discount_costs} />
        <Line label="التوصيل المجاني" amount={report.free_delivery_costs} />
        <Line label="خسائر رفض الاستلام" amount={report.refusal_losses} />
      </Section>
      <Section title="القيود اليدوية">
        <Line label="أثر القيود اليدوية على المنصة" amount={report.adjustments_net} />
      </Section>
      <div className="border-t border-border pt-2">
        <Line label="الصافي" amount={report.net_profit} strong />
      </div>
      <p className="text-xs tabular-nums text-muted-foreground">
        أجرة كباتن على المطاعم: {formatCurrencyExact(report.restaurant_cancel_charges)} (صافيها صفر على المنصة)
      </p>
    </CardContent>
  </Card>
);
