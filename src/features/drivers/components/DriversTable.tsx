import React, { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Eye, KeyRound, MoreVertical, Pencil, ScrollText } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "../../../components/ui/button";
import { Textarea } from "../../../components/ui/textarea";
import { Label } from "../../../components/ui/label";
import { Avatar } from "../../../components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../../components/ui/dropdown-menu";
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
import { hasPermission } from "../../../lib/roles";
import { useVehicleTypes } from "../../vehicles/hooks/useVehicleTypes";
import { driversApi, type DriverRow } from "../api/driversApi";
import { AcceptanceCell, RatingCell, connectionOf, isOffersBlocked } from "./DriverCells";
import { DriverDetailsSheet } from "./DriverDetailsSheet";
import { EditDriverDialog } from "./EditDriverDialog";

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
  const navigate = useNavigate();
  const blockedDriverIds = useBlockedDriverIds();
  const { data: vehicleTypes } = useVehicleTypes();

  const [statusFilter, setStatusFilter] = useState<string>("all");
  // Ids, not rows: the open sheet / dialogs follow the list after every reload.
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [toggleTarget, setToggleTarget] = useState<DriverRow | null>(null);
  const [resetTarget, setResetTarget] = useState<DriverRow | null>(null);
  const [acceptanceTarget, setAcceptanceTarget] = useState<DriverRow | null>(null);
  const [isResettingAcceptance, setIsResettingAcceptance] = useState(false);
  const [ratingTarget, setRatingTarget] = useState<DriverRow | null>(null);
  const [isUnblockingRating, setIsUnblockingRating] = useState(false);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingVehicle, setIsSavingVehicle] = useState(false);

  const perms = {
    toggleActive: hasPermission(currentAdmin, "drivers.toggle_active"),
    resetPassword: hasPermission(currentAdmin, "drivers.reset_password"),
    edit: hasPermission(currentAdmin, "drivers.edit"),
    viewRatings: hasPermission(currentAdmin, "ratings.view"),
    viewLog: hasPermission(currentAdmin, "audit.view"),
  };

  const viewingDriver = drivers.find((d) => d.id === viewingId) ?? null;
  const editDriver = drivers.find((d) => d.id === editId) ?? null;

  const openLog = (d: DriverRow) => navigate(`/logs/drivers?driver=${encodeURIComponent(d.id)}`);
  const startResetPassword = (d: DriverRow) => {
    setEditId(null);
    setViewingId(null);
    setResetTarget(d);
  };

  const changeVehicleType = async (driver: DriverRow, typeId: string) => {
    if (isSavingVehicle || typeId === driver.vehicleTypeId) return;
    setIsSavingVehicle(true);
    try {
      await driversApi.setDriverVehicleType(driver.id, typeId);
      toast.success("تم تغيير نوع المركبة");
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر تغيير نوع المركبة");
    } finally {
      setIsSavingVehicle(false);
    }
  };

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
      setViewingId(null);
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
      setViewingId(null);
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
      setViewingId(null);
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
          <div className="flex items-center gap-3 min-w-[11rem]">
            <Avatar size="md" fallback={row.original.fullName.trim().charAt(0)} />
            <div className="min-w-0">
              <p className="font-medium text-foreground truncate">{row.original.fullName}</p>
              <p className="text-xs text-muted-foreground" dir="ltr">
                {row.original.phone || "—"}
              </p>
            </div>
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
        cell: ({ row }) => (
          <div className="text-sm">
            <p className="text-foreground">{row.original.vehicleType ?? "—"}</p>
            {row.original.plateNumber && (
              <p className="text-xs text-muted-foreground" dir="ltr">
                {row.original.plateNumber}
              </p>
            )}
          </div>
        ),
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
        meta: { hideOnMobile: true },
        accessorFn: (d) => d.acceptance?.rate ?? -1,
        cell: ({ row }) => <AcceptanceCell a={row.original.acceptance} minOffers={minOffers} />,
      },
      {
        id: "rating",
        header: "التقييم",
        enableSorting: false,
        enableGlobalFilter: false,
        meta: { hideOnMobile: true },
        accessorFn: (d) => d.rating?.avgRating ?? -1,
        cell: ({ row }) => <RatingCell r={row.original.rating} minCount={ratingMinCount} />,
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        enableGlobalFilter: false,
        cell: ({ row }) => {
          const d = row.original;
          return (
            <div onClick={(e) => e.stopPropagation()}>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="ghost" size="icon" aria-label="إجراءات">
                    <MoreVertical className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem onClick={() => setViewingId(d.id)}>
                    <Eye className="size-3.5" />
                    عرض التفاصيل
                  </DropdownMenuItem>
                  {perms.edit && (
                    <DropdownMenuItem onClick={() => setEditId(d.id)}>
                      <Pencil className="size-3.5" />
                      تعديل البيانات
                    </DropdownMenuItem>
                  )}
                  {perms.resetPassword && (
                    <DropdownMenuItem onClick={() => startResetPassword(d)}>
                      <KeyRound className="size-3.5" />
                      تغيير كلمة السر
                    </DropdownMenuItem>
                  )}
                  {perms.viewLog && (
                    <DropdownMenuItem onClick={() => openLog(d)}>
                      <ScrollText className="size-3.5" />
                      السجل
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [blockedDriverIds, minOffers, ratingMinCount, perms.edit, perms.resetPassword, perms.viewLog],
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
        onRowClick={(d) => setViewingId(d.id)}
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

      <DriverDetailsSheet
        driver={viewingDriver}
        onClose={() => setViewingId(null)}
        vehicleTypes={vehicleTypes ?? []}
        minOffers={minOffers}
        ratingMinCount={ratingMinCount}
        ratingGraceCount={ratingGraceCount}
        perms={perms}
        isSavingVehicle={isSavingVehicle}
        onChangeVehicle={(d, id) => void changeVehicleType(d, id)}
        onEdit={(d) => setEditId(d.id)}
        onToggleActive={(d) => {
          setReason("");
          setToggleTarget(d);
        }}
        onResetAcceptance={setAcceptanceTarget}
        onUnblockRating={setRatingTarget}
        onResetPassword={startResetPassword}
        onOpenRatings={(d) => navigate(`/ratings?type=driver&target=${encodeURIComponent(d.id)}`)}
        onOpenLog={openLog}
      />

      <EditDriverDialog
        driver={editDriver}
        onClose={() => setEditId(null)}
        onSaved={() => reload()}
        onResetPassword={perms.resetPassword ? startResetPassword : undefined}
      />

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
