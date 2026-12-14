import React from "react";
import { Label } from "../../../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import type { PlatformOfferScope } from "../../../types";
import type { ScopeValue } from "../utils/platformOfferScope";

interface Option {
  id: string;
  name: string;
}

interface Props {
  value: ScopeValue;
  onChange: (v: ScopeValue) => void;
  categories: Option[];
  restaurants: Option[];
  areas: (Option & { isActive: boolean })[];
}

const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

function CheckList({ label, items, selected, onToggle }: { label: string; items: Option[]; selected: string[]; onToggle: (id: string) => void }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">
        {label} ({selected.length} محدد)
      </Label>
      <div className="max-h-40 overflow-y-auto rounded-md border bg-background p-2 space-y-1">
        {items.map((r) => (
          <label key={r.id} className="flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={selected.includes(r.id)} onChange={() => onToggle(r.id)} />
            <span>{r.name}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

/** حقول النطاق المشتركة: كل المنصة / تصنيف / مطاعم مختارة / مناطق مختارة */
export const ScopeFields: React.FC<Props> = ({ value, onChange, categories, restaurants, areas }) => {
  const patch = (p: Partial<ScopeValue>) => onChange({ ...value, ...p });
  return (
    <div className="p-3.5 bg-muted/20 rounded-lg border border-border/60 space-y-3">
      <span className="text-xs font-bold text-foreground block">نطاق العرض</span>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="scope-kind" className="text-xs">
            النطاق
          </Label>
          <Select value={value.scope} onValueChange={(v) => patch({ scope: v as PlatformOfferScope })}>
            <SelectTrigger id="scope-kind" className="text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل المنصة</SelectItem>
              <SelectItem value="category">تصنيف</SelectItem>
              <SelectItem value="restaurants">مطاعم مختارة</SelectItem>
              <SelectItem value="areas">مناطق مختارة</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {value.scope === "category" && (
          <div className="space-y-1.5">
            <Label htmlFor="scope-category" className="text-xs">
              التصنيف
            </Label>
            <Select value={value.categoryId} onValueChange={(v) => patch({ categoryId: v })}>
              <SelectTrigger id="scope-category" className="text-xs">
                <SelectValue placeholder="اختر التصنيف" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {value.scope === "restaurants" && (
        <CheckList
          label="المطاعم"
          items={restaurants}
          selected={value.restaurantIds}
          onToggle={(id) => patch({ restaurantIds: toggle(value.restaurantIds, id) })}
        />
      )}
      {value.scope === "areas" && (
        <CheckList
          label="المناطق"
          items={areas.filter((a) => a.isActive || value.areaIds.includes(a.id))}
          selected={value.areaIds}
          onToggle={(id) => patch({ areaIds: toggle(value.areaIds, id) })}
        />
      )}
    </div>
  );
};
