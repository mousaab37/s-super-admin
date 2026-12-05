import React from "react";
import { Link } from "react-router-dom";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import {
  Bike,
  DollarSign,
  RefreshCw,
  ShoppingBag,
  Store,
  TrendingUp,
  UtensilsCrossed,
  Users,
} from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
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
  <Card className="border">
    <CardHeader className="pb-3">
      <CardTitle className="text-base font-semibold">{title}</CardTitle>
    </CardHeader>
    <CardContent>
      {entries.length === 0 ? (
        <div className="py-8 text-center text-muted-foreground text-xs">
          لا طلبات مسلَّمة في هذه الفترة.
        </div>
      ) : (
        <ol className="divide-y text-sm">
          {entries.map((entry, index) => (
            <li key={entry.id} className="py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-muted-foreground font-mono w-5 shrink-0">{index + 1}</span>
                <Link
                  to={`${linkBase}?search=${encodeURIComponent(entry.name)}`}
                  className="truncate font-medium hover:underline"
                >
                  {entry.name}
                </Link>
              </div>
              <span className="text-xs text-muted-foreground shrink-0">{entry.delivered} طلب مسلَّم</span>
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
  const pieData = finance
    ? [
        { name: "عمولات المطاعم", value: finance.restaurantCommissions, color: "var(--color-primary)" },
        { name: "حصة المنصة من التوصيل", value: finance.deliveryCommissions, color: "var(--color-success)" },
      ]
    : [];
  const hasProfit = pieData.some((p) => p.value !== 0);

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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <MetricCard title="الطلبات" value={data.totals.orders} icon={ShoppingBag}>
              <p className="text-xs text-muted-foreground">في الفترة المختارة</p>
            </MetricCard>
            <MetricCard title="المطاعم" value={data.totals.restaurants} icon={Store}>
              <p className="text-xs text-muted-foreground">
                نشط: {data.totals.activeRestaurants} · الإجمالي الحالي
              </p>
            </MetricCard>
            <MetricCard title="الكباتن" value={data.totals.drivers} icon={Bike}>
              <p className="text-xs text-muted-foreground">
                نشط: {data.totals.activeDrivers} · الإجمالي الحالي
              </p>
            </MetricCard>
            <MetricCard title="الأصناف" value={data.totals.menuItems} icon={UtensilsCrossed}>
              <p className="text-xs text-muted-foreground">الإجمالي الحالي</p>
            </MetricCard>
            <MetricCard title="الزبائن" value={data.totals.customers} icon={Users}>
              <p className="text-xs text-muted-foreground">
                جدد في الفترة: {data.totals.newCustomers}
              </p>
            </MetricCard>
          </div>

          {finance && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <MetricCard title="المبيعات" value={formatCurrency(finance.sales)} icon={DollarSign}>
                <p className="text-xs text-muted-foreground">ما دفعه الزبائن للطلبات المسلَّمة</p>
              </MetricCard>
              <MetricCard
                title="صافي الأرباح"
                value={formatCurrency(finance.netProfit)}
                valueClassName={finance.netProfit < 0 ? "text-warning" : undefined}
                icon={TrendingUp}
              >
                <p className="text-xs text-muted-foreground">
                  صافي ربح المنصة، كما في صفحة المالية.{" "}
                  <Link to="/finance" className="text-primary hover:underline">
                    التفاصيل
                  </Link>
                </p>
              </MetricCard>
              <Card className="border">
                <CardHeader className="pb-1">
                  <CardTitle className="text-base font-semibold">مصادر الربح</CardTitle>
                  <CardDescription className="text-xs">عمولات المطاعم وحصة المنصة من التوصيل</CardDescription>
                </CardHeader>
                <CardContent>
                  {!hasProfit ? (
                    <div className="py-8 text-center text-muted-foreground text-xs">
                      لا أرباح في هذه الفترة.
                    </div>
                  ) : (
                    <div className="flex items-center gap-4">
                      <div className="h-32 w-32 shrink-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={pieData}
                              dataKey="value"
                              nameKey="name"
                              innerRadius={30}
                              outerRadius={60}
                              stroke="none"
                            >
                              {pieData.map((p) => (
                                <Cell key={p.name} fill={p.color} />
                              ))}
                            </Pie>
                            <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <ul className="space-y-2 text-xs min-w-0">
                        {pieData.map((p) => (
                          <li key={p.name} className="flex items-start gap-2">
                            <span
                              className="mt-1 h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: p.color }}
                            />
                            <span>
                              <span className="block text-muted-foreground">{p.name}</span>
                              <span className="font-mono font-semibold text-foreground">
                                {formatCurrency(p.value)}
                              </span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          <Card className="border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold">الطلبات حسب الحالة</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {STATUS_KEYS.map((status) => (
                  <div key={status} className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">{ORDER_STATUS_LABELS_AR[status]}</p>
                    <p className="text-xl font-bold font-mono mt-1">{data.statusCounts[status] ?? 0}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <TopList title="أفضل المطاعم" entries={data.topRestaurants} linkBase="/restaurants" />
            <TopList title="أفضل الكباتن" entries={data.topDrivers} linkBase="/drivers" />
          </div>
        </>
      )}
    </div>
  );
};
