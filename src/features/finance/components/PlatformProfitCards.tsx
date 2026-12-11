import { AmountRow } from "./AmountRow";
import React from "react";
import { MetricCard } from "../../../components/shared/MetricCard";
import { formatCurrency, formatCurrencyExact } from "../../../lib/utils";
import type { PlatformProfitReport } from "../types";

interface PlatformProfitCardsProps {
  report: PlatformProfitReport;
}

/** أرقام الفترة كما أرسلها السيرفر؛ لا جمع ولا طرح هنا. */
export const PlatformProfitCards: React.FC<PlatformProfitCardsProps> = ({ report }) => (
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
    <MetricCard
      title="صافي ربح المنصة"
      value={formatCurrencyExact(report.net_profit)}
      valueClassName={report.net_profit < 0 ? "text-destructive" : report.net_profit > 0 ? "text-success-strong" : "text-foreground"}
    />
    <MetricCard title="مبيعات الطلبات المسلَّمة" value={formatCurrency(report.gmv)}>
      <p className="mt-2 text-xs tabular-nums text-muted-foreground">{report.delivered_orders} طلب</p>
    </MetricCard>
    <MetricCard title="مستحق للمنصة الآن">
      <AmountRow label="على المطاعم" className="py-0.5">{formatCurrencyExact(report.owed_by_restaurants)}</AmountRow>
      <AmountRow label="على الكباتن" className="py-0.5">{formatCurrencyExact(report.owed_by_drivers)}</AmountRow>
    </MetricCard>
    <MetricCard title="مستحق على المنصة الآن">
      <AmountRow label="للمطاعم" className="py-0.5">{formatCurrencyExact(report.owed_to_restaurants)}</AmountRow>
      <AmountRow label="للكباتن" className="py-0.5">{formatCurrencyExact(report.owed_to_drivers)}</AmountRow>
    </MetricCard>
  </div>
);
