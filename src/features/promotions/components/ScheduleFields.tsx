import React from "react";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { ARABIC_WEEKDAYS } from "../utils/promoStatus";

export interface ScheduleValue {
  startDate: string;
  endDate: string;
  weekdays: number[];
  dailyStart: string;
  dailyEnd: string;
}

export const EMPTY_SCHEDULE: ScheduleValue = {
  startDate: "",
  endDate: "",
  weekdays: [],
  dailyStart: "",
  dailyEnd: "",
};

interface ScheduleFieldsProps {
  value: ScheduleValue;
  onChange: (value: ScheduleValue) => void;
}

/** التاريخ والأيام والساعات: مشترك بين الكوبونات وعروض الأصناف وعروض المنصة */
export const ScheduleFields: React.FC<ScheduleFieldsProps> = ({ value, onChange }) => {
  const patch = (partial: Partial<ScheduleValue>) => onChange({ ...value, ...partial });

  return (
    <div className="p-3.5 bg-muted/20 rounded-lg border border-border/60 space-y-3">
      <span className="text-xs font-bold text-foreground block">
        الجدولة الزمنية (توقيت دمشق)
      </span>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="schedule-start-date" className="text-xs">
            تاريخ البدء
          </Label>
          <Input
            id="schedule-start-date"
            type="date"
            value={value.startDate}
            onChange={(e) => patch({ startDate: e.target.value })}
            className="text-xs"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="schedule-end-date" className="text-xs">
            تاريخ الانتهاء (اتركه فارغاً إن كان دائماً)
          </Label>
          <Input
            id="schedule-end-date"
            type="date"
            value={value.endDate}
            onChange={(e) => patch({ endDate: e.target.value })}
            className="text-xs"
          />
        </div>
      </div>

      <div className="space-y-1.5 pt-1">
        <Label className="text-xs">أيام الأسبوع السارية (اتركها فارغة لكل الأيام):</Label>
        <div className="flex flex-wrap gap-1.5">
          {ARABIC_WEEKDAYS.map((day) => {
            const isSelected = value.weekdays.includes(day.index);
            return (
              <button
                key={day.index}
                type="button"
                onClick={() =>
                  patch({
                    weekdays: isSelected
                      ? value.weekdays.filter((d) => d !== day.index)
                      : [...value.weekdays, day.index],
                  })
                }
                className={`px-2.5 py-1 text-xs rounded-lg border transition-all ${
                  isSelected
                    ? "bg-primary text-primary-foreground border-primary font-bold"
                    : "bg-background text-muted-foreground border-border hover:bg-muted"
                }`}
              >
                {day.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 pt-1 max-w-sm">
        <div className="space-y-1.5">
          <Label htmlFor="schedule-daily-start" className="text-xs">
            ساعة البدء اليومية
          </Label>
          <Input
            id="schedule-daily-start"
            type="time"
            value={value.dailyStart}
            onChange={(e) => patch({ dailyStart: e.target.value })}
            className="text-xs font-mono"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="schedule-daily-end" className="text-xs">
            ساعة الانتهاء اليومية
          </Label>
          <Input
            id="schedule-daily-end"
            type="time"
            value={value.dailyEnd}
            onChange={(e) => patch({ dailyEnd: e.target.value })}
            className="text-xs font-mono"
          />
        </div>
      </div>
    </div>
  );
};
