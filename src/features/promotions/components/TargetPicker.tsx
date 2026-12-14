import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Label } from "../../../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { promotionsApi } from "../api/promotionsApi";
import { restaurantsSupabaseApi } from "../../restaurants/api/restaurantsSupabaseApi";

export type TargetKind = "restaurant" | "category" | "coupon" | "platform_offer";

export const TARGET_KIND_LABELS: Record<TargetKind, string> = {
  restaurant: "مطعم",
  category: "تصنيف",
  coupon: "كوبون",
  platform_offer: "عرض منصة",
};

interface Option {
  id: string;
  label: string;
  usable: boolean;
}

const notExpired = (end?: string | null) => !end || new Date(end) > new Date();

async function loadOptions(kind: TargetKind): Promise<Option[]> {
  if (kind === "restaurant") {
    const res = await restaurantsSupabaseApi.getRestaurants();
    if (res.error) throw res.error;
    return res.data.map((r) => ({ id: r.id, label: r.restaurantName, usable: true }));
  }
  if (kind === "category") {
    const res = await promotionsApi.getCategories();
    if (res.error) throw res.error;
    return res.data.map((c) => ({ id: c.id, label: c.name, usable: true }));
  }
  if (kind === "coupon") {
    const res = await promotionsApi.getCoupons();
    if (res.error) throw res.error;
    return res.data.map((c) => ({
      id: c.id,
      label: `${c.title && c.title !== c.code ? `${c.title} (${c.code})` : c.code}${c.appliesTo === "delivery" ? " (على التوصيل)" : ""}`,
      usable: c.visibility === "PUBLIC" && c.isActive && notExpired(c.endDate),
    }));
  }
  const res = await promotionsApi.getPlatformOffers();
  if (res.error) throw res.error;
  return res.data.map((o) => ({ id: o.id, label: o.title, usable: o.isActive && notExpired(o.validUntil) }));
}

export const useTargetOptions = (kind: TargetKind) =>
  useQuery({
    queryKey: ["target-picker", kind],
    queryFn: () => loadOptions(kind),
  });

interface TargetPickerProps {
  kind: TargetKind;
  value: string;
  onChange: (id: string) => void;
}

export const TargetPicker: React.FC<TargetPickerProps> = ({ kind, value, onChange }) => {
  const { data, isLoading, isError } = useTargetOptions(kind);
  const all = data ?? [];
  // the current selection stays visible even if no longer usable
  const options = all.filter((o) => o.usable || o.id === value);
  const usableCount = all.filter((o) => o.usable).length;

  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-semibold">اختر {TARGET_KIND_LABELS[kind]}</Label>
      <Select value={value} onValueChange={onChange} disabled={isLoading}>
        <SelectTrigger className="text-xs">
          <SelectValue placeholder={isLoading ? "جارٍ التحميل..." : `اختر ${TARGET_KIND_LABELS[kind]}`} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.id} value={o.id} className="text-xs">
              {o.label}
              {o.usable ? "" : " — منتهٍ/غير متاح"}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {isError && <p className="text-xs text-destructive">تعذّر تحميل القائمة</p>}
      {!isLoading && !isError && usableCount === 0 && (
        <p className="text-xs text-muted-foreground">
          {kind === "coupon"
            ? "لا توجد كوبونات عامة فعّالة"
            : kind === "platform_offer"
              ? "لا توجد عروض منصة فعّالة"
              : "لا توجد عناصر متاحة"}
        </p>
      )}
    </div>
  );
};
