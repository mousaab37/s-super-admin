import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Store,
  DollarSign,
  TrendingUp,
  Building,
  CheckCircle2,
  Clock,
  Download,
  Search,
  Filter,
  FileText,
  Calendar,
  AlertCircle,
  Eye,
  Receipt,
  Wallet,
  Coins,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { FilterBar } from "../components/shared/FilterBar";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../components/ui/dialog";
import { MetricCard } from "../components/shared/MetricCard";
import { RoleGuard } from "../routes/RoleGuard";
import { useMockStore, INITIAL_RESTAURANT_SETTLEMENTS } from "../services/mock/mockStore";
import { useAuthStore } from "../store/authStore";
import { formatCurrency, formatDate } from "../lib/utils";
import { toast } from "sonner";
import type { RestaurantSettlement } from "../types";

export const RestaurantSettlementsPage: React.FC = () => {
  const { restaurantSettlements: rawSettlements, settleRestaurantPayout } = useMockStore();
  const { user: currentAdmin } = useAuthStore();

  const restaurantSettlements = useMemo(() => {
    return rawSettlements && rawSettlements.length > 0
      ? rawSettlements
      : INITIAL_RESTAURANT_SETTLEMENTS;
  }, [rawSettlements]);

  const [activeTab, setActiveTab] = useState<"pending" | "archive">("pending");
  const [searchQuery, setSearchQuery] = useState("");

  // Settlement execution modal
  const [settleTarget, setSettleTarget] = useState<RestaurantSettlement | null>(null);
  const [bankReference, setBankReference] = useState("");
  const [settlementNotes, setSettlementNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Archive details modal
  const [viewArchivedTarget, setViewArchivedTarget] = useState<RestaurantSettlement | null>(null);

  // Filtered lists
  const pendingSettlements = useMemo(() => {
    return restaurantSettlements
      .filter((s) => s.settlementStatus === "pending")
      .filter((s) =>
        s.restaurantName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.restaurantId.toLowerCase().includes(searchQuery.toLowerCase())
      );
  }, [restaurantSettlements, searchQuery]);

  const archivedSettlements = useMemo(() => {
    return restaurantSettlements
      .filter((s) => s.settlementStatus === "settled")
      .filter((s) =>
        s.restaurantName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (s.settlementReceiptNumber &&
          s.settlementReceiptNumber.toLowerCase().includes(searchQuery.toLowerCase())) ||
        s.restaurantId.toLowerCase().includes(searchQuery.toLowerCase())
      );
  }, [restaurantSettlements, searchQuery]);

  // Totals
  const totalPendingGmv = useMemo(
    () => pendingSettlements.reduce((sum, s) => sum + s.totalGmv, 0),
    [pendingSettlements]
  );
  const totalPendingPlatformShare = useMemo(
    () => pendingSettlements.reduce((sum, s) => sum + s.platformCommission, 0),
    [pendingSettlements]
  );
  const totalPendingNetPayout = useMemo(
    () => pendingSettlements.reduce((sum, s) => sum + s.netVendorPayout, 0),
    [pendingSettlements]
  );
  const totalArchivedNetPayout = useMemo(() => {
    return restaurantSettlements
      .filter((s) => s.settlementStatus === "settled")
      .reduce((sum, s) => sum + s.netVendorPayout, 0);
  }, [restaurantSettlements]);

  // Open settle dialog
  const handleOpenSettle = (item: RestaurantSettlement) => {
    setSettleTarget(item);
    setBankReference(`حوالة مصرفية #${Math.floor(100000 + Math.random() * 900000)}`);
    setSettlementNotes(`تسوية مستحقات مبيعات ${item.restaurantName} وتحويل الصافي للمطعم`);
  };

  // Confirm settlement and send to archive
  const handleConfirmSettlement = () => {
    if (!settleTarget) return;

    setIsSubmitting(true);
    settleRestaurantPayout(
      settleTarget.id,
      currentAdmin?.fullName || "أحمد المصراتي (الإدارة العليا)",
      {
        bankReference: bankReference.trim(),
        notes: settlementNotes.trim(),
      }
    );
    setIsSubmitting(false);

    toast.success(
      `تمت تسوية مستحقات "${settleTarget.restaurantName}" بمبلغ ${formatCurrency(
        settleTarget.netVendorPayout
      )} وحصة المنصة ${formatCurrency(
        settleTarget.platformCommission
      )} بنجاح وتم نقلها إلى الأرشيف.`
    );
    setSettleTarget(null);
  };

  // Export to CSV
  const handleExportCSV = () => {
    const dataToExport = activeTab === "pending" ? pendingSettlements : archivedSettlements;
    let csv =
      "رقم الإيصال,المطعم,إجمالي المبيعات (GMV),نسبة العمولة,حصة المنصة,صافي مستحقات المطعم,الطلبات,الحالة,تاريخ التسوية,المرجع المصرفي\n";

    dataToExport.forEach((item) => {
      csv += `"${item.settlementReceiptNumber || "—"}","${item.restaurantName}",${item.totalGmv},"${item.commissionRate}%",${item.platformCommission},${item.netVendorPayout},${item.ordersCount},"${item.settlementStatus === "settled" ? "مؤرشفة ومسددة" : "معلقة للتسوية"}","${item.lastPayoutDate}","${item.bankReference || ""}"\n`;
    });

    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `sombs_restaurant_settlements_${activeTab}_${new Date().toISOString().split("T")[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("تم تصدير ملف التسويات إلى CSV بنجاح.");
  };

  return (
    <RoleGuard
      fallbackTitle="تسويات المطاعم مقيدة بالصلاحيات"
      fallbackMessage="إدارة تسويات المطاعم وتوريد الأرباح مخصصة لمسؤولي الإدارة العليا والمالية."
    >
      <div className="space-y-6">
        {/* Top Header */}
        <PageHeader
          title="تسويات المطاعم وحصة المنصة"
          subtitle="متابعة مبيعات المطاعم الشريكة، استقطاع حصة المنصة من الأموال المجمعة، وإجراء التحويلات المصرفية مع الأرشفة الفورية."
          actions={
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportCSV}
                className="gap-1.5 text-xs"
              >
                <Download className="w-4 h-4" />
                <span>تصدير {activeTab === "pending" ? "المعلقة" : "الأرشيف"} (CSV)</span>
              </Button>
            </div>
          }
        />

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="إجمالي أموال المطاعم (GMV)"
            value={formatCurrency(totalPendingGmv)}
            icon={DollarSign}
          />
          <MetricCard
            title="حصة المنصة المستحقة"
            value={formatCurrency(totalPendingPlatformShare)}
            icon={TrendingUp}
          />
          <MetricCard
            title="صافي مستحقات المطاعم المعلقة"
            value={formatCurrency(totalPendingNetPayout)}
            icon={Building}
          />
          <MetricCard
            title="إجمالي التسويات المؤرشفة"
            value={formatCurrency(totalArchivedNetPayout)}
            icon={CheckCircle2}
          />
        </div>

        {/* Tabs: Active Pending vs Archive */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-3">
          <FilterBar<"pending" | "archive">
            options={[
              {
                id: "pending",
                label: "التسويات الجارية والمعلقة",
                icon: Clock,
                count: pendingSettlements.length,
              },
              {
                id: "archive",
                label: "أرشيف التسويات المنفذة",
                icon: CheckCircle2,
                count: archivedSettlements.length,
              },
            ]}
            value={activeTab}
            onChange={(val) => setActiveTab(val)}
          />

          {/* Quick Search */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث باسم المطعم أو رقم الإيصال..."
              className="text-xs ps-8 h-8 rounded-lg"
            />
          </div>
        </div>

        {/* TAB 1: PENDING SETTLEMENTS */}
        {activeTab === "pending" && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 p-3 rounded-xl border border-blue-500/30 bg-blue-500/5 text-xs text-blue-800 dark:text-blue-300">
              <AlertCircle className="w-4 h-4 shrink-0 text-blue-500" />
              <span>
                عند الضغط على <strong>«إجراء التسوية»</strong> لأي مطعم، يتم توثيق العملية وتأكيد تحويل المستحقات ونقلها فورياً إلى <strong>الأرشيف</strong>.
              </span>
            </div>

            <Card className="border shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start">
                  <thead className="bg-muted/40 border-b text-muted-foreground">
                    <tr>
                      <th className="py-3 px-4 text-start font-medium">المطعم الشريك</th>
                      <th className="py-3 px-4 text-start font-medium">إجمالي المبيعات (GMV)</th>
                      <th className="py-3 px-4 text-start font-medium">نسبة العمولة</th>
                      <th className="py-3 px-4 text-start font-medium text-emerald-600 dark:text-emerald-400">
                        حصة المنصة من الأموال ★
                      </th>
                      <th className="py-3 px-4 text-start font-medium">صافي مستحقات المطعم</th>
                      <th className="py-3 px-4 text-start font-medium">الحالة</th>
                      <th className="py-3 px-4 text-end font-medium">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {pendingSettlements.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-muted-foreground text-xs">
                          {searchQuery
                            ? "لا توجد نتائج مطابقة لبحثك في التسويات المعلقة."
                            : "لا توجد مبالغ معلقة للتسوية حالياً. جميع مستحقات المطاعم مسددة ومؤرشفة."}
                        </td>
                      </tr>
                    ) : (
                      pendingSettlements.map((item) => (
                        <tr key={item.id} className="hover:bg-muted/20 transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-semibold text-foreground">{item.restaurantName}</p>
                            <div className="flex items-center gap-2 text-[11px] text-muted-foreground font-mono mt-0.5">
                              <span>{item.ordersCount} طلبات منفذة</span>
                              <span>·</span>
                              <span>{formatDate(item.lastPayoutDate)}</span>
                            </div>
                          </td>

                          <td className="py-3 px-4 font-mono font-bold text-foreground">
                            {formatCurrency(item.totalGmv)}
                          </td>

                          <td className="py-3 px-4 font-mono text-primary font-semibold">
                            {item.commissionRate}%
                          </td>

                          {/* Prominent Platform Commission Share */}
                          <td className="py-3 px-4 font-mono">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-500/20">
                              <TrendingUp className="w-3 h-3" />
                              {formatCurrency(item.platformCommission)}
                            </span>
                          </td>

                          <td className="py-3 px-4 font-mono font-bold text-foreground">
                            {formatCurrency(item.netVendorPayout)}
                          </td>

                          <td className="py-3 px-4">
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/5">
                              <Clock className="w-3 h-3" />
                              معلق للتسوية
                            </span>
                          </td>

                          <td className="py-3 px-4 text-end">
                            <Button
                              size="sm"
                              onClick={() => handleOpenSettle(item)}
                              className="h-8 text-xs gap-1.5 bg-primary hover:bg-primary/90 text-white shadow-xs"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>إجراء التسوية</span>
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* TAB 2: ARCHIVED SETTLEMENTS */}
        {activeTab === "archive" && (
          <div className="space-y-4">
            <Card className="border shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start">
                  <thead className="bg-muted/40 border-b text-muted-foreground">
                    <tr>
                      <th className="py-3 px-4 text-start font-medium">رقم الإيصال والتاريخ</th>
                      <th className="py-3 px-4 text-start font-medium">المطعم</th>
                      <th className="py-3 px-4 text-start font-medium">إجمالي المبيعات (GMV)</th>
                      <th className="py-3 px-4 text-start font-medium text-emerald-600 dark:text-emerald-400">
                        حصة المنصة المحصلة
                      </th>
                      <th className="py-3 px-4 text-start font-medium">المبلغ المحول للمطعم</th>
                      <th className="py-3 px-4 text-start font-medium">المنفذ والمرجع</th>
                      <th className="py-3 px-4 text-end font-medium">معاينة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {archivedSettlements.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-muted-foreground text-xs">
                          {searchQuery
                            ? "لا توجد نتائج مطابقة في أرشيف التسويات."
                            : "لا توجد تسويات مؤرشفة حتى الآن."}
                        </td>
                      </tr>
                    ) : (
                      archivedSettlements.map((item) => (
                        <tr key={item.id} className="hover:bg-muted/20 transition-colors">
                          <td className="py-3 px-4">
                            <span className="font-mono font-bold text-foreground text-xs">
                              {item.settlementReceiptNumber || "SET-ARCHIVE"}
                            </span>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              {formatDate(item.lastPayoutDate)}
                            </p>
                          </td>

                          <td className="py-3 px-4">
                            <p className="font-semibold text-foreground">{item.restaurantName}</p>
                            <span className="text-[11px] text-muted-foreground font-mono">
                              {item.ordersCount} طلبات
                            </span>
                          </td>

                          <td className="py-3 px-4 font-mono font-medium text-foreground">
                            {formatCurrency(item.totalGmv)}
                          </td>

                          <td className="py-3 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(item.platformCommission)}
                          </td>

                          <td className="py-3 px-4 font-mono font-bold text-foreground">
                            {formatCurrency(item.netVendorPayout)}
                          </td>

                          <td className="py-3 px-4 text-[11px]">
                            <p className="font-medium text-foreground">
                              {item.settledBy || "مسؤول النظام"}
                            </p>
                            <p className="text-muted-foreground font-mono truncate max-w-[150px]">
                              {item.bankReference || "تحويل مصرفي"}
                            </p>
                          </td>

                          <td className="py-3 px-4 text-end">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setViewArchivedTarget(item)}
                              title="عرض إيصال التسوية المؤرشف"
                              className="h-7 text-xs gap-1 text-primary hover:bg-primary/10"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>الإيصال</span>
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* Settlement Dialog */}
        <Dialog open={!!settleTarget} onOpenChange={() => setSettleTarget(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-primary/10 text-primary">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <DialogTitle className="text-base font-bold">
                    إجراء تسوية وأرشفة مستحقات المطعم
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                    تأكيد تحويل المستحقات ونقل السجل مباشرة إلى الأرشيف
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            {settleTarget && (
              <div className="space-y-4 py-3 text-xs">
                {/* Breakdown Card */}
                <div className="p-3.5 rounded-xl border border-border bg-muted/40 space-y-2">
                  <div className="flex items-center justify-between pb-1.5 border-b border-border">
                    <span className="text-muted-foreground">المطعم الشريك:</span>
                    <strong className="text-foreground">{settleTarget.restaurantName}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">إجمالي مبيعات المطعم (GMV):</span>
                    <span className="font-mono font-bold text-foreground">
                      {formatCurrency(settleTarget.totalGmv)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
                    <span className="font-medium">
                      حصة المنصة من الأموال ({settleTarget.commissionRate}%):
                    </span>
                    <span className="font-mono font-bold">
                      {formatCurrency(settleTarget.platformCommission)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1.5 border-t border-border text-sm">
                    <span className="font-bold text-foreground">الصافي المحوّل للمطعم:</span>
                    <span className="font-mono font-bold text-primary text-base">
                      {formatCurrency(settleTarget.netVendorPayout)}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bank-ref" className="text-xs font-semibold">
                    المرجع المصرفي / رقم الإشعار <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="bank-ref"
                    value={bankReference}
                    onChange={(e) => setBankReference(e.target.value)}
                    placeholder="مثال: تحويل مصرفي #TXN-88192"
                    className="text-xs"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="settle-notes" className="text-xs font-semibold">
                    بيان وملاحظات التسوية
                  </Label>
                  <Textarea
                    id="settle-notes"
                    value={settlementNotes}
                    onChange={(e) => setSettlementNotes(e.target.value)}
                    rows={2}
                    className="text-xs resize-none"
                  />
                </div>
              </div>
            )}

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSettleTarget(null)}
                className="text-xs"
              >
                إلغاء
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmSettlement}
                disabled={isSubmitting}
                className="text-xs bg-primary hover:bg-primary/90 text-white gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>تأكيد التسوية والنقل للأرشيف</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* View Archived Receipt Modal */}
        <Dialog open={!!viewArchivedTarget} onOpenChange={() => setViewArchivedTarget(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <DialogTitle className="text-base font-bold">
                    إيصال تسوية مصرفية مؤرشفة
                  </DialogTitle>
                  <DialogDescription className="text-xs font-mono text-muted-foreground mt-0.5">
                    {viewArchivedTarget?.settlementReceiptNumber || "SET-ARCHIVED"}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            {viewArchivedTarget && (
              <div className="space-y-4 py-3 text-xs">
                <div className="p-4 rounded-xl border border-border bg-muted/30 space-y-2.5">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">المطعم:</span>
                    <strong className="text-foreground">{viewArchivedTarget.restaurantName}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">إجمالي مبيعات الطلبات:</span>
                    <span className="font-mono font-bold text-foreground">
                      {formatCurrency(viewArchivedTarget.totalGmv)}
                    </span>
                  </div>
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span className="font-semibold">حصة المنصة المستقطعة:</span>
                    <span className="font-mono font-bold">
                      {formatCurrency(viewArchivedTarget.platformCommission)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2 text-sm font-bold">
                    <span>صافي مستحقات المطعم المسددة:</span>
                    <span className="font-mono text-primary">
                      {formatCurrency(viewArchivedTarget.netVendorPayout)}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 p-3 rounded-lg bg-card border border-border text-[11px]">
                  <p>
                    <span className="text-muted-foreground">تاريخ التسوية: </span>
                    <strong className="font-mono">{formatDate(viewArchivedTarget.lastPayoutDate)}</strong>
                  </p>
                  <p>
                    <span className="text-muted-foreground">المسؤول المنفذ: </span>
                    <strong>{viewArchivedTarget.settledBy || "مسؤول النظام"}</strong>
                  </p>
                  <p>
                    <span className="text-muted-foreground">المرجع المصرفي: </span>
                    <strong className="font-mono">{viewArchivedTarget.bankReference || "تحويل مصرفي"}</strong>
                  </p>
                  {viewArchivedTarget.notes && (
                    <p>
                      <span className="text-muted-foreground">البيان: </span>
                      <span>{viewArchivedTarget.notes}</span>
                    </p>
                  )}
                </div>
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setViewArchivedTarget(null)}
                className="text-xs"
              >
                إغلاق
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </RoleGuard>
  );
};
