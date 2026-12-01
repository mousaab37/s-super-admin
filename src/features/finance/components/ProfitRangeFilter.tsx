import React from "react";
import { FilterBar } from "../../../components/shared/FilterBar";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { RANGE_PRESET_LABELS_AR, type RangePreset, type RangeSelection } from "../profitRange";

interface ProfitRangeFilterProps {
  value: RangeSelection;
  onChange: (value: RangeSelection) => void;
}

const PRESET_ORDER: RangePreset[] = ["today", "7d", "30d", "all", "custom"];

export const ProfitRangeFilter: React.FC<ProfitRangeFilterProps> = ({ value, onChange }) => (
  <div className="flex flex-wrap items-end gap-3">
    <FilterBar<RangePreset>
      ariaLabel="الفترة"
      value={value.preset}
      onChange={(preset) => onChange({ ...value, preset })}
      options={PRESET_ORDER.map((id) => ({ id, label: RANGE_PRESET_LABELS_AR[id] }))}
    />
    {value.preset === "custom" && (
      <>
        <div className="space-y-1.5">
          <Label htmlFor="profit-from" className="text-xs">من تاريخ</Label>
          <Input
            id="profit-from"
            type="date"
            value={value.customFrom}
            max={value.customTo || undefined}
            onChange={(e) => onChange({ ...value, customFrom: e.target.value })}
            className="h-9 w-40"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="profit-to" className="text-xs">إلى تاريخ</Label>
          <Input
            id="profit-to"
            type="date"
            value={value.customTo}
            min={value.customFrom || undefined}
            onChange={(e) => onChange({ ...value, customTo: e.target.value })}
            className="h-9 w-40"
          />
        </div>
      </>
    )}
  </div>
);
