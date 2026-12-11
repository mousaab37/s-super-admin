import React from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { MetricCard } from "../components/shared/MetricCard";
import { ProfitRangeFilter } from "../features/finance/components/ProfitRangeFilter";
import {
  isRangeComplete,
  resolveProfitRange,
  type RangeSelection,
} from "../features/finance/profitRange";
import { useDashboard, type DashboardTopEntry } from "../features/dashboard/api/dashboardApi";
import { ORDER_STATUS_LABELS_AR } from "../features/orders/statusLabels";
import { formatCurrency } from "../lib/utils";

const TODAY_SELECTION: RangeSelection = { preset: "today", customFrom: "", customTo: "" };
const STATUS_KEYS = Object.keys(ORDER_STATUS_LABELS_AR) as Array<keyof typeof ORDER_STATUS_LABELS_AR>;

const TopList: React.FC<{
  title: string;
  entries: DashboardTopEntry[];
  linkBase: string;
}> = ({ title, entries, linkBase }) => (
  <Card>
    <CardHeader className="pb-2">
      <CardTitle>{title}</CardTitle>
    </CardHeader>
    <CardContent className="pt-0">
      {entries.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">لا طلبات مسلَّمة في هذه الفترة.</p>
      ) : (
        <ol className="divide-y divide-border/70 text-sm">
          {entries.map((entry) => (
            <li key={entry.id} className="flex items-center justify-between gap-3 py-2.5">
              <Link
                to={`${linkBase}?search=${encodeURIComponent(entry.name)}`}
                className="min-w-0 truncate font-medium hover:text-primary"
              >
                {entry.name}
              </Link>
              <span className="shrink-0 tabular-nums text-muted-foreground" title="طلبات مسلَّمة">
                {entry.delivered}
              </span>
            </li>
          ))}
        </ol>
      )}
    </CardContent>
  </Card>
);

export const Dashboard: React.FC = () => {
  const [selection, setSelection] = React.useState<RangeSelection>(TODAY_SELECTION);
  const complete = isRangeComplete(selection);
  const range = React.useMemo(() => resolveProfitRange(selection), [selection]);
  const { data, isLoading, isError, error, refetch, isFetching } = useDashboard(range, complete);

  const finance = data?.finance ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="لوحة المعلومات"
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching || !complete}
            className="gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </Button>
        }
      />

      <ProfitRangeFilter value={selection} onChange={setSelection} />

      {!complete ? (
        <div className="py-12 text-center text-muted-foreground text-sm">اختر التاريخين.</div>
      ) : isLoading ? (
        <div className="py-12 text-center text-muted-foreground text-sm">جارٍ التحميل...</div>
      ) : isError || !data ? (
        <div className="py-12 text-center space-y-3">
          <p className="text-sm text-destructive">
            {error instanceof Error ? error.message : "تعذّر تحميل لوحة المعلومات"}
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            إعادة المحاولة
          </Button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <MetricCard title="الطلبات" value={data.totals.orders} />
            {finance && <MetricCard title="المبيعات" value={formatCurrency(finance.sales)} />}
            {finance && (
              <MetricCard
                title="صافي الأرباح"
                value={formatCurrency(finance.netProfit)}
                valueClassName={finance.netProfit < 0 ? "text-destructive" : undefined}
              >
                <Link to="/finance" className="mt-1 inline-block text-sm text-primary hover:underline">
                  التفاصيل
                </Link>
              </MetricCard>
            )}
          </div>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle>الطلبات حسب الحالة</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">
                {STATUS_KEYS.map((status) => (
                  <div key={status} className="flex items-baseline justify-between gap-3 border-b border-border/70 pb-2">
                    <dt className="text-sm text-muted-foreground">{ORDER_STATUS_LABELS_AR[status]}</dt>
                    <dd className="text-base font-semibold tabular-nums">{data.statusCounts[status] ?? 0}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <TopList title="أفضل المطاعم" entries={data.topRestaurants} linkBase="/restaurants" />
            <TopList title="أفضل الكباتن" entries={data.topDrivers} linkBase="/drivers" />
          </div>

          <p className="text-sm text-muted-foreground">
            المطاعم {data.totals.restaurants} · الكباتن {data.totals.drivers} · الأصناف {data.totals.menuItems} · الزبائن {data.totals.customers}
          </p>
        </>
      )}
    </div>
  );
};
