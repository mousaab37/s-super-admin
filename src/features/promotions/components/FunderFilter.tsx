import React from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import type { PromoFunder } from "../../../types";

export type FunderFilterValue = "all" | PromoFunder;

interface FunderFilterProps {
  value: FunderFilterValue;
  onChange: (value: FunderFilterValue) => void;
  noun: "كوبونات" | "عروض" | "حملات";
}

export const FunderFilter: React.FC<FunderFilterProps> = ({ value, onChange, noun }) => (
  <div className="w-[170px]">
    <Select value={value} onValueChange={(v) => onChange(v as FunderFilterValue)}>
      <SelectTrigger className="text-xs h-9">
        <SelectValue placeholder="الجهة الممولة" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">الكل</SelectItem>
        <SelectItem value="platform">{noun} المنصة</SelectItem>
        <SelectItem value="restaurant">{noun} المطاعم</SelectItem>
      </SelectContent>
    </Select>
  </div>
);
