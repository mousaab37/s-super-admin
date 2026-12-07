import React, { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { KeyRound, RotateCcw, ScrollText, Star, ShieldCheck } from "lucide-react";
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
import { APP_LOCALE, formatDate } from "../../../lib/utils";
import { hasPermission } from "../../../lib/roles";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import type { VehicleType } from "../../vehicles/api/vehicleTypesApi";
import { useVehicleTypes } from "../../vehicles/hooks/useVehicleTypes";
import { driversApi, type DriverAcceptance, type DriverRating, type DriverRow } from "../api/driversApi";

interface DriversTableProps {
  drivers: DriverRow[];
  isLoading: boolean;
  error: string | null;
  reload: () => void | Promise<void>;
  /** أقل عدد عروض قبل تطبيق التحذير/الإيقاف (من الإعدادات) */
  minOffers?: number;
  /** أقل عدد تقييمات قبل تطبيق التحذير/الإيقاف (من الإعدادات) */
  ratingMinCount?: number;
  /** عدد التقييمات الجديدة المسموحة بعد رفع الحظر (من الإعدادات) */
  ratingGraceCount?: number;
  /** نص بحث أولي (من الرابط) */
  initialSearch?: string;
}

const LEVEL_TEXT: Record<DriverAcceptance["level"], string> = {
  none: "text-success",
  warning: "text-warning",
  blocked: "text-destructive",
};

function rateText(rate: number | null): string {
  return rate === null ? "—" : `${rate.toLocaleString(APP_LOCALE, { maximumFractionDigits: 1 })}%`;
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

const RatingCell: React.FC<{ r: DriverRating | null; minCount: number }> = ({ r, minCount }) => {
  if (!r || r.avgRating === null) return <span className="text-muted-foreground">—</span>;
  const few = r.ratingCount < minCount;
  const color = few ? "text-muted-foreground" : LEVEL_TEXT[r.level];
  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`inline-flex items-center gap-1 font-medium ${color}`} dir="ltr">
          <Star className="size-3.5 fill-current" />
          {r.avgRating.toFixed(2)} ({r.ratingCount})
        </span>
        {r.level === "warning" && <Badge variant="warning">تحذير</Badge>}
        {r.level === "blocked" && <Badge variant="destructive">العروض موقوفة (تقييم)</Badge>}
      </div>
      {few && <p className="text-xs text-muted-foreground">(أقل من {minCount})</p>}
    </div>
  );
};

/** العروض موقوفة بنسبة القبول أو بالتقييم */
const isOffersBlocked = (d: DriverRow) =>
  d.acceptance?.level === "blocked" || d.rating?.level === "blocked";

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

const VehicleTypeCell: React.FC<{
  driver: DriverRow;
  types: VehicleType[];
  canEdit: boolean;
  saving: boolean;
  onChange: (typeId: string) => void;
}> = ({ driver, types, canEdit, saving, onChange }) => {
  const current = driver.vehicleTypeId ? types.find((t) => t.id === driver.vehicleTypeId) : undefined;
  const label = current?.name ?? driver.vehicleType ?? "—";
  const options = types.filter((t) => t.isActive || t.id === driver.vehicleTypeId);
  const badge = driver.vehicleTypeId ? (
    current && !current.isActive ? <Badge variant="warning">معطّل</Badge> : null
  ) : driver.vehicleType ? (
    <Badge variant="warning">غير موحّد</Badge>
  ) : null;

  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-2">
      {canEdit ? (
        <Select
          value={driver.vehicleTypeId ?? ""}
          onValueChange={onChange}
          disabled={saving || options.length === 0}
        >
          <SelectTrigger className="h-8 w-44 text-xs">
            <SelectValue placeholder={label} />
          </SelectTrigger>
          <SelectContent>
            {options.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <span>{label}</span>
      )}
      {badge}
    </span>
  );
};

export const DriversTable: React.FC<DriversTableProps> = ({
  drivers,
  isLoading,
  error,
  reload,
  minOffers = 10,
  ratingMinCount = 10,
  ratingGraceCount = 20,
  initialSearch,
}) => {
  const { user: currentAdmin } = useAuthStore();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [viewingDriver, setViewingDriver] = useState<DriverRow | null>(null);
  const [toggleTarget, setToggleTarget] = useState<DriverRow | null>(null);
  const [resetTarget, setResetTarget] = useState<DriverRow | null>(null);
  const [acceptanceTarget, setAcceptanceTarget] = useState<DriverRow | null>(null);
  const [isResettingAcceptance, setIsResettingAcceptance] = useState(false);
  const [ratingTarget, setRatingTarget] = useState<DriverRow | null>(null);
  const [isUnblockingRating, setIsUnblockingRating] = useState(false);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canToggleActive = hasPermission(currentAdmin, "drivers.toggle_active");
  const canResetPassword = hasPermission(currentAdmin, "drivers.reset_password");
  const canViewLog = hasPermission(currentAdmin, "audit.view");
  const canEditDriver = hasPermission(currentAdmin, "drivers.edit");
  const { data: vehicleTypes } = useVehicleTypes();
  const [isSavingVehicle, setIsSavingVehicle] = useState(false);

  const changeVehicleType = async (driver: DriverRow, typeId: string) => {
    if (isSavingVehicle || typeId === driver.vehicleTypeId) return;
    setIsSavingVehicle(true);
    try {
      await driversApi.setDriverVehicleType(driver.id, typeId);
      const name = vehicleTypes?.find((t) => t.id === typeId)?.name ?? driver.vehicleType;
      setViewingDriver((cur) =>
        cur && cur.id === driver.id ? { ...cur, vehicleTypeId: typeId, vehicleType: name } : cur,
      );
      toast.success("تم تغيير نوع المركبة");
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر تغيير نوع المركبة");
    } finally {
      setIsSavingVehicle(false);
    }
  };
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

  const handleUnblockRating = async (reasonText: string): Promise<string | null> => {
    if (!ratingTarget) return null;
    setIsUnblockingRating(true);
    try {
      await driversApi.unblockRating(ratingTarget.id, reasonText);
      toast.success("تم رفع حظر التقييم");
      setRatingTarget(null);
      setViewingDriver(null);
      await reload();
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : "تعذّر رفع حظر التقييم";
    } finally {
      setIsUnblockingRating(false);
    }
  };

  const filteredDrivers = useMemo(
    () =>
      drivers.filter((d) => {
        if (statusFilter === "online") return d.isOnline;
        if (statusFilter === "active") return d.isActive;
        if (statusFilter === "inactive") return !d.isActive;
        if (statusFilter === "blocked_offers") return isOffersBlocked(d);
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
      {
        id: "rating",
        header: "التقييم",
        enableSorting: false,
        enableGlobalFilter: false,
        accessorFn: (d) => d.rating?.avgRating ?? -1,
        cell: ({ row }) => <RatingCell r={row.original.rating} minCount={ratingMinCount} />,
      },
    ],
    [blockedDriverIds, minOffers, ratingMinCount],
  );

  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        data={filteredDrivers}
        initialSearch={initialSearch}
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
                  count: drivers.filter(isOffersBlocked).length,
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
                <DetailRow label="نوع المركبة">
                  <VehicleTypeCell
                    driver={viewingDriver}
                    types={vehicleTypes ?? []}
                    canEdit={canEditDriver}
                    saving={isSavingVehicle}
                    onChange={(id) => void changeVehicleType(viewingDriver, id)}
                  />
                </DetailRow>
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
                <DetailRow label="التقييم">
                  <RatingCell r={viewingDriver.rating} minCount={ratingMinCount} />
                </DetailRow>
                {viewingDriver.rating && (
                  <>
                    <DetailRow label="حالة التقييم">
                      {viewingDriver.rating.level === "blocked"
                        ? "العروض موقوفة بالتقييم"
                        : viewingDriver.rating.level === "warning"
                        ? "تحذير"
                        : "طبيعية"}
                    </DetailRow>
                    <DetailRow label="آخر رفع حظر">
                      {viewingDriver.rating.unblockedAt
                        ? formatDate(viewingDriver.rating.unblockedAt)
                        : "—"}
                    </DetailRow>
                    {viewingDriver.rating.sinceUnblock !== null && (
                      <DetailRow label="فرصة بعد رفع الحظر">
                        {viewingDriver.rating.sinceUnblock} من {ratingGraceCount}
                      </DetailRow>
                    )}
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
                {canToggleActive && viewingDriver.rating?.level === "blocked" && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => setRatingTarget(viewingDriver)}
                  >
                    <ShieldCheck className="size-3.5" />
                    رفع حظر التقييم
                  </Button>
                )}
                {hasPermission(currentAdmin, "ratings.view") && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() =>
                      navigate(`/ratings?type=driver&target=${encodeURIComponent(viewingDriver.id)}`)
                    }
                  >
                    <Star className="size-3.5" />
                    تقييماته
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

      <ReasonDialog
        open={ratingTarget !== null}
        onClose={() => setRatingTarget(null)}
        title={`رفع حظر التقييم${ratingTarget ? ` — ${ratingTarget.fullName}` : ""}`}
        description={`يأخذ الكابتن فرصة ${ratingGraceCount} تقييماً جديداً قبل أن يُحظر مرة أخرى. المتوسط لا يتغير`}
        confirmLabel="رفع الحظر"
        variant="default"
        isPending={isUnblockingRating}
        onSubmit={handleUnblockRating}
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
