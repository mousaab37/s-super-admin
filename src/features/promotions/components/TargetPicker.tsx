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
}

async function loadOptions(kind: TargetKind): Promise<Option[]> {
  if (kind === "restaurant") {
    const res = await restaurantsSupabaseApi.getRestaurants();
    if (res.error) throw res.error;
    return res.data.map((r) => ({ id: r.id, label: r.restaurantName }));
  }
  if (kind === "category") {
    const res = await promotionsApi.getCategories();
    if (res.error) throw res.error;
    return res.data.map((c) => ({ id: c.id, label: c.name }));
  }
  if (kind === "coupon") {
    const res = await promotionsApi.getCoupons();
    if (res.error) throw res.error;
    return res.data.map((c) => ({
      id: c.id,
      label: `${c.title && c.title !== c.code ? `${c.title} (${c.code})` : c.code}${c.isActive ? "" : " - غير مفعّل"}`,
    }));
  }
  const res = await promotionsApi.getPlatformOffers();
  if (res.error) throw res.error;
  return res.data.map((o) => ({ id: o.id, label: `${o.title}${o.isActive ? "" : " - غير مفعّل"}` }));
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
  const options = data ?? [];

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
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {isError && <p className="text-xs text-destructive">تعذّر تحميل القائمة</p>}
      {!isLoading && !isError && options.length === 0 && (
        <p className="text-xs text-muted-foreground">لا توجد عناصر متاحة</p>
      )}
    </div>
  );
};
