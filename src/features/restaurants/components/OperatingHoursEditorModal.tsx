import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../../../components/ui/dialog";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Switch } from "../../../components/ui/switch";
import { Clock, Copy, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../../../lib/supabase/client";
import { DEFAULT_OPENING_HOURS } from "../../../services/mock/mockStore";
import type { Restaurant, RestaurantOpeningHour } from "../../../types";

interface OperatingHoursEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  restaurant: Restaurant | null;
}

const DAYS_OF_WEEK = [
  { day: 0, label: "الأحد", isWeekend: false },
  { day: 1, label: "الإثنين", isWeekend: false },
  { day: 2, label: "الثلاثاء", isWeekend: false },
  { day: 3, label: "الأربعاء", isWeekend: false },
  { day: 4, label: "الخميس", isWeekend: false },
  { day: 5, label: "الجمعة", isWeekend: true },
  { day: 6, label: "السبت", isWeekend: false },
];

export const OperatingHoursEditorModal: React.FC<OperatingHoursEditorModalProps> = ({
  isOpen,
  onClose,
  restaurant,
}) => {
  const [schedule, setSchedule] = useState<RestaurantOpeningHour[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (restaurant && isOpen) {
      supabase
        .from("restaurant_opening_hours")
        .select("*")
        .eq("restaurant_id", restaurant.id)
        .order("day_of_week", { ascending: true })
        .then(({ data }) => {
          if (data && data.length > 0) {
            setSchedule(
              DAYS_OF_WEEK.map((d) => {
                const found = data.find((r: any) => r.day_of_week === d.day);
                return {
                  id: found?.id ? String(found.id) : `oh_${d.day}`,
                  restaurantId: restaurant.id,
                  dayOfWeek: d.day,
                  startTime: found?.start_time ? found.start_time.slice(0, 5) : "10:00",
                  endTime: found?.end_time ? found.end_time.slice(0, 5) : "23:30",
                  isClosed: Boolean(found?.is_closed),
                };
              })
            );
          } else {
            setSchedule(
              DEFAULT_OPENING_HOURS.map((oh) => ({ ...oh, restaurantId: restaurant.id }))
            );
          }
        });
    }
  }, [restaurant, isOpen]);

  const handleToggleClosed = (dayOfWeek: number) => {
    setSchedule((prev) =>
      prev.map((item) =>
        item.dayOfWeek === dayOfWeek ? { ...item, isClosed: !item.isClosed } : item
      )
    );
  };

  const handleTimeChange = (
    dayOfWeek: number,
    field: "startTime" | "endTime",
    value: string
  ) => {
    setSchedule((prev) =>
      prev.map((item) =>
        item.dayOfWeek === dayOfWeek ? { ...item, [field]: value } : item
      )
    );
  };

  const handleApplyToAll = (sourceDayIndex: number) => {
    const source = schedule.find((s) => s.dayOfWeek === sourceDayIndex);
    if (!source) return;

    setSchedule((prev) =>
      prev.map((item) => ({
        ...item,
        startTime: source.startTime,
        endTime: source.endTime,
      }))
    );
    toast.info(`تم نسخ توقيت (${DAYS_OF_WEEK[sourceDayIndex].label}) إلى كافة الأيام.`);
  };

  const handleResetDefaults = () => {
    if (!restaurant) return;
    setSchedule(
      DEFAULT_OPENING_HOURS.map((oh) => ({ ...oh, restaurantId: restaurant.id }))
    );
    toast.info("تمت استعادة جدول ساعات العمل الافتراضي.");
  };

  const handleSave = async () => {
    if (!restaurant) return;

    setIsSaving(true);
    try {
      const rows = schedule.map((s) => ({
        restaurant_id: restaurant.id,
        day_of_week: s.dayOfWeek,
        start_time: s.startTime ? `${s.startTime}:00` : "10:00:00",
        end_time: s.endTime ? `${s.endTime}:00` : "23:30:00",
        is_closed: Boolean(s.isClosed),
        updated_at: new Date().toISOString(),
      }));

      const { error } = await supabase
        .from("restaurant_opening_hours")
        .upsert(rows, { onConflict: "restaurant_id,day_of_week" });

      if (error) {
        if (error.message.includes("row-level security")) {
          toast.error("ليست لديك صلاحية لهذه العملية.");
          return;
        }
        toast.error(`فشل حفظ ساعات العمل: ${error.message}`);
        return;
      }

      toast.success(`تم حفظ جدول مواعيد وساعات عمل "${restaurant.restaurantName}" في Supabase بنجاح.`);
      onClose();
    } catch (err: any) {
      toast.error(err.message || "فشل الحفظ");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold">
                  جدول ساعات العمل الأسبوعي (7 أيام)
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  {restaurant?.restaurantName} · تنظيم أوقات الفتح والإغلاق لكل يوم من الأحد إلى السبت في Supabase
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4 pt-2 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-lg border bg-muted/20">
              <span className="text-muted-foreground">
                يمكنك تحديد أوقات فتح وإغلاق المطعم أو تعيينه كيوم عطلة مغلق.
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetDefaults}
                className="gap-1 text-xs h-7"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة تعيين الافتراضي</span>
              </Button>
            </div>

            <div className="divide-y border rounded-xl overflow-hidden bg-card">
              {DAYS_OF_WEEK.map((dayInfo) => {
                const daySchedule = schedule.find((s) => s.dayOfWeek === dayInfo.day) || {
                  id: `oh_${dayInfo.day}`,
                  restaurantId: restaurant?.id || "",
                  dayOfWeek: dayInfo.day,
                  startTime: "10:00",
                  endTime: "23:30",
                  isClosed: false,
                };

                return (
                  <div
                    key={dayInfo.day}
                    className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      daySchedule.isClosed ? "bg-muted/40 opacity-75" : "hover:bg-muted/10"
                    }`}
                  >
                    <div className="flex items-center gap-3 w-32 shrink-0">
                      <span className={`font-semibold ${dayInfo.isWeekend ? "text-amber-600" : ""}`}>
                        {dayInfo.label}
                      </span>
                      {dayInfo.isWeekend && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 border border-amber-500/20">
                          عطلة أسبوعية
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 grow">
                      <div className="flex items-center gap-1.5 grow">
                        <Input
                          type="time"
                          value={daySchedule.startTime}
                          disabled={daySchedule.isClosed}
                          onChange={(e) =>
                            handleTimeChange(dayInfo.day, "startTime", e.target.value)
                          }
                          className="w-28 h-8 text-xs font-mono"
                        />
                        <span className="text-muted-foreground">إلى</span>
                        <Input
                          type="time"
                          value={daySchedule.endTime}
                          disabled={daySchedule.isClosed}
                          onChange={(e) =>
                            handleTimeChange(dayInfo.day, "endTime", e.target.value)
                          }
                          className="w-28 h-8 text-xs font-mono"
                        />
                      </div>

                      <div className="flex items-center gap-2 ps-2 border-s">
                        <Switch
                          id={`closed-${dayInfo.day}`}
                          checked={!daySchedule.isClosed}
                          onCheckedChange={() => handleToggleClosed(dayInfo.day)}
                        />
                        <label
                          htmlFor={`closed-${dayInfo.day}`}
                          className="text-[11px] cursor-pointer text-muted-foreground w-12"
                        >
                          {daySchedule.isClosed ? "مغلق" : "مفتوح"}
                        </label>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleApplyToAll(dayInfo.day)}
                      disabled={daySchedule.isClosed}
                      title="تطبيق هذا التوقيت على كافة الأيام"
                      className="text-[11px] h-7 gap-1 text-muted-foreground hover:text-foreground shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      <span>تطبيق للكل</span>
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-3 border-t">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSaving}>
              إلغاء
            </Button>
            <Button type="button" size="sm" onClick={handleSave} disabled={isSaving}>
              {isSaving ? "جارٍ الحفظ في Supabase..." : "حفظ جدول المواعيد"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
