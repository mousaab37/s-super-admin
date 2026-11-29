import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  Sliders,
  Percent,
  Coins,
  Truck,
  ShieldAlert,
  Clock,
  Save,
  RefreshCw,
} from "lucide-react";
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
import { Label } from "../../../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { Card } from "../../../components/ui/card";
import { promotionsApi } from "../api/promotionsApi";
import type { PromoSettings } from "../../../types";
import { useAuthStore } from "../../../store/authStore";
import { isSuperAdmin } from "../../../lib/roles";

interface PromoSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSettingsSaved?: (newSettings: PromoSettings) => void;
}

export const PromoSettingsModal: React.FC<PromoSettingsModalProps> = ({
  isOpen,
  onClose,
  onSettingsSaved,
}) => {
  const { user } = useAuthStore();
  const canEdit = isSuperAdmin(user);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [maxDiscountPercent, setMaxDiscountPercent] = useState<number>(50);
  const [maxDiscountAmount, setMaxDiscountAmount] = useState<string>("");
  const [maxFreeDeliveryAmount, setMaxFreeDeliveryAmount] = useState<string>("");
  const [codeAttemptLimitPerHour, setCodeAttemptLimitPerHour] = useState<number>(10);
  const [commissionBasis, setCommissionBasis] = useState<"pre_discount" | "post_discount">("pre_discount");
  const [timezone, setTimezone] = useState<string>("Asia/Damascus");

  useEffect(() => {
    if (isOpen) {
      loadSettings();
    }
  }, [isOpen]);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const { data: s } = await promotionsApi.getPromoSettings();
      setMaxDiscountPercent(s.promoMaxDiscountPercent);
      setMaxDiscountAmount(s.promoMaxDiscountAmount != null ? String(s.promoMaxDiscountAmount) : "");
      setMaxFreeDeliveryAmount(s.promoMaxFreeDeliveryAmount != null ? String(s.promoMaxFreeDeliveryAmount) : "");
      setCodeAttemptLimitPerHour(s.promoCodeAttemptLimitPerHour);
      setCommissionBasis(s.promoCommissionBasis);
      setTimezone(s.promoTimezone);
    } catch (err) {
      console.warn("Failed to load promo settings:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) {
      toast.error("هذه الإعدادات للمشرف العام فقط");
      return;
    }
    setSaving(true);
    try {
      const results = await Promise.all([
        promotionsApi.updatePromoSetting("promo_max_discount_percent", Number(maxDiscountPercent)),
        promotionsApi.updatePromoSetting(
          "promo_max_discount_amount",
          maxDiscountAmount ? Number(maxDiscountAmount) : null
        ),
        promotionsApi.updatePromoSetting(
          "promo_max_free_delivery_amount",
          maxFreeDeliveryAmount ? Number(maxFreeDeliveryAmount) : null
        ),
        promotionsApi.updatePromoSetting("promo_code_attempt_limit_per_hour", Number(codeAttemptLimitPerHour)),
        promotionsApi.updatePromoSetting("promo_commission_basis", commissionBasis),
        promotionsApi.updatePromoSetting("promo_timezone", timezone),
      ]);

      const keys = [
        "promo_max_discount_percent",
        "promo_max_discount_amount",
        "promo_max_free_delivery_amount",
        "promo_code_attempt_limit_per_hour",
        "promo_commission_basis",
        "promo_timezone",
      ];
      const failed = results
        .map((r, i) => (r.success ? null : { key: keys[i], error: r.error }))
        .filter((x): x is { key: string; error: any } => x !== null);
      if (failed.length > 0) {
        const isRls = failed.some(
          (f) => f.error?.code === "42501" || f.error?.message?.includes("row-level security")
        );
        toast.error(
          isRls
            ? "ليست لديك صلاحية لهذه العملية."
            : `فشل حفظ بعض الضوابط: ${failed.map((f) => f.key).join("، ")}`
        );
        return;
      }

      const updated: PromoSettings = {
        promoMaxDiscountPercent: Number(maxDiscountPercent),
        promoMaxDiscountAmount: maxDiscountAmount ? Number(maxDiscountAmount) : null,
        promoMaxFreeDeliveryAmount: maxFreeDeliveryAmount ? Number(maxFreeDeliveryAmount) : null,
        promoCodeAttemptLimitPerHour: Number(codeAttemptLimitPerHour),
        promoCommissionBasis: commissionBasis,
        promoTimezone: timezone,
      };

      toast.success("تم حفظ إعدادات وضوابط العروض والكوبونات (app_settings) بنجاح");
      onSettingsSaved?.(updated);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "فشل حفظ الإعدادات في Supabase");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold">
                إعدادات وضوابط العروض والكوبونات (Promo Guardrails)
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                تحديد السقوف العليا وقواعد حساب الخصومات المسجلة في جدول public.app_settings
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
            <RefreshCw className="w-6 h-6 animate-spin text-primary" />
            <span className="text-xs">جارٍ قراءة الإعدادات من Supabase...</span>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4 py-2">
            {!canEdit && (
              <div className="p-3 rounded-lg border border-amber-200 bg-amber-50/50 dark:border-amber-900/40 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600" />
                <span className="font-semibold">هذه الإعدادات للمشرف العام فقط</span>
              </div>
            )}
            <Card className="p-3.5 bg-muted/30 border border-border/60 text-xs space-y-1.5">
              <div className="flex items-center gap-2 text-primary font-semibold">
                <ShieldAlert className="w-4 h-4" />
                <span>أثر التعديل التشغيلي</span>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                أي تعديل هنا يُخزّن في <code className="font-mono text-[11px] bg-background px-1 py-0.5 rounded">public.app_settings</code> ويسري فوراً على الكوبونات والعروض والطلبات الجديدة في تطبيق العميل والمطعم.
              </p>
            </Card>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Max discount percent */}
              <div className="space-y-1.5">
                <Label htmlFor="max-pct" className="text-xs flex items-center gap-1.5">
                  <Percent className="w-3.5 h-3.5 text-amber-500" />
                  <span>الحد الأقصى لنسبة الخصم (%)</span>
                </Label>
                <Input
                  id="max-pct"
                  type="number"
                  min="1"
                  max="100"
                  value={maxDiscountPercent}
                  onChange={(e) => setMaxDiscountPercent(Number(e.target.value))}
                  required
                  className="font-mono text-xs"
                />
                <p className="text-[11px] text-muted-foreground">
                  السقف الإلزامي لأي كوبون أو عرض نسبة مئوية (افتراضي: 50%)
                </p>
              </div>

              {/* Max discount fixed amount */}
              <div className="space-y-1.5">
                <Label htmlFor="max-amt" className="text-xs flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5 text-emerald-500" />
                  <span>سقف مبلغ الخصم الثابت (ل.س)</span>
                </Label>
                <Input
                  id="max-amt"
                  type="number"
                  min="0"
                  placeholder="بدون سقف مطلق (اتركه فارغاً)"
                  value={maxDiscountAmount}
                  onChange={(e) => setMaxDiscountAmount(e.target.value)}
                  className="font-mono text-xs"
                />
                <p className="text-[11px] text-muted-foreground">
                  سقف نقدي عام لأي خصم ثابت (اختياري)
                </p>
              </div>

              {/* Max free delivery amount */}
              <div className="space-y-1.5">
                <Label htmlFor="max-delivery" className="text-xs flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-sky-500" />
                  <span>سقف دعم التوصيل المجاني (ل.س)</span>
                </Label>
                <Input
                  id="max-delivery"
                  type="number"
                  min="0"
                  placeholder="بدون سقف (اتركه فارغاً)"
                  value={maxFreeDeliveryAmount}
                  onChange={(e) => setMaxFreeDeliveryAmount(e.target.value)}
                  className="font-mono text-xs"
                />
                <p className="text-[11px] text-muted-foreground">
                  الحد الأقصى لرسوم التوصيل المعفاة بالعروض
                </p>
              </div>

              {/* Attempt rate limit */}
              <div className="space-y-1.5">
                <Label htmlFor="attempt-limit" className="text-xs flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                  <span>حد محاولات إدخال الرموز في الساعة</span>
                </Label>
                <Input
                  id="attempt-limit"
                  type="number"
                  min="3"
                  max="50"
                  value={codeAttemptLimitPerHour}
                  onChange={(e) => setCodeAttemptLimitPerHour(Number(e.target.value))}
                  required
                  className="font-mono text-xs"
                />
                <p className="text-[11px] text-muted-foreground">
                  حماية من تخمين الأكواد العشوائية (افتراضي: 10)
                </p>
              </div>

              {/* Commission basis */}
              <div className="space-y-1.5">
                <Label htmlFor="comm-basis" className="text-xs">
                  أساس احتساب عمولة المنصة
                </Label>
                <Select
                  value={commissionBasis}
                  onValueChange={(val: any) => setCommissionBasis(val)}
                >
                  <SelectTrigger id="comm-basis" className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pre_discount">قبل الخصم (Pre-discount - المعتمد v1)</SelectItem>
                    <SelectItem value="post_discount">بعد الخصم (Post-discount)</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">
                  تُحسب نسبة العمولة على إجمالي الطعام قبل خصومات المطعم
                </p>
              </div>

              {/* Timezone */}
              <div className="space-y-1.5">
                <Label htmlFor="promo-tz" className="text-xs flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-indigo-500" />
                  <span>المنطقة الزمنية التشغيلية</span>
                </Label>
                <Input
                  id="promo-tz"
                  type="text"
                  value={timezone}
                  disabled
                  className="font-mono text-xs bg-muted/50 cursor-not-allowed"
                />
                <p className="text-[11px] text-muted-foreground">
                  توقيت دمشق الرسمي المعتمد في كل الفحوصات والجدولة
                </p>
              </div>
            </div>

            <DialogFooter className="gap-2 pt-3">
              <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={saving}>
                إلغاء
              </Button>
              <Button type="submit" size="sm" disabled={saving || !canEdit} className="gap-1.5">
                <Save className="w-4 h-4" />
                <span>{saving ? "جارٍ الحفظ..." : "حفظ الإعدادات"}</span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
