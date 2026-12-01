import React from "react";
import { Banknote, HandCoins, TrendingUp, Wallet } from "lucide-react";
import { MetricCard } from "../../../components/shared/MetricCard";
import { formatCurrency, formatCurrencyExact } from "../../../lib/utils";
import type { PlatformProfitReport } from "../types";

interface PlatformProfitCardsProps {
  report: PlatformProfitReport;
}

const OwedLine: React.FC<{ label: string; amount: number }> = ({ label, amount }) => (
  <div className="mt-1 flex items-center justify-between gap-3 text-sm">
    <span className="text-muted-foreground">{label}</span>
    <span className="font-semibold tabular-nums text-foreground">{formatCurrencyExact(amount)}</span>
  </div>
);

/** أرقام الفترة كما أرسلها السيرفر؛ لا جمع ولا طرح هنا. */
export const PlatformProfitCards: React.FC<PlatformProfitCardsProps> = ({ report }) => (
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
    <MetricCard
      title="صافي ربح المنصة"
      value={formatCurrencyExact(report.net_profit)}
      valueClassName={report.net_profit < 0 ? "text-destructive" : "text-success"}
      icon={TrendingUp}
    />
    <MetricCard title="مبيعات الطلبات المسلَّمة" value={formatCurrency(report.gmv)} icon={Banknote}>
      <p className="mt-2 text-xs tabular-nums text-muted-foreground">{report.delivered_orders} طلب</p>
    </MetricCard>
    <MetricCard title="مستحق للمنصة الآن" icon={Wallet}>
      <OwedLine label="على المطاعم" amount={report.owed_by_restaurants} />
      <OwedLine label="على الكباتن" amount={report.owed_by_drivers} />
    </MetricCard>
    <MetricCard title="مستحق على المنصة الآن" icon={HandCoins}>
      <OwedLine label="للمطاعم" amount={report.owed_to_restaurants} />
      <OwedLine label="للكباتن" amount={report.owed_to_drivers} />
    </MetricCard>
  </div>
);
