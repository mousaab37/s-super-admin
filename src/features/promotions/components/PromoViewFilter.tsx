import React from "react";
import { Tabs, TabsList, TabsTrigger } from "../../../components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import type { PromoDerivedStatus } from "../../../types";

export type PromoView = "current" | "archived";

export const PromoViewTabs: React.FC<{
  value: PromoView;
  onChange: (view: PromoView) => void;
  currentCount: number;
  archivedCount: number;
}> = ({ value, onChange, currentCount, archivedCount }) => (
  <Tabs value={value} onValueChange={(v) => onChange(v as PromoView)}>
    <TabsList>
      <TabsTrigger value="current">الحالية ({currentCount})</TabsTrigger>
      <TabsTrigger value="archived">المؤرشفة ({archivedCount})</TabsTrigger>
    </TabsList>
  </Tabs>
);

export const PromoStatusSelect: React.FC<{
  view: PromoView;
  value: "all" | PromoDerivedStatus;
  onChange: (value: "all" | PromoDerivedStatus) => void;
}> = ({ view, value, onChange }) => (
  <div className="w-[150px]">
    <Select value={value} onValueChange={(v) => onChange(v as "all" | PromoDerivedStatus)}>
      <SelectTrigger className="text-xs h-9">
        <SelectValue placeholder="الحالة" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">كافة الحالات</SelectItem>
        {view === "current" ? (
          <>
            <SelectItem value="ACTIVE">نشط وسارٍ</SelectItem>
            <SelectItem value="SCHEDULED">مجدول</SelectItem>
          </>
        ) : (
          <>
            <SelectItem value="PAUSED">موقوف</SelectItem>
            <SelectItem value="EXPIRED">منتهي الصلاحية</SelectItem>
            <SelectItem value="EXHAUSTED">نفدت الميزانية/الحد</SelectItem>
          </>
        )}
      </SelectContent>
    </Select>
  </div>
);
