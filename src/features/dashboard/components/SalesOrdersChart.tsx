import React, { useState, useMemo } from "react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../../../components/ui/card";
import { TrendingUp, ShoppingBag, DollarSign } from "lucide-react";
import { formatCurrency } from "../../../lib/utils";

import { useLiveOrders, useOrderArchive } from "../../orders/hooks/useOrders";
import type { Order } from "../../orders/types";

type TimeRange = "7d" | "30d" | "90d";

interface DailyDataPoint {
  date: string;
  dayLabel: string;
  sales: number;
  orders: number;
  commission: number;
}

// Aggregate actual orders points for 7, 30, and 90 days
function buildRealTrendData(orders: Order[], days: number): DailyDataPoint[] {
  const points: DailyDataPoint[] = [];
  const now = new Date();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];

    // Find orders on this date
    const dayOrders = orders.filter((o) => {
      const orderDate = new Date(o.created_at).toISOString().split("T")[0];
      return orderDate === dateStr;
    });

    const sales = dayOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0);
    const commission = dayOrders.reduce((sum, o) => sum + (o.platform_commission_amount || 0), 0);

    const dayName = d.toLocaleDateString("ar-SY", { weekday: "short", timeZone: "Asia/Damascus" });
    const formattedDate = d.toLocaleDateString("ar-SY", { month: "numeric", day: "numeric", timeZone: "Asia/Damascus" });

    points.push({
      date: formattedDate,
      dayLabel: days <= 14 ? `${dayName} ${formattedDate}` : formattedDate,
      sales: Math.round(sales * 100) / 100,
      orders: dayOrders.length,
      commission: Math.round(commission * 100) / 100,
    });
  }

  return points;
}

export const SalesOrdersChart: React.FC = () => {
  const [range, setRange] = useState<TimeRange>("7d");
  const [metricMode, setMetricMode] = useState<"sales" | "orders">("sales");

  const { data: liveOrders = [] } = useLiveOrders();
  const { data: archiveData } = useOrderArchive({
    page: 1,
    pageSize: 100,
    status: "all",
    paymentStatus: "all",
    restaurantId: "all",
  });
  const allOrders = useMemo(
    () => [...liveOrders, ...(archiveData?.data || [])],
    [liveOrders, archiveData]
  );

  const data = useMemo(() => {
    const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
    return buildRealTrendData(allOrders, days);
  }, [allOrders, range]);

  const summary = useMemo(() => {
    const totalSales = data.reduce((acc, p) => acc + p.sales, 0);
    const totalOrders = data.reduce((acc, p) => acc + p.orders, 0);
    const totalCommission = data.reduce((acc, p) => acc + p.commission, 0);
    const avgOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0;

    return {
      totalSales,
      totalOrders,
      totalCommission,
      avgOrderValue,
    };
  }, [data]);

  return (
    <Card className="border shadow-xs">
      <CardHeader className="pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-base font-semibold">
                تحليل المبيعات وحجم الطلبات اليومي
              </CardTitle>
            </div>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              متابعة نمو إجمالي مبيعات المنصة والعمولات على مدار الفترة الزمنية المحددة
            </CardDescription>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Metric Mode Toggle */}
            <div className="flex items-center rounded-lg border bg-muted/40 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMetricMode("sales")}
                className={`px-3 py-1 font-medium rounded-md transition-colors ${
                  metricMode === "sales"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                قيمة المبيعات (ل.س)
              </button>
              <button
                type="button"
                onClick={() => setMetricMode("orders")}
                className={`px-3 py-1 font-medium rounded-md transition-colors ${
                  metricMode === "orders"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                عدد الطلبات
              </button>
            </div>

            {/* Time Range Selector */}
            <div className="flex items-center rounded-lg border bg-muted/40 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setRange("7d")}
                className={`px-2.5 py-1 font-medium rounded-md transition-colors ${
                  range === "7d"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                7 أيام
              </button>
              <button
                type="button"
                onClick={() => setRange("30d")}
                className={`px-2.5 py-1 font-medium rounded-md transition-colors ${
                  range === "30d"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                30 يوم
              </button>
              <button
                type="button"
                onClick={() => setRange("90d")}
                className={`px-2.5 py-1 font-medium rounded-md transition-colors ${
                  range === "90d"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                90 يوم
              </button>
            </div>
          </div>
        </div>

        {/* Quick summary strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t mt-3 text-xs">
          <div>
            <span className="text-muted-foreground block text-[11px]">إجمالي المبيعات (GMV)</span>
            <span className="font-bold font-mono text-sm text-foreground">
              {formatCurrency(summary.totalSales)}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground block text-[11px]">إجمالي الطلبات المنفذة</span>
            <span className="font-bold font-mono text-sm text-foreground">
              {summary.totalOrders.toLocaleString("ar-SY")} طلب
            </span>
          </div>
          <div>
            <span className="text-muted-foreground block text-[11px]">عمولة المنصة المكتسبة</span>
            <span className="font-bold font-mono text-sm text-emerald-600 dark:text-emerald-400">
              {formatCurrency(summary.totalCommission)}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground block text-[11px]">متوسط قيمة السلة (AOV)</span>
            <span className="font-bold font-mono text-sm text-foreground">
              {formatCurrency(summary.avgOrderValue)}
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-2">
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {metricMode === "sales" ? (
              <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="commGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-muted/50" />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  className="text-[11px] fill-muted-foreground"
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  className="text-[11px] fill-muted-foreground"
                  tickFormatter={(val) => `${val}`}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const p = payload[0].payload as DailyDataPoint;
                      return (
                        <div className="rounded-lg border bg-background p-2.5 shadow-md text-xs space-y-1">
                          <p className="font-semibold text-foreground">{p.dayLabel}</p>
                          <div className="flex items-center justify-between gap-3 text-sky-600 dark:text-sky-400">
                            <span>المبيعات:</span>
                            <span className="font-mono font-bold">{formatCurrency(p.sales)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-3 text-emerald-600 dark:text-emerald-400">
                            <span>عمولة المنصة:</span>
                            <span className="font-mono font-bold">{formatCurrency(p.commission)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-3 text-muted-foreground">
                            <span>الطلبات:</span>
                            <span className="font-mono font-medium">{p.orders} طلب</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#0284c7"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#salesGrad)"
                  name="المبيعات"
                />
                <Area
                  type="monotone"
                  dataKey="commission"
                  stroke="#10b981"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  fillOpacity={1}
                  fill="url(#commGrad)"
                  name="العمولة"
                />
              </AreaChart>
            ) : (
              <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-muted/50" />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  className="text-[11px] fill-muted-foreground"
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  className="text-[11px] fill-muted-foreground"
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const p = payload[0].payload as DailyDataPoint;
                      return (
                        <div className="rounded-lg border bg-background p-2.5 shadow-md text-xs space-y-1">
                          <p className="font-semibold text-foreground">{p.dayLabel}</p>
                          <div className="flex items-center justify-between gap-3 text-foreground">
                            <span>عدد الطلبات:</span>
                            <span className="font-mono font-bold">{p.orders} طلب</span>
                          </div>
                          <div className="flex items-center justify-between gap-3 text-muted-foreground">
                            <span>قيمة مبيعات اليوم:</span>
                            <span className="font-mono">{formatCurrency(p.sales)}</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar dataKey="orders" fill="#0284c7" radius={[4, 4, 0, 0]} name="الطلبات" />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
};
