import React from "react";
import { useTranslation } from "react-i18next";
import {
  DollarSign,
  TrendingUp,
  Clock,
  CheckCircle2,
  XCircle,
  Coins,
  ArrowUpRight,
  Sparkles,
  RefreshCw,
  Plus,
  Store,
} from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { Button } from "../components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../components/ui/card";
import { MetricCard } from "../components/shared/MetricCard";
import { SalesOrdersChart } from "../features/dashboard/components/SalesOrdersChart";
import { TopRestaurantsWidget } from "../features/dashboard/components/TopRestaurantsWidget";
import { TopMenuItemsWidget } from "../features/dashboard/components/TopMenuItemsWidget";
import { CashCollectionSummary } from "../features/dashboard/components/CashCollectionSummary";
import { useLiveOrders, useOrderArchive } from "../features/orders/hooks/useOrders";
import { formatCurrency, formatTime } from "../lib/utils";
import { StatusBadge } from "../components/shared/StatusBadge";
import { toast } from "sonner";

export const Dashboard: React.FC = () => {
  const { t } = useTranslation();

  const { data: liveOrders = [], refetch, isFetching } = useLiveOrders();
  const { data: archiveData } = useOrderArchive({
    page: 1,
    pageSize: 100,
    status: "all",
    paymentStatus: "all",
    restaurantId: "all",
  });
  const archiveOrders = archiveData?.data || [];
  const allOrders = React.useMemo(() => [...liveOrders, ...archiveOrders], [liveOrders, archiveOrders]);

  // Compute live / dashboard stats strictly from real Supabase orders
  const stats = React.useMemo(() => {
    const activeCount = liveOrders.length;
    const deliveredCount = allOrders.filter((o) => o.status === "delivered").length;
    const cancelledCount = allOrders.filter(
      (o) => o.status === "cancelled" || o.status === "rejected" || o.status === "no_driver_found"
    ).length;
    const todayOrdersCount = allOrders.length;

    const totalSalesToday = allOrders.reduce(
      (sum, o) => sum + (o.subtotal_amount || 0),
      0
    );

    const totalCommissionToday = allOrders.reduce(
      (sum, o) => sum + (o.platform_commission_amount || 0),
      0
    );

    // Cash collection tracking
    const collectedCash = allOrders.reduce(
      (sum, o) => (o.payment_status === "collected" ? sum + (o.total_amount || 0) : sum),
      0
    );
    const pendingCash = allOrders.reduce(
      (sum, o) => (o.payment_status === "pending" ? sum + (o.total_amount || 0) : sum),
      0
    );
    const collectedCount = allOrders.filter((o) => o.payment_status === "collected").length;
    const pendingCount = allOrders.filter((o) => o.payment_status === "pending").length;

    return {
      todayOrdersCount,
      activeCount,
      deliveredCount,
      cancelledCount,
      totalSalesToday,
      totalCommissionToday,
      collectedCash,
      pendingCash,
      collectedCount,
      pendingCount,
    };
  }, [liveOrders, allOrders]);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <PageHeader
        title="لوحة العمليات والتحليلات المباشرة"
        subtitle="نظرة شاملة فورية على أداء المنصة، تدفق الطلبات، العمولات ومؤشرات التحصيل النقدي في سوريا."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              refetch();
              toast.success("تم تحديث المؤشرات والبيانات المباشرة.");
            }}
            disabled={isFetching}
            className="gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
            <span>تحديث البيانات</span>
          </Button>
        }
      />

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Total Sales */}
        <MetricCard
          title="إجمالي مبيعات اليوم (GMV)"
          value={formatCurrency(stats.totalSalesToday)}
          icon={DollarSign}
          trend={{
            value: `${stats.todayOrdersCount} طلب`,
            isPositive: stats.totalSalesToday > 0,
            label: "مبيعات حقيقية مباشرة",
          }}
        />

        {/* Metric 2: Platform Commission */}
        <MetricCard
          title="عمولة المنصة المكتسبة"
          value={formatCurrency(stats.totalCommissionToday)}
          icon={TrendingUp}
          trend={{
            value: "مباشر",
            isPositive: stats.totalCommissionToday > 0,
            label: "نسبة عمولة المطاعم",
          }}
        />

        {/* Metric 3: Active Orders */}
        <MetricCard
          title="الطلبات النشطة حالياً"
          value={stats.activeCount}
          icon={Clock}
          trend={{
            value: `${stats.todayOrdersCount} طلب`,
            isPositive: true,
            label: "إجمالي طلبات اليوم",
          }}
        />

        {/* Metric 4: Delivered vs Cancelled */}
        <MetricCard
          title="الطلبات المسلمة اليوم"
          value={stats.deliveredCount}
          icon={CheckCircle2}
          trend={{
            value: `${stats.todayOrdersCount > 0 ? Math.round((stats.deliveredCount / stats.todayOrdersCount) * 100) : 0}%`,
            isPositive: stats.deliveredCount >= stats.cancelledCount,
            label: "معدل الإنجاز",
          }}
        />
      </div>

      {/* Recharts Analytics: Trends over 7 / 30 / 90 days */}
      <SalesOrdersChart />

      {/* Cash Collection & Quick Live Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cash collection tracker */}
        <div className="lg:col-span-1">
          <CashCollectionSummary
            collectedAmount={stats.collectedCash}
            pendingAmount={stats.pendingCash}
            collectedCount={stats.collectedCount}
            pendingCount={stats.pendingCount}
          />
        </div>

        {/* Live Orders Glimpse */}
        <div className="lg:col-span-2">
          <Card className="border shadow-xs h-full flex flex-col">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold">
                  الطلبات النشطة في الميدان الآن
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground mt-0.5">
                  أحدث الطلبات الجارية ومتابعة الكباتن وحالة التحضير
                </CardDescription>
              </div>
            </CardHeader>

            <CardContent className="flex-1">
              {liveOrders.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground text-xs">
                  لا توجد طلبات جارية في الوقت الحالي.
                </div>
              ) : (
                <div className="divide-y text-xs">
                  {liveOrders.slice(0, 4).map((order) => (
                    <div
                      key={order.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-foreground">
                            {order.order_number}
                          </span>
                          <StatusBadge status={order.status} />
                        </div>
                        <p className="text-muted-foreground truncate mt-0.5">
                          {order.restaurant?.restaurant_name || "مطعم"} ·{" "}
                          {order.customer?.full_name || "العميل"}
                        </p>
                      </div>

                      <div className="text-end shrink-0">
                        <p className="font-mono font-bold text-foreground">
                          {formatCurrency(order.total_amount)}
                        </p>
                        <p className="text-[11px] text-muted-foreground font-mono mt-0.5">
                          {formatTime(order.created_at)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Top Performing Restaurants & Top Selling Menu Items */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TopRestaurantsWidget />
        <TopMenuItemsWidget />
      </div>
    </div>
  );
};
