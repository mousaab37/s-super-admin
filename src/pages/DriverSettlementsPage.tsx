import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Coins,
  DollarSign,
  TrendingUp,
  Store,
  Bike,
  CheckCircle2,
  Clock,
  Download,
  Search,
  Filter,
  AlertTriangle,
  Receipt,
  Eye,
  ShieldAlert,
  ArrowRight,
  Phone,
  Layers,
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
import {
  useMockStore,
  INITIAL_DRIVERS,
  INITIAL_DRIVER_LEDGER,
} from "../services/mock/mockStore";
import { useAuthStore } from "../store/authStore";
import { formatCurrency, formatDate } from "../lib/utils";
import { toast } from "sonner";
import type { DriverWithStats, DriverCashLedgerEntry } from "../types";

export const DriverSettlementsPage: React.FC = () => {
  const {
    drivers: rawDrivers,
    driverLedger: rawLedger,
    settleDriverCash,
  } = useMockStore();
  const { user: currentAdmin } = useAuthStore();

  const drivers = useMemo(() => {
    return rawDrivers && rawDrivers.length > 0 ? rawDrivers : INITIAL_DRIVERS;
  }, [rawDrivers]);

  const driverLedger = useMemo(() => {
    return rawLedger && rawLedger.length > 0 ? rawLedger : INITIAL_DRIVER_LEDGER;
  }, [rawLedger]);

  const [activeTab, setActiveTab] = useState<"active" | "archive">("active");
  const [searchQuery, setSearchQuery] = useState("");

  // Settle driver cash modal
  const [settleDriverTarget, setSettleDriverTarget] = useState<DriverWithStats | null>(null);
  const [settleAmount, setSettleAmount] = useState<number>(0);
  const [settleNotes, setSettleNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Archive details modal
  const [viewArchivedEntry, setViewArchivedEntry] = useState<DriverCashLedgerEntry | null>(null);

  // Active drivers with cash in hand or drivers list
  const activeCashDrivers = useMemo(() => {
    return drivers
      .filter((d) => d.cashInHand > 0 || !searchQuery)
      .filter((d) =>
        d.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.phone.includes(searchQuery) ||
        d.vehicleType.toLowerCase().includes(searchQuery.toLowerCase())
      );
  }, [drivers, searchQuery]);

  // Settled archived ledger entries
  const archivedLedgerEntries = useMemo(() => {
    return driverLedger
      .filter((entry) => entry.type === "settled")
      .filter((entry) =>
        entry.driverName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (entry.receiptNumber && entry.receiptNumber.toLowerCase().includes(searchQuery.toLowerCase())) ||
        entry.notes.toLowerCase().includes(searchQuery.toLowerCase())
      );
  }, [driverLedger, searchQuery]);

  // Metrics
  const totalCashHeldInField = useMemo(
    () => drivers.reduce((sum, d) => sum + d.cashInHand, 0),
    [drivers]
  );
  const driversWithCashCount = useMemo(
    () => drivers.filter((d) => d.cashInHand > 0).length,
    [drivers]
  );
  const driversNearLimitCount = useMemo(
    () => drivers.filter((d) => d.cashInHand >= d.maxCashLimit * 0.8).length,
    [drivers]
  );
  const totalSettledTreasuryCash = useMemo(
    () =>
      driverLedger
        .filter((l) => l.type === "settled")
        .reduce((sum, l) => sum + l.amount, 0),
    [driverLedger]
  );

  // Open settle dialog
  const handleOpenSettle = (driver: DriverWithStats) => {
    setSettleDriverTarget(driver);
    setSettleAmount(driver.cashInHand);
    setSettleNotes(`استلام وتوريد نقدي من الكابتن ${driver.fullName} إلى الخزينة`);
  };

  // Submit settlement -> Goes to Archive
  const handleConfirmSettle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleDriverTarget) return;

    if (settleAmount <= 0 || settleAmount > settleDriverTarget.cashInHand) {
      toast.error(
        `المبلغ المدخل يجب أن يكون بين 1 ل.س وإجمالي العهدة (${formatCurrency(
          settleDriverTarget.cashInHand
        )}).`
      );
      return;
    }

    setIsSubmitting(true);
    settleDriverCash(
      settleDriverTarget.id,
      Number(settleAmount),
      settleNotes.trim() || `استلام وتوريد نقدي من الكابتن ${settleDriverTarget.fullName}`,
      currentAdmin?.fullName || "أحمد المصراتي (الإدارة العليا)"
    );
    setIsSubmitting(false);

    toast.success(
      `تم استلام وتسوية مبلغ ${formatCurrency(
        settleAmount
      )} من الكابتن ${settleDriverTarget.fullName} بنجاح وتم نقل الإيصال إلى الأرشيف.`
    );
    setSettleDriverTarget(null);
  };

  // Export to CSV
  const handleExportCSV = () => {
    let csv = "";
    if (activeTab === "active") {
      csv = "الكابتن,الهاتف,المركبة,التقييم,الطلبات المسلمة,سقف العهدة,العهدة النقدية الحالية,آخر تسوية\n";
      activeCashDrivers.forEach((d) => {
        csv += `"${d.fullName}","${d.phone}","${d.vehicleType}",${d.rating},${d.completedDeliveries},${d.maxCashLimit},${d.cashInHand},"${d.lastSettlementDate}"\n`;
      });
    } else {
      csv = "رقم الإيصال,الكابتن,المبلغ المورّد (ل.س),النوع,الحالة,المسؤول المستلم,البيان,التاريخ\n";
      archivedLedgerEntries.forEach((l) => {
        csv += `"${l.receiptNumber || "—"}","${l.driverName}",${l.amount},"${l.type}","${l.status}","${l.settledBy || "مسؤول النظام"}","${l.notes}","${l.createdAt}"\n`;
      });
    }

    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `sombs_driver_settlements_${activeTab}_${new Date().toISOString().split("T")[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("تم تصدير ملف تسويات الكباتن بنجاح.");
  };

  return (
    <RoleGuard
      fallbackTitle="تسويات الكباتن مقيدة بالصلاحيات"
      fallbackMessage="إدارة عهدة الكباتن وتوريد الكاش مخصصة لمسؤولي الإدارة العليا والمالية."
    >
      <div className="space-y-6">
        {/* Top Header */}
        <PageHeader
          title="تسويات الكباتن وتوريد العهدة النقدية"
          subtitle="متابعة النقد المحصل بحوزة كباتن التوصيل (COD)، استلام المبالغ وتوريدها للخزينة، وأرشفة إيصالات التوريد تلقائياً."
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              className="gap-1.5 text-xs"
            >
              <Download className="w-4 h-4" />
              <span>تصدير {activeTab === "active" ? "الكباتن" : "الأرشيف"} (CSV)</span>
            </Button>
          }
        />

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="إجمالي العهدة بالميدان"
            value={formatCurrency(totalCashHeldInField)}
            icon={Coins}
          />
          <MetricCard
            title="إجمالي التوريدات المؤرشفة"
            value={formatCurrency(totalSettledTreasuryCash)}
            icon={CheckCircle2}
          />
          <MetricCard
            title="تنبيهات سقف العهدة النقدية"
            value={`${driversNearLimitCount} كابتن`}
            icon={AlertTriangle}
          />
        </div>

        {/* Tabs: Active Cash vs Archive */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-3">
          <FilterBar<"active" | "archive">
            options={[
              {
                id: "active",
                label: "العهدة النقدية الحالية بالميدان",
                icon: Coins,
                count: activeCashDrivers.length,
              },
              {
                id: "archive",
                label: "أرشيف توريدات الخزينة",
                icon: CheckCircle2,
                count: archivedLedgerEntries.length,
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
              placeholder="بحث باسم الكابتن أو رقم الإيصال..."
              className="text-xs ps-8 h-8 rounded-lg"
            />
          </div>
        </div>

        {/* TAB 1: ACTIVE DRIVERS WITH CASH */}
        {activeTab === "active" && (
          <div className="space-y-4">
            <Card className="border shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start">
                  <thead className="bg-muted/40 border-b text-muted-foreground">
                    <tr>
                      <th className="py-3 px-4 text-start font-medium">الكابتن</th>
                      <th className="py-3 px-4 text-start font-medium">المركبة والهاتف</th>
                      <th className="py-3 px-4 text-start font-medium">الطلبات المنجزة</th>
                      <th className="py-3 px-4 text-start font-medium">سقف العهدة</th>
                      <th className="py-3 px-4 text-start font-medium text-amber-600 dark:text-amber-400">
                        العهدة النقدية المحصلة حالياً ★
                      </th>
                      <th className="py-3 px-4 text-start font-medium">آخر تسوية</th>
                      <th className="py-3 px-4 text-end font-medium">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {activeCashDrivers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-muted-foreground text-xs">
                          {searchQuery
                            ? "لا توجد نتائج مطابقة لبحثك في الكباتن."
                            : "لا توجد عهدة نقدية بحوزة الكباتن حالياً."}
                        </td>
                      </tr>
                    ) : (
                      activeCashDrivers.map((driver) => {
                        const isNearLimit = driver.cashInHand >= driver.maxCashLimit * 0.8;
                        const percentage = Math.min(100, Math.round((driver.cashInHand / driver.maxCashLimit) * 100));

                        return (
                          <tr key={driver.id} className="hover:bg-muted/20 transition-colors">
                            <td className="py-3 px-4">
                              <p className="font-semibold text-foreground">{driver.fullName}</p>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span
                                  className={`inline-block w-2 h-2 rounded-full ${
                                    driver.isOnline ? "bg-emerald-500" : "bg-muted-foreground"
                                  }`}
                                />
                                <span className="text-[11px] text-muted-foreground">
                                  {driver.isOnline ? "متصل بالخدمة" : "غير متصل"}
                                </span>
                              </div>
                            </td>

                            <td className="py-3 px-4 text-[11px]">
                              <p className="font-medium text-foreground">{driver.vehicleType}</p>
                              <p className="text-muted-foreground font-mono">{driver.phone}</p>
                            </td>

                            <td className="py-3 px-4">
                              <span className="font-mono font-bold text-foreground">
                                {driver.completedDeliveries}
                              </span>
                              <span className="text-[11px] text-muted-foreground"> طلب ناجح</span>
                            </td>

                            <td className="py-3 px-4 font-mono font-medium text-muted-foreground">
                              {formatCurrency(driver.maxCashLimit)}
                            </td>

                            {/* Cash in Hand */}
                            <td className="py-3 px-4">
                              <div className="space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={`font-mono font-bold text-xs ${
                                      isNearLimit
                                        ? "text-rose-600 dark:text-rose-400"
                                        : "text-amber-600 dark:text-amber-400"
                                    }`}
                                  >
                                    {formatCurrency(driver.cashInHand)}
                                  </span>
                                  {isNearLimit && (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-600 bg-rose-500/10 px-1.5 py-0.5 rounded border border-rose-500/20">
                                      <AlertTriangle className="w-2.5 h-2.5" />
                                      اقترب من السقف ({percentage}%)
                                    </span>
                                  )}
                                </div>
                                {/* Mini progress bar */}
                                <div className="w-32 h-1.5 bg-muted rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all ${
                                      isNearLimit ? "bg-rose-500" : "bg-amber-500"
                                    }`}
                                    style={{ width: `${percentage}%` }}
                                  />
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-4 font-mono text-[11px] text-muted-foreground">
                              {formatDate(driver.lastSettlementDate)}
                            </td>

                            <td className="py-3 px-4 text-end">
                              <Button
                                size="sm"
                                disabled={driver.cashInHand <= 0}
                                onClick={() => handleOpenSettle(driver)}
                                className="h-8 text-xs gap-1.5 bg-amber-600 hover:bg-amber-700 text-white shadow-xs"
                              >
                                <Coins className="w-3.5 h-3.5" />
                                <span>تسوية وتوريد</span>
                              </Button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* TAB 2: ARCHIVED TREASURY DEPOSITS */}
        {activeTab === "archive" && (
          <div className="space-y-4">
            <Card className="border shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start">
                  <thead className="bg-muted/40 border-b text-muted-foreground">
                    <tr>
                      <th className="py-3 px-4 text-start font-medium">رقم الإيصال والتاريخ</th>
                      <th className="py-3 px-4 text-start font-medium">الكابتن</th>
                      <th className="py-3 px-4 text-start font-medium">المبلغ المورّد للخزينة</th>
                      <th className="py-3 px-4 text-start font-medium">المسؤول المستلم</th>
                      <th className="py-3 px-4 text-start font-medium">البيان والملاحظات</th>
                      <th className="py-3 px-4 text-start font-medium">الحالة</th>
                      <th className="py-3 px-4 text-end font-medium">معاينة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {archivedLedgerEntries.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-muted-foreground text-xs">
                          {searchQuery
                            ? "لا توجد نتائج مطابقة في أرشيف توريدات الكباتن."
                            : "لا توجد توريدات نقدية مؤرشفة حتى الآن."}
                        </td>
                      </tr>
                    ) : (
                      archivedLedgerEntries.map((entry) => (
                        <tr key={entry.id} className="hover:bg-muted/20 transition-colors">
                          <td className="py-3 px-4">
                            <span className="font-mono font-bold text-foreground text-xs">
                              {entry.receiptNumber || "DEP-ARCHIVE"}
                            </span>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              {formatDate(entry.createdAt)}
                            </p>
                          </td>

                          <td className="py-3 px-4 font-semibold text-foreground">
                            {entry.driverName}
                          </td>

                          <td className="py-3 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                            +{formatCurrency(entry.amount)}
                          </td>

                          <td className="py-3 px-4 text-[11px] text-foreground font-medium">
                            {entry.settledBy || "مسؤول النظام"}
                          </td>

                          <td className="py-3 px-4 text-muted-foreground text-[11px] max-w-xs truncate">
                            {entry.notes}
                          </td>

                          <td className="py-3 px-4">
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 bg-emerald-500/5">
                              <CheckCircle2 className="w-3 h-3" />
                              مورّد ومؤرشف
                            </span>
                          </td>

                          <td className="py-3 px-4 text-end">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setViewArchivedEntry(entry)}
                              title="معاينة إيصال التوريد"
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

        {/* Settle Driver Cash Dialog */}
        <Dialog open={!!settleDriverTarget} onOpenChange={() => setSettleDriverTarget(null)}>
          <DialogContent className="max-w-md">
            <form onSubmit={handleConfirmSettle}>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                    <Coins className="w-5 h-5" />
                  </div>
                  <div>
                    <DialogTitle className="text-base font-bold">
                      تسوية واستلام عهدة الكابتن
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                      {settleDriverTarget?.fullName} · {settleDriverTarget?.vehicleType}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              {settleDriverTarget && (
                <div className="space-y-4 py-3 text-xs">
                  {/* Summary Box */}
                  <div className="p-3.5 rounded-xl border border-border bg-muted/40 space-y-2">
                    <div className="flex items-center justify-between pb-1.5 border-b border-border">
                      <span className="text-muted-foreground">الكابتن:</span>
                      <strong className="text-foreground">{settleDriverTarget.fullName}</strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">إجمالي العهدة الحالية بحوزته:</span>
                      <span className="font-mono font-bold text-amber-600 dark:text-amber-400 text-sm">
                        {formatCurrency(settleDriverTarget.cashInHand)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span>سقف العهدة المسموح:</span>
                      <span className="font-mono">{formatCurrency(settleDriverTarget.maxCashLimit)}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="settle-driver-amount" className="text-xs font-semibold">
                      المبلغ المورّد للخزينة (ل.س) <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="settle-driver-amount"
                      type="number"
                      step="0.5"
                      min={1}
                      max={settleDriverTarget.cashInHand}
                      value={settleAmount}
                      onChange={(e) => setSettleAmount(Number(e.target.value))}
                      className="text-xs font-mono font-bold"
                      required
                    />
                    <div className="flex justify-between items-center text-[11px] text-muted-foreground pt-0.5">
                      <span>الحد الأقصى للتوريد: {formatCurrency(settleDriverTarget.cashInHand)}</span>
                      <button
                        type="button"
                        onClick={() => setSettleAmount(settleDriverTarget.cashInHand)}
                        className="text-primary hover:underline text-[11px]"
                      >
                        توريد كامل المبلغ
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="driver-notes" className="text-xs font-semibold">
                      بيان وملاحظات الاستلام والتوريد
                    </Label>
                    <Textarea
                      id="driver-notes"
                      value={settleNotes}
                      onChange={(e) => setSettleNotes(e.target.value)}
                      rows={2}
                      className="text-xs resize-none"
                      placeholder="مثال: توريد نقدي بالفرع الرئيسي - إيصال استلام خزينة"
                    />
                  </div>
                </div>
              )}

              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSettleDriverTarget(null)}
                  className="text-xs"
                >
                  إلغاء
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  size="sm"
                  className="text-xs bg-amber-600 hover:bg-amber-700 text-white gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تأكيد التوريد والنقل للأرشيف</span>
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* View Archived Driver Deposit Modal */}
        <Dialog open={!!viewArchivedEntry} onOpenChange={() => setViewArchivedEntry(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <DialogTitle className="text-base font-bold">
                    إيصال توريد نقدي مؤرخ
                  </DialogTitle>
                  <DialogDescription className="text-xs font-mono text-muted-foreground mt-0.5">
                    {viewArchivedEntry?.receiptNumber || "DEP-ARCHIVED"}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            {viewArchivedEntry && (
              <div className="space-y-4 py-3 text-xs">
                <div className="p-4 rounded-xl border border-border bg-muted/30 space-y-2.5">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">الكابتن:</span>
                    <strong className="text-foreground">{viewArchivedEntry.driverName}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">المبلغ المستلم والمودع:</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-base">
                      {formatCurrency(viewArchivedEntry.amount)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2">
                    <span className="text-muted-foreground">نوع الحركة:</span>
                    <span className="font-semibold text-foreground">توريد عهدة نقدية للخزينة</span>
                  </div>
                </div>

                <div className="space-y-1.5 p-3 rounded-lg bg-card border border-border text-[11px]">
                  <p>
                    <span className="text-muted-foreground">تاريخ ووقت التوريد: </span>
                    <strong className="font-mono">{formatDate(viewArchivedEntry.createdAt)}</strong>
                  </p>
                  <p>
                    <span className="text-muted-foreground">المسؤول المستلم: </span>
                    <strong>{viewArchivedEntry.settledBy || "أحمد المصراتي (الإدارة العليا)"}</strong>
                  </p>
                  <p>
                    <span className="text-muted-foreground">ملاحظات وبيان التوريد: </span>
                    <span>{viewArchivedEntry.notes}</span>
                  </p>
                </div>
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setViewArchivedEntry(null)}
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
