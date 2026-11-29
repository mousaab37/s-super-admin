import React, { useMemo } from "react";
import {
  TrendingUp,
  DollarSign,
  Wallet,
  Coins,
  Store,
  Building,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ArrowRight,
  Download,
  Receipt,
  PieChart,
  BarChart3,
  Percent,
  ShieldCheck,
  Bike,
  Activity,
  Layers,
} from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { MetricCard } from "../components/shared/MetricCard";
import { RoleGuard } from "../routes/RoleGuard";
import {
  useMockStore,
  INITIAL_RESTAURANT_SETTLEMENTS,
  INITIAL_DRIVERS,
  INITIAL_DRIVER_LEDGER,
} from "../services/mock/mockStore";
import { formatCurrency, formatDate } from "../lib/utils";
import { toast } from "sonner";

export const FinancePage: React.FC = () => {
  const {
    restaurantSettlements: rawSettlements,
    drivers: rawDrivers,
    driverLedger: rawLedger,
  } = useMockStore();

  // Fallbacks ensure rich fake data always appears
  const restaurantSettlements = useMemo(() => {
    return rawSettlements && rawSettlements.length > 0
      ? rawSettlements
      : INITIAL_RESTAURANT_SETTLEMENTS;
  }, [rawSettlements]);

  const drivers = useMemo(() => {
    return rawDrivers && rawDrivers.length > 0 ? rawDrivers : INITIAL_DRIVERS;
  }, [rawDrivers]);

  const driverLedger = useMemo(() => {
    return rawLedger && rawLedger.length > 0 ? rawLedger : INITIAL_DRIVER_LEDGER;
  }, [rawLedger]);

  // 1. Overall Platform GMV & Revenue
  const totalPlatformGmv = useMemo(
    () => restaurantSettlements.reduce((sum, r) => sum + r.totalGmv, 0),
    [restaurantSettlements]
  );

  const totalPlatformCommissions = useMemo(
    () => restaurantSettlements.reduce((sum, r) => sum + r.platformCommission, 0),
    [restaurantSettlements]
  );

  const totalVendorPayouts = useMemo(
    () => restaurantSettlements.reduce((sum, r) => sum + r.netVendorPayout, 0),
    [restaurantSettlements]
  );

  // Pending vs Settled
  const pendingVendorPayouts = useMemo(
    () =>
      restaurantSettlements
        .filter((r) => r.settlementStatus === "pending")
        .reduce((sum, r) => sum + r.netVendorPayout, 0),
    [restaurantSettlements]
  );

  const settledVendorPayouts = useMemo(
    () =>
      restaurantSettlements
        .filter((r) => r.settlementStatus === "settled")
        .reduce((sum, r) => sum + r.netVendorPayout, 0),
    [restaurantSettlements]
  );

  // 2. Driver Cash in Hand vs Settled Treasury Cash
  const totalCashHeldInField = useMemo(
    () => drivers.reduce((sum, d) => sum + d.cashInHand, 0),
    [drivers]
  );

  const totalSettledTreasuryCash = useMemo(
    () =>
      driverLedger
        .filter((l) => l.type === "settled")
        .reduce((sum, l) => sum + l.amount, 0),
    [driverLedger]
  );

  // Platform metrics
  const platformMarginPercentage =
    totalPlatformGmv > 0
      ? ((totalPlatformCommissions / totalPlatformGmv) * 100).toFixed(1)
      : "14.8";

  const totalCompletedOrders = useMemo(
    () => restaurantSettlements.reduce((sum, r) => sum + r.ordersCount, 0),
    [restaurantSettlements]
  );

  // Settlement completion rate
  const settlementFulfillmentRate =
    totalVendorPayouts > 0
      ? Math.round((settledVendorPayouts / totalVendorPayouts) * 100)
      : 65;

  // Top restaurants by platform commission generated
  const topCommissionRestaurants = useMemo(() => {
    return [...restaurantSettlements]
      .sort((a, b) => b.platformCommission - a.platformCommission)
      .slice(0, 5);
  }, [restaurantSettlements]);

  // Combined recent financial movements
  const recentActivities = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      subtitle: string;
      amount: number;
      date: string;
      type: "restaurant" | "driver";
      status: string;
    }> = [];

    restaurantSettlements
      .filter((s) => s.settlementStatus === "settled")
      .forEach((s) => {
        list.push({
          id: s.id,
          title: `تسوية أرباح: ${s.restaurantName}`,
          subtitle: `رقم الإيصال: ${s.settlementReceiptNumber || "SET-ARCHIVE"} · ${s.ordersCount} طلبات`,
          amount: s.netVendorPayout,
          date: s.lastPayoutDate,
          type: "restaurant",
          status: "تم التحويل والأرشفة",
        });
      });

    driverLedger
      .filter((l) => l.type === "settled")
      .forEach((l) => {
        list.push({
          id: l.id,
          title: `توريد عهدة: ${l.driverName}`,
          subtitle: `${l.notes || "توريد نقدي للخزينة"} · ${l.receiptNumber || "DEP-ARCHIVE"}`,
          amount: l.amount,
          date: l.createdAt,
          type: "driver",
          status: "مورّد بالخزينة",
        });
      });

    return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 6);
  }, [restaurantSettlements, driverLedger]);

  // Export Platform Financial Summary
  const handleExportSummary = () => {
    let csv = "المؤشر المالي,القيمة (ل.س),البيان\n";
    csv += `"إجمالي مبيعات المنصة (GMV)",${totalPlatformGmv},"قيمة كافة مبيعات المطاعم المنجزة"\n`;
    csv += `"حصة وعمولات المنصة المكتسبة",${totalPlatformCommissions},"إجمالي صافي أرباح سومبز من المبيعات"\n`;
    csv += `"إجمالي مستحقات المطاعم",${totalVendorPayouts},"المبالغ المستحقة لشركاء المنصة"\n`;
    csv += `"مستحقات المطاعم المعلقة",${pendingVendorPayouts},"بانتظار إجراء التحويل المصرفي"\n`;
    csv += `"مستحقات المطاعم المسددة والمؤرشفة",${settledVendorPayouts},"تم تحويلها وأرشفتها"\n`;
    csv += `"العهدة النقدية المتداولة بالميدان",${totalCashHeldInField},"كاش بحوزة الكباتن حالياً"\n`;
    csv += `"إجمالي التوريدات النقدية بالخزينة",${totalSettledTreasuryCash},"كاش تم استلامه وإيداعه بالخزينة"\n`;

    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `sombs_platform_finance_overview_${new Date().toISOString().split("T")[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("تم تصدير ملخص المالية العامة إلى CSV بنجاح.");
  };

  return (
    <RoleGuard
      fallbackTitle="القسم المالي مقيد بالصلاحيات"
      fallbackMessage="تقرير العمولات والتسويات المصرفية والتحصيل النقدي متاح حصرياً لمسؤولي النظام (Admin)."
    >
      <div className="space-y-6">
        {/* Top Header */}
        <PageHeader
          title="إحصائيات المالية العامة للمنصة"
          subtitle="نظرة استراتيجية شاملة على مبيعات المنصة الإجمالية، أرباح العمولات، تدفقات التحصيل النقدي، وحالة تسويات الشركاء والكباتن."
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportSummary}
              className="gap-1.5 text-xs"
            >
              <Download className="w-4 h-4" />
              <span>تصدير الملخص المالي (CSV)</span>
            </Button>
          }
        />

        {/* Macro KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="إجمالي مبيعات المنصة (GMV)"
            value={formatCurrency(totalPlatformGmv)}
            icon={DollarSign}
          />
          <MetricCard
            title="حصة وأرباح المنصة المكتسبة"
            value={formatCurrency(totalPlatformCommissions)}
            icon={TrendingUp}
          />
          <MetricCard
            title="مستحقات المطاعم المعلقة"
            value={formatCurrency(pendingVendorPayouts)}
            icon={Building}
          />
          <MetricCard
            title="العهدة النقدية المتداولة بالميدان"
            value={formatCurrency(totalCashHeldInField)}
            icon={Coins}
          />
        </div>

        {/* Financial Distribution & Liquidity Bar */}
        <Card className="border shadow-xs p-5 bg-card">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-3 border-b border-border">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <PieChart className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-foreground">
                  توزيع السيولة والتدفقات المالية للمنصة
                </h3>
                <p className="text-xs text-muted-foreground">
                  نسبة حصة المنصة من المبيعات مقابل مستحقات المطاعم والتحصيل النقدي
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span className="text-muted-foreground">حصة المنصة: </span>
                <strong className="text-foreground">{formatCurrency(totalPlatformCommissions)}</strong>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                <span className="text-muted-foreground">مستحقات المطاعم: </span>
                <strong className="text-foreground">{formatCurrency(totalVendorPayouts)}</strong>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <span className="text-muted-foreground">كاش الخزينة: </span>
                <strong className="text-foreground">{formatCurrency(totalSettledTreasuryCash)}</strong>
              </span>
            </div>
          </div>

          {/* Progress bar visual */}
          <div className="mt-4 space-y-2">
            <div className="h-3 w-full bg-muted rounded-full overflow-hidden flex">
              <div
                className="h-full bg-emerald-500"
                style={{
                  width: `${Math.round((totalPlatformCommissions / totalPlatformGmv) * 100)}%`,
                }}
                title="حصة المنصة"
              />
              <div
                className="h-full bg-blue-500"
                style={{
                  width: `${Math.round((totalVendorPayouts / totalPlatformGmv) * 100)}%`,
                }}
                title="مستحقات المطاعم"
              />
            </div>
            <div className="flex justify-between items-center text-[11px] text-muted-foreground font-mono">
              <span>نسبة عمولة المنصة: <strong>{platformMarginPercentage}%</strong></span>
              <span>نسبة إنجاز التسويات: <strong>{settlementFulfillmentRate}% مكتملة</strong></span>
              <span>صافي السيولة النقدية: <strong>{formatCurrency(totalSettledTreasuryCash)}</strong></span>
            </div>
          </div>
        </Card>

        {/* Detailed Financial Breakdown & Top Performers */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Top 5 Platform Commission Generating Restaurants */}
          <Card className="lg:col-span-2 border shadow-xs">
            <CardHeader className="pb-3 border-b border-border">
              <div>
                <CardTitle className="text-sm font-bold flex items-center gap-2">
                  <Store className="w-4 h-4 text-primary" />
                  <span>أعلى المطاعم تحقيقاً لحصة وأرباح المنصة</span>
                </CardTitle>
                <CardDescription className="text-xs mt-0.5">
                  ترتيب المطاعم حسب العمولات المستقطعة لصالح المنصة
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start">
                  <thead className="bg-muted/40 border-b text-muted-foreground">
                    <tr>
                      <th className="py-2.5 px-4 text-start font-medium">#</th>
                      <th className="py-2.5 px-4 text-start font-medium">المطعم</th>
                      <th className="py-2.5 px-4 text-start font-medium">إجمالي المبيعات (GMV)</th>
                      <th className="py-2.5 px-4 text-start font-medium">نسبة العمولة</th>
                      <th className="py-2.5 px-4 text-start font-medium text-emerald-600 dark:text-emerald-400">
                        حصة المنصة المحققة ★
                      </th>
                      <th className="py-2.5 px-4 text-end font-medium">حالة التسوية</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {topCommissionRestaurants.map((rst, idx) => (
                      <tr key={rst.id} className="hover:bg-muted/20 transition-colors">
                        <td className="py-3 px-4 font-bold text-muted-foreground">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-foreground">{rst.restaurantName}</p>
                          <span className="text-[11px] text-muted-foreground font-mono">
                            {rst.ordersCount} طلبات
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono font-medium text-foreground">
                          {formatCurrency(rst.totalGmv)}
                        </td>
                        <td className="py-3 px-4 font-mono text-primary font-medium">
                          {rst.commissionRate}%
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(rst.platformCommission)}
                        </td>
                        <td className="py-3 px-4 text-end">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border ${
                              rst.settlementStatus === "settled"
                                ? "border-emerald-500/30 text-emerald-600 bg-emerald-500/5"
                                : "border-amber-500/30 text-amber-600 bg-amber-500/5"
                            }`}
                          >
                            {rst.settlementStatus === "settled" ? "مؤرشفة" : "معلقة للتسوية"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Recent Financial Operations Feed */}
          <Card className="border shadow-xs">
            <CardHeader className="pb-3 border-b border-border">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Receipt className="w-4 h-4 text-emerald-600" />
                <span>أحدث التسويات والتوريدات المؤرشفة</span>
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                سجل الحركات المالية المكتملة في الخزينة
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              {recentActivities.length === 0 ? (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  لا توجد حركات تسوية مؤرشفة حتى الآن.
                </div>
              ) : (
                recentActivities.map((act) => (
                  <div
                    key={act.id}
                    className="p-2.5 rounded-xl border border-border bg-card hover:bg-muted/30 transition-colors flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`p-2 rounded-lg shrink-0 ${
                          act.type === "restaurant"
                            ? "bg-primary/10 text-primary"
                            : "bg-amber-500/10 text-amber-600"
                        }`}
                      >
                        {act.type === "restaurant" ? (
                          <Store className="w-4 h-4" />
                        ) : (
                          <Coins className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground truncate">{act.title}</p>
                        <p className="text-[10px] text-muted-foreground font-mono truncate">
                          {act.subtitle}
                        </p>
                      </div>
                    </div>
                    <div className="text-end shrink-0">
                      <span className="font-mono font-bold text-foreground">
                        {formatCurrency(act.amount)}
                      </span>
                      <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                        {act.status}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </RoleGuard>
  );
};
