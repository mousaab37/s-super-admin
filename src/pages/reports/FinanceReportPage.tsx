import React from "react";
import { Link } from "react-router-dom";
import { Banknote, Percent, Truck, TrendingUp } from "lucide-react";
import { MetricCard } from "../../components/shared/MetricCard";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { AmountRow } from "../../features/finance/components/AmountRow";
import { usePlatformProfit } from "../../features/finance/hooks/useLedger";
import { ReportShell } from "../../features/reports/components/ReportShell";
import { useReportParams } from "../../features/reports/hooks/useReportParams";
import { formatCurrency, formatCurrencyExact } from "../../lib/utils";

const NOTE = "الأرقام من الخادم كما في صفحة المالية، وتشمل طلبات النظام المالي فقط.";

export const FinanceReportPage: React.FC = () => {
  const p = useReportParams<"default">(["default"], "default");
  const q = usePlatformProfit(p.range, p.complete);
  const report = q.data;

  return (
    <ReportShell
      title="التقرير المالي"
      note={NOTE}
      selection={p.selection}
      onSelectionChange={p.setSelection}
      complete={p.complete}
      isLoading={q.isLoading}
      isError={q.isError || (!q.isLoading && !report)}
      error={q.error}
      isFetching={q.isFetching}
      isEmpty={false}
      onRefetch={() => q.refetch()}
    >
      {report && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard title="المبيعات" value={formatCurrency(report.gmv)} icon={Banknote}>
              <p className="mt-2 text-xs tabular-nums text-muted-foreground">{report.delivered_orders} طلب مسلَّم</p>
            </MetricCard>
            <MetricCard title="عمولات المطاعم" value={formatCurrency(report.restaurant_commissions)} icon={Percent} />
            <MetricCard title="حصة المنصة من التوصيل" value={formatCurrency(report.delivery_commissions)} icon={Truck} />
            <MetricCard
              title="صافي الربح"
              value={formatCurrencyExact(report.net_profit)}
              valueClassName={report.net_profit < 0 ? "text-destructive" : report.net_profit > 0 ? "text-success" : "text-foreground"}
              icon={TrendingUp}
            />
          </div>

          <Card className="border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold">المستحقات الآن</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
              <AmountRow label="على المطاعم">{formatCurrencyExact(report.owed_by_restaurants)}</AmountRow>
              <AmountRow label="للمطاعم">{formatCurrencyExact(report.owed_to_restaurants)}</AmountRow>
              <AmountRow label="على الكباتن">{formatCurrencyExact(report.owed_by_drivers)}</AmountRow>
              <AmountRow label="للكباتن">{formatCurrencyExact(report.owed_to_drivers)}</AmountRow>
            </CardContent>
          </Card>

          <Card className="border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold">اليومي</CardTitle>
            </CardHeader>
            <CardContent>
              {report.daily.length === 0 ? (
                <div className="py-6 text-center text-muted-foreground text-xs">لا بيانات يومية في هذه الفترة.</div>
              ) : (
                <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>اليوم</TableHead>
                        <TableHead>العمولات</TableHead>
                        <TableHead>التكاليف</TableHead>
                        <TableHead>صافي الربح</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {report.daily.map((d) => (
                        <TableRow key={d.day}>
                          <TableCell dir="ltr" className="text-end">{d.day}</TableCell>
                          <TableCell className="tabular-nums">{formatCurrencyExact(d.commissions)}</TableCell>
                          <TableCell className="tabular-nums">{formatCurrencyExact(d.costs)}</TableCell>
                          <TableCell className="tabular-nums">{formatCurrencyExact(d.net_profit)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <Link to="/finance" className="inline-block text-sm text-primary hover:underline">
            التفاصيل الكاملة
          </Link>
        </div>
      )}
    </ReportShell>
  );
};
