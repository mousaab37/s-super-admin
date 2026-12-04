import React, { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { KeyRound, RotateCcw, ScrollText } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "../../../components/ui/button";
import { Switch } from "../../../components/ui/switch";
import { Textarea } from "../../../components/ui/textarea";
import { Label } from "../../../components/ui/label";
import { Badge } from "../../../components/ui/badge";
import { ReasonDialog } from "../../../components/shared/ReasonDialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import { DataTable } from "../../../components/shared/DataTable";
import { FilterBar } from "../../../components/shared/FilterBar";
import { StatusBadge } from "../../../components/shared/StatusBadge";
import { ResetPasswordModal } from "../../../components/shared/ResetPasswordModal";
import { DebtBlockedBadge } from "../../finance/components/DebtBlockedBadge";
import { useBlockedDriverIds } from "../../finance/hooks/useBlockedDrivers";
import { useAuthStore } from "../../../store/authStore";
import { formatDate } from "../../../lib/utils";
import { hasPermission } from "../../../lib/roles";
import { driversApi, type DriverAcceptance, type DriverRow } from "../api/driversApi";

interface DriversTableProps {
  drivers: DriverRow[];
  isLoading: boolean;
  error: string | null;
  reload: () => void | Promise<void>;
  /** أقل عدد عروض قبل تطبيق التحذير/الإيقاف (من الإعدادات) */
  minOffers?: number;
}

const LEVEL_TEXT: Record<DriverAcceptance["level"], string> = {
  none: "text-success",
  warning: "text-warning",
  blocked: "text-destructive",
};

function rateText(rate: number | null): string {
  return rate === null ? "—" : `${rate.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
}

const AcceptanceCell: React.FC<{ a: DriverAcceptance | null; minOffers: number }> = ({
  a,
  minOffers,
}) => {
  if (!a) return <span className="text-muted-foreground">—</span>;
  const few = a.counted < minOffers;
  const color = few ? "text-muted-foreground" : LEVEL_TEXT[a.level];
  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`font-medium ${color}`} dir="ltr">
          {rateText(a.rate)}
        </span>
        {a.level === "warning" && <Badge variant="warning">تحذير</Badge>}
        {a.level === "blocked" && <Badge variant="destructive">العروض موقوفة</Badge>}
      </div>
      <p className="text-xs text-muted-foreground">
        {a.accepted} من {a.counted} عرضاً{few ? ` (أقل من ${minOffers} عروض)` : ""}
      </p>
    </div>
  );
};

function connectionOf(d: DriverRow): { status: string; label: string } {
  if (d.activeOrderNumber) return { status: "pending", label: "في مهمة" };
  if (d.isOnline) return { status: "active", label: "متصل" };
  return { status: "inactive", label: "غير متصل" };
}

const DetailRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex items-center justify-between gap-4 py-2 border-b border-border/60 last:border-0 text-sm">
    <span className="text-muted-foreground">{label}</span>
    <span className="font-medium text-foreground text-end">{children}</span>
  </div>
);

export const DriversTable: React.FC<DriversTableProps> = ({
  drivers,
  isLoading,
  error,
  reload,
  minOffers = 10,
}) => {
  const { user: currentAdmin } = useAuthStore();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [viewingDriver, setViewingDriver] = useState<DriverRow | null>(null);
  const [toggleTarget, setToggleTarget] = useState<DriverRow | null>(null);
  const [resetTarget, setResetTarget] = useState<DriverRow | null>(null);
  const [acceptanceTarget, setAcceptanceTarget] = useState<DriverRow | null>(null);
  const [isResettingAcceptance, setIsResettingAcceptance] = useState(false);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canToggleActive = hasPermission(currentAdmin, "drivers.toggle_active");
  const canResetPassword = hasPermission(currentAdmin, "drivers.reset_password");
  const canViewLog = hasPermission(currentAdmin, "audit.view");
  const navigate = useNavigate();
  const blockedDriverIds = useBlockedDriverIds();

  const closeToggle = () => {
    if (isSubmitting) return;
    setToggleTarget(null);
    setReason("");
  };

  const confirmToggle = async () => {
    if (!toggleTarget) return;
    const nextActive = !toggleTarget.isActive;
    setIsSubmitting(true);
    try {
      await driversApi.setDriverActive(toggleTarget.id, nextActive, reason);
      toast.success(nextActive ? "تم تنشيط الحساب" : "تم إيقاف الحساب");
      setToggleTarget(null);
      setReason("");
      setViewingDriver(null);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر تغيير حالة الحساب");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetAcceptance = async (reasonText: string): Promise<string | null> => {
    if (!acceptanceTarget) return null;
    setIsResettingAcceptance(true);
    try {
      await driversApi.resetAcceptance(acceptanceTarget.id, reasonText);
      toast.success("تم التصفير");
      setAcceptanceTarget(null);
      setViewingDriver(null);
      await reload();
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : "تعذّر تصفير نسبة القبول";
    } finally {
      setIsResettingAcceptance(false);
    }
  };

  const filteredDrivers = useMemo(
    () =>
      drivers.filter((d) => {
        if (statusFilter === "online") return d.isOnline;
        if (statusFilter === "active") return d.isActive;
        if (statusFilter === "inactive") return !d.isActive;
        if (statusFilter === "blocked_offers") return d.acceptance?.level === "blocked";
        return true;
      }),
    [drivers, statusFilter],
  );

  const columns = useMemo<ColumnDef<DriverRow>[]>(
    () => [
      {
        id: "driver",
        header: "الكابتن",
        enableSorting: false,
        accessorFn: (d) =>
          [d.fullName, d.phone, d.username, d.plateNumber, d.vehicleType].filter(Boolean).join(" "),
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-foreground">{row.original.fullName}</p>
            <p className="text-xs text-muted-foreground" dir="ltr">
              {row.original.phone}
            </p>
          </div>
        ),
      },
      {
        id: "vehicle",
        header: "المركبة",
        enableSorting: false,
        enableGlobalFilter: false,
        meta: { hideOnMobile: true },
        accessorFn: (d) => [d.vehicleType, d.plateNumber].filter(Boolean).join("، ") || "—",
      },
      {
        id: "connection",
        header: "الاتصال",
        enableSorting: false,
        enableGlobalFilter: false,
        accessorFn: (d) => connectionOf(d).label,
        cell: ({ row }) => {
          const c = connectionOf(row.original);
          return <StatusBadge status={c.status} customLabel={c.label} showIcon={false} />;
        },
      },
      {
        id: "account",
        header: "الحالة",
        enableSorting: false,
        enableGlobalFilter: false,
        accessorFn: (d) => (d.isActive ? "نشط" : "موقوف"),
        cell: ({ row }) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge
              status={row.original.isActive ? "active" : "suspended"}
              customLabel={row.original.isActive ? "نشط" : "موقوف"}
              showIcon={false}
            />
            {blockedDriverIds.has(row.original.id) && <DebtBlockedBadge />}
          </div>
        ),
      },
      {
        id: "acceptance",
        header: "نسبة القبول",
        enableSorting: false,
        enableGlobalFilter: false,
        accessorFn: (d) => d.acceptance?.rate ?? -1,
        cell: ({ row }) => <AcceptanceCell a={row.original.acceptance} minOffers={minOffers} />,
      },
    ],
    [blockedDriverIds, minOffers],
  );

  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        data={filteredDrivers}
        isLoading={isLoading}
        isError={Boolean(error)}
        errorMessage="تعذّر تحميل الكباتن."
        searchPlaceholder="بحث بالاسم أو الهاتف أو اللوحة..."
        emptyTitle={
          drivers.length === 0
            ? "لا يوجد كباتن بعد. أضف أول كابتن من زر (إضافة كابتن توصيل جديد)."
            : "لا يوجد كباتن مطابقون لشروط التصفية الحالية."
        }
        onRowClick={setViewingDriver}
        getRowLabel={(d) => `عرض تفاصيل الكابتن ${d.fullName}`}
        toolbarExtra={
          <>
            {error && (
              <Button variant="outline" size="sm" onClick={() => void reload()}>
                إعادة المحاولة
              </Button>
            )}
            <FilterBar
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { id: "all", label: "الكل", count: drivers.length },
                { id: "online", label: "متصل", count: drivers.filter((d) => d.isOnline).length },
                { id: "active", label: "نشط", count: drivers.filter((d) => d.isActive).length },
                { id: "inactive", label: "موقوف", count: drivers.filter((d) => !d.isActive).length },
                {
                  id: "blocked_offers",
                  label: "موقوفة عروضهم",
                  count: drivers.filter((d) => d.acceptance?.level === "blocked").length,
                },
              ]}
            />
          </>
        }
      />

      {/* Driver details */}
      <Dialog open={viewingDriver !== null} onOpenChange={(open) => !open && setViewingDriver(null)}>
        <DialogContent className="sm:max-w-lg">
          {viewingDriver && (
            <>
              <DialogHeader>
                <DialogTitle>{viewingDriver.fullName}</DialogTitle>
                <DialogDescription dir="ltr" className="text-start">
                  {viewingDriver.phone}
                </DialogDescription>
              </DialogHeader>

              <div className="py-1">
                <DetailRow label="التوصيلات المكتملة">{viewingDriver.completedDeliveries}</DetailRow>
                <DetailRow label="اسم المستخدم">
                  <span dir="ltr">{viewingDriver.username ?? "—"}</span>
                </DetailRow>
                <DetailRow label="تاريخ التسجيل">{formatDate(viewingDriver.createdAt)}</DetailRow>
                <DetailRow label="نوع المركبة">{viewingDriver.vehicleType ?? "—"}</DetailRow>
                <DetailRow label="رقم اللوحة">{viewingDriver.plateNumber ?? "—"}</DetailRow>
                <DetailRow label="الحالة الميدانية">
                  {viewingDriver.activeOrderNumber
                    ? `في مهمة توصيل (#${viewingDriver.activeOrderNumber})`
                    : viewingDriver.isOnline && viewingDriver.isActive
                    ? "متاح للطلبات"
                    : "غير متصل"}
                </DetailRow>
                {viewingDriver.isOnline && viewingDriver.onlineSince && (
                  <DetailRow label="متصل منذ">{formatDate(viewingDriver.onlineSince)}</DetailRow>
                )}
                <DetailRow label="نسبة القبول">
                  <AcceptanceCell a={viewingDriver.acceptance} minOffers={minOffers} />
                </DetailRow>
                {viewingDriver.acceptance && (
                  <>
                    <DetailRow label="حالة العروض">
                      {viewingDriver.acceptance.level === "blocked"
                        ? "العروض موقوفة"
                        : viewingDriver.acceptance.level === "warning"
                        ? "تحذير"
                        : "طبيعية"}
                    </DetailRow>
                    <DetailRow label="آخر تصفير">
                      {viewingDriver.acceptance.resetAt
                        ? formatDate(viewingDriver.acceptance.resetAt)
                        : "—"}
                    </DetailRow>
                  </>
                )}
                <DetailRow label="حالة الحساب">
                  {canToggleActive ? (
                    <span className="inline-flex items-center gap-2">
                      <Switch
                        checked={viewingDriver.isActive}
                        onCheckedChange={() => {
                          setReason("");
                          setToggleTarget(viewingDriver);
                        }}
                        aria-label="تنشيط أو إيقاف حساب الكابتن"
                      />
                      <span>{viewingDriver.isActive ? "نشط" : "موقوف"}</span>
                    </span>
                  ) : (
                    <span>{viewingDriver.isActive ? "نشط" : "موقوف"}</span>
                  )}
                </DetailRow>
              </div>

              <DialogFooter className="gap-2 sm:gap-2">
                {canToggleActive && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => setAcceptanceTarget(viewingDriver)}
                  >
                    <RotateCcw className="size-3.5" />
                    تصفير نسبة القبول
                  </Button>
                )}
                {canResetPassword && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => {
                      setResetTarget(viewingDriver);
                      setViewingDriver(null);
                    }}
                  >
                    <KeyRound className="size-3.5" />
                    إعادة تعيين كلمة السر
                  </Button>
                )}
                {canViewLog && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => navigate(`/logs/drivers?driver=${encodeURIComponent(viewingDriver.id)}`)}
                  >
                    <ScrollText className="size-3.5" />
                    السجل
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={() => setViewingDriver(null)}>
                  إغلاق
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ReasonDialog
        open={acceptanceTarget !== null}
        onClose={() => setAcceptanceTarget(null)}
        title={`تصفير نسبة القبول${acceptanceTarget ? ` — ${acceptanceTarget.fullName}` : ""}`}
        description="ستبدأ النسبة من جديد، وتعود العروض إن كانت موقوفة"
        confirmLabel="تصفير نسبة القبول"
        variant="default"
        isPending={isResettingAcceptance}
        onSubmit={handleResetAcceptance}
      />

      {resetTarget && (
        <ResetPasswordModal
          isOpen
          onClose={() => setResetTarget(null)}
          userId={resetTarget.id}
          displayName={resetTarget.fullName}
          username={resetTarget.username}
        />
      )}

      {/* Activate / suspend confirmation */}
      <Dialog open={toggleTarget !== null} onOpenChange={(open) => !open && closeToggle()}>
        <DialogContent className="sm:max-w-md">
          {toggleTarget && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {toggleTarget.isActive ? "إيقاف" : "تنشيط"} حساب {toggleTarget.fullName}
                </DialogTitle>
                {toggleTarget.isActive && (
                  <DialogDescription>
                    لن يستطيع الكابتن تسجيل الدخول أو استلام طلبات، وسيُفصل من الخط فوراً.
                  </DialogDescription>
                )}
              </DialogHeader>
              <div className="space-y-1.5">
                <Label htmlFor="toggle-reason" className="text-sm">
                  السبب (5 أحرف على الأقل)
                </Label>
                <Textarea
                  id="toggle-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  disabled={isSubmitting}
                />
              </div>
              <DialogFooter className="gap-2 sm:gap-2">
                <Button variant="outline" size="sm" onClick={closeToggle} disabled={isSubmitting}>
                  إلغاء
                </Button>
                <Button
                  size="sm"
                  onClick={() => void confirmToggle()}
                  disabled={isSubmitting || reason.trim().length < 5}
                >
                  {isSubmitting ? "جارٍ التنفيذ..." : toggleTarget.isActive ? "إيقاف الحساب" : "تنشيط الحساب"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
