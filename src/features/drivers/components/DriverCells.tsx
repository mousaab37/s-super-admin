import React from "react";
import { Star } from "lucide-react";
import { Badge } from "../../../components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { APP_LOCALE } from "../../../lib/utils";
import type { VehicleType } from "../../vehicles/api/vehicleTypesApi";
import type { DriverAcceptance, DriverRating, DriverRow } from "../api/driversApi";

export const LEVEL_TEXT: Record<DriverAcceptance["level"], string> = {
  none: "text-success-strong",
  warning: "text-warning-strong",
  blocked: "text-destructive",
};

export function rateText(rate: number | null): string {
  return rate === null ? "—" : `${rate.toLocaleString(APP_LOCALE, { maximumFractionDigits: 1 })}%`;
}

export const AcceptanceCell: React.FC<{ a: DriverAcceptance | null; minOffers: number }> = ({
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

export const RatingCell: React.FC<{ r: DriverRating | null; minCount: number }> = ({ r, minCount }) => {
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
export const isOffersBlocked = (d: DriverRow) =>
  d.acceptance?.level === "blocked" || d.rating?.level === "blocked";

export function connectionOf(d: DriverRow): { status: string; label: string } {
  if (d.activeOrderNumber) return { status: "pending", label: "في مهمة" };
  if (d.isOnline) return { status: "active", label: "متصل" };
  return { status: "inactive", label: "غير متصل" };
}

export const VehicleTypeCell: React.FC<{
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
