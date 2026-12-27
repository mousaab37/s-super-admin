import React from "react";
import { KeyRound, Pencil, RotateCcw, ScrollText, ShieldCheck, Star } from "lucide-react";
import { Avatar } from "../../../components/ui/avatar";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { Switch } from "../../../components/ui/switch";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "../../../components/ui/sheet";
import { StatusBadge } from "../../../components/shared/StatusBadge";
import { formatDate } from "../../../lib/utils";
import type { VehicleType } from "../../vehicles/api/vehicleTypesApi";
import type { DriverRow } from "../api/driversApi";
import { AcceptanceCell, RatingCell, VehicleTypeCell, rateText } from "./DriverCells";

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex items-start justify-between gap-4 py-2.5 text-sm border-b border-border/60 last:border-0">
    <span className="shrink-0 text-muted-foreground">{label}</span>
    <div className="min-w-0 text-end font-medium text-foreground break-words">{children}</div>
  </div>
);

const Section: React.FC<{ title: string; action?: React.ReactNode; children: React.ReactNode }> = ({
  title,
  action,
  children,
}) => (
  <section className="rounded-lg border border-border bg-background px-4 py-3">
    <div className="mb-1 flex items-center justify-between gap-2">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {action}
    </div>
    {children}
  </section>
);

const Stat: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="rounded-lg border border-border bg-muted/30 p-3 text-center">
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">{children}</p>
  </div>
);

const levelText = (level: string, blockedText: string) =>
  level === "blocked" ? blockedText : level === "warning" ? "تحذير" : "طبيعية";

export interface DriverDetailsSheetProps {
  driver: DriverRow | null;
  onClose: () => void;
  vehicleTypes: VehicleType[];
  minOffers: number;
  ratingMinCount: number;
  ratingGraceCount: number;
  perms: {
    toggleActive: boolean;
    resetPassword: boolean;
    edit: boolean;
    viewRatings: boolean;
    viewLog: boolean;
  };
  isSavingVehicle: boolean;
  onChangeVehicle: (driver: DriverRow, typeId: string) => void;
  onEdit: (driver: DriverRow) => void;
  onToggleActive: (driver: DriverRow) => void;
  onResetAcceptance: (driver: DriverRow) => void;
  onUnblockRating: (driver: DriverRow) => void;
  onResetPassword: (driver: DriverRow) => void;
  onOpenRatings: (driver: DriverRow) => void;
  onOpenLog: (driver: DriverRow) => void;
}

export const DriverDetailsSheet: React.FC<DriverDetailsSheetProps> = (p) => {
  const d = p.driver;
  return (
    <Sheet open={d !== null} onOpenChange={(open) => !open && p.onClose()}>
      <SheetContent side="start" className="w-full sm:max-w-lg overflow-y-auto p-4 sm:p-6">
        {d && (
          <div className="space-y-4">
            <SheetHeader className="pe-8">
              <div className="flex items-center gap-3">
                <Avatar size="xl" fallback={d.fullName.trim().charAt(0)} />
                <div className="min-w-0">
                  <SheetTitle className="truncate">{d.fullName}</SheetTitle>
                  <SheetDescription dir="ltr" className="text-start">
                    {d.phone || "—"}
                  </SheetDescription>
                  <p className="text-xs text-muted-foreground" dir="ltr">
                    {d.username ? `@${d.username}` : "—"}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <StatusBadge
                  status={d.isActive ? "active" : "suspended"}
                  customLabel={d.isActive ? "نشط" : "موقوف"}
                  showIcon={false}
                />
                <StatusBadge
                  status={d.isOnline ? "active" : "inactive"}
                  customLabel={d.isOnline ? "متصل" : "غير متصل"}
                  showIcon={false}
                />
                {d.activeOrderNumber && (
                  <Badge variant="warning">في مهمة <span dir="ltr">#{d.activeOrderNumber}</span></Badge>
                )}
              </div>
            </SheetHeader>

            <div className="grid grid-cols-3 gap-2">
              <Stat label="التوصيلات المكتملة">{d.completedDeliveries ?? "—"}</Stat>
              <Stat label="نسبة القبول">
                <span dir="ltr">{rateText(d.acceptance?.rate ?? null)}</span>
              </Stat>
              <Stat label="التقييم">
                <span dir="ltr">{d.rating?.avgRating != null ? d.rating.avgRating.toFixed(2) : "—"}</span>
              </Stat>
            </div>

            <Section
              title="بيانات الحساب"
              action={
                p.perms.edit && (
                  <Button variant="outline" size="sm" className="h-7 gap-1.5" onClick={() => p.onEdit(d)}>
                    <Pencil className="size-3.5" />
                    تعديل
                  </Button>
                )
              }
            >
              <Row label="الاسم">{d.fullName}</Row>
              <Row label="الهاتف">
                <span dir="ltr">{d.phone || "—"}</span>
              </Row>
              <Row label="اسم المستخدم">
                <span dir="ltr">{d.username ?? "—"}</span>
              </Row>
              <Row label="تاريخ التسجيل">{formatDate(d.createdAt)}</Row>
            </Section>

            <Section title="المركبة">
              <Row label="النوع">
                <VehicleTypeCell
                  driver={d}
                  types={p.vehicleTypes}
                  canEdit={p.perms.edit}
                  saving={p.isSavingVehicle}
                  onChange={(id) => p.onChangeVehicle(d, id)}
                />
              </Row>
              <Row label="رقم اللوحة">
                <span dir="ltr">{d.plateNumber ?? "—"}</span>
              </Row>
            </Section>

            <Section title="الأداء والقيود">
              <Row label="نسبة القبول">
                <AcceptanceCell a={d.acceptance} minOffers={p.minOffers} />
              </Row>
              {d.acceptance && (
                <>
                  <Row label="حالة العروض">{levelText(d.acceptance.level, "العروض موقوفة")}</Row>
                  <Row label="آخر تصفير">{d.acceptance.resetAt ? formatDate(d.acceptance.resetAt) : "—"}</Row>
                </>
              )}
              <Row label="التقييم">
                <RatingCell r={d.rating} minCount={p.ratingMinCount} />
              </Row>
              {d.rating && (
                <>
                  <Row label="حالة التقييم">{levelText(d.rating.level, "العروض موقوفة بالتقييم")}</Row>
                  <Row label="آخر رفع حظر">{d.rating.unblockedAt ? formatDate(d.rating.unblockedAt) : "—"}</Row>
                  {d.rating.sinceUnblock !== null && (
                    <Row label="فرصة بعد رفع الحظر">
                      {d.rating.sinceUnblock} من {p.ratingGraceCount}
                    </Row>
                  )}
                </>
              )}
            </Section>

            <Section title="حالة الحساب">
              <Row label="الحساب">
                {p.perms.toggleActive ? (
                  <span className="inline-flex items-center gap-2">
                    <Switch
                      checked={d.isActive}
                      onCheckedChange={() => p.onToggleActive(d)}
                      aria-label="تنشيط أو إيقاف حساب الكابتن"
                    />
                    <span>{d.isActive ? "نشط" : "موقوف"}</span>
                  </span>
                ) : (
                  <span>{d.isActive ? "نشط" : "موقوف"}</span>
                )}
              </Row>
              {d.isOnline && d.onlineSince && <Row label="متصل منذ">{formatDate(d.onlineSince)}</Row>}
            </Section>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {p.perms.toggleActive && (
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => p.onResetAcceptance(d)}>
                  <RotateCcw className="size-3.5" />
                  تصفير نسبة القبول
                </Button>
              )}
              {p.perms.toggleActive && d.rating?.level === "blocked" && (
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => p.onUnblockRating(d)}>
                  <ShieldCheck className="size-3.5" />
                  رفع حظر التقييم
                </Button>
              )}
              {p.perms.viewRatings && (
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => p.onOpenRatings(d)}>
                  <Star className="size-3.5" />
                  تقييماته
                </Button>
              )}
              {p.perms.resetPassword && (
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => p.onResetPassword(d)}>
                  <KeyRound className="size-3.5" />
                  تغيير كلمة السر
                </Button>
              )}
              {p.perms.viewLog && (
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => p.onOpenLog(d)}>
                  <ScrollText className="size-3.5" />
                  السجل
                </Button>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};
