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
import { Clock, Copy, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../../../lib/supabase/client";
import { RLS_MESSAGE, isRlsError } from "../../promotions/utils/promoErrors";
import { Badge } from "../../../components/ui/badge";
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

const DEFAULT_OPENING_HOURS: RestaurantOpeningHour[] = DAYS_OF_WEEK.map(({ day }) => ({
  id: `oh_${day}`,
  restaurantId: "",
  dayOfWeek: day,
  startTime: day === 5 ? "14:00" : "10:00",
  endTime: day === 5 ? "00:00" : "23:30",
  isClosed: false,
}));

interface LoadResult {
  restaurantId: string;
  rows: RestaurantOpeningHour[] | null; // null: فشل التحميل
  hasNoRows: boolean;
}

export const OperatingHoursEditorModal: React.FC<OperatingHoursEditorModalProps> = ({
  isOpen,
  onClose,
  restaurant,
}) => {
  const [result, setResult] = useState<LoadResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const restaurantId = restaurant?.id;

  // لا جدول قابل للعرض أو الحفظ إلا ما حُمِّل لهذا المطعم بالذات
  const current = result && result.restaurantId === restaurantId ? result : null;
  const loadFailed = current !== null && current.rows === null;
  const isReady = !!current?.rows;
  const schedule = current?.rows ?? [];
  const setSchedule = (update: (rows: RestaurantOpeningHour[]) => RestaurantOpeningHour[]) =>
    setResult((prev) => (prev?.rows ? { ...prev, rows: update(prev.rows) } : prev));

  useEffect(() => {
    if (!restaurantId || !isOpen) return;
    let cancelled = false;

    supabase
      .from("restaurant_opening_hours")
      .select("*")
      .eq("restaurant_id", restaurantId)
      .order("day_of_week", { ascending: true })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error || !data) {
          setResult({ restaurantId, rows: null, hasNoRows: false });
          return;
        }
        const rows =
          data.length > 0
            ? DAYS_OF_WEEK.map((d) => {
                const found = data.find((r: any) => r.day_of_week === d.day);
                return {
                  id: found?.id ? String(found.id) : `oh_${d.day}`,
                  restaurantId,
                  dayOfWeek: d.day,
                  startTime: found?.start_time ? found.start_time.slice(0, 5) : "10:00",
                  endTime: found?.end_time ? found.end_time.slice(0, 5) : "23:30",
                  isClosed: Boolean(found?.is_closed),
                };
              })
            : DEFAULT_OPENING_HOURS.map((oh) => ({ ...oh, restaurantId }));
        setResult({ restaurantId, rows, hasNoRows: data.length === 0 });
      });

    // عند الإغلاق أو التبديل أو إعادة المحاولة: أهمل الرد المتأخر وأفرغ الجدول
    return () => {
      cancelled = true;
      setResult(null);
    };
  }, [restaurantId, isOpen, attempt]);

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
    setSchedule(() =>
      DEFAULT_OPENING_HOURS.map((oh) => ({ ...oh, restaurantId: restaurant.id }))
    );
    toast.info("تمت استعادة جدول ساعات العمل الافتراضي.");
  };

  const handleSave = async () => {
    if (!restaurant || !isReady) return;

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
        toast.error(isRlsError(error) ? RLS_MESSAGE : "فشل حفظ ساعات العمل. حاول مرة أخرى.");
        return;
      }

      toast.success(`تم حفظ جدول مواعيد وساعات عمل "${restaurant.restaurantName}" بنجاح.`);
      onClose();
    } catch {
      toast.error("فشل حفظ ساعات العمل. حاول مرة أخرى.");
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
                  {restaurant?.restaurantName} · تنظيم أوقات الفتح والإغلاق لكل يوم من الأحد إلى السبت
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4 pt-2 text-xs">
            {loadFailed ? (
              <div className="p-4 text-center text-muted-foreground border border-dashed rounded-lg space-y-2">
                <div role="alert">تعذّر تحميل ساعات العمل</div>
                <Button type="button" variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>
                  إعادة المحاولة
                </Button>
              </div>
            ) : !isReady ? (
              <div role="status" className="p-6 flex items-center justify-center gap-2 text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جارٍ تحميل ساعات العمل...</span>
              </div>
            ) : (
              <>
                {current.hasNoRows && (
                  <div role="status" className="p-2.5 rounded-lg border border-dashed text-warning-strong">
                    لم تُحدَّد ساعات لهذا المطعم بعد. هذه قيم مقترحة ولن تُطبَّق حتى تحفظها
                  </div>
                )}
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

              <div className="divide-y border rounded-lg overflow-hidden bg-card">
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
                        <span className={`font-semibold ${dayInfo.isWeekend ? "text-warning-strong" : ""}`}>
                          {dayInfo.label}
                        </span>
                        {dayInfo.isWeekend && (
                          <Badge variant="warning">عطلة أسبوعية</Badge>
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
                            className="text-xs cursor-pointer text-muted-foreground w-12"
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
                        className="text-xs h-7 gap-1 text-muted-foreground hover:text-foreground shrink-0"
                      >
                        <Copy className="w-3 h-3" />
                        <span>تطبيق للكل</span>
                      </Button>
                    </div>
                  );
                })}
              </div>
              </>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-3 border-t">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSaving}>
              إلغاء
            </Button>
            <Button type="button" size="sm" onClick={handleSave} disabled={!isReady || isSaving}>
              {isSaving ? "جارٍ الحفظ..." : "حفظ جدول المواعيد"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
