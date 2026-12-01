import React, { useState, useEffect, useCallback } from "react";
import {
  Settings,
  Percent,
  Clock,
  Coins,
  ShieldAlert,
  Save,
  RefreshCw,
  Loader2,
} from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../components/ui/dialog";
import { useAuthStore } from "../store/authStore";
import { formatDate, formatCurrency } from "../lib/utils";
import { toast } from "sonner";
import { PromoSettingsModal } from "../features/promotions/components/PromoSettingsModal";
import { isSuperAdmin as checkSuperAdmin } from "../lib/roles";
import { promotionsApi } from "../features/promotions/api/promotionsApi";
import {
  getPlatformSettings,
  getUserFullName,
  updatePlatformSettings,
  type PlatformSettingField,
  type PlatformSettings,
} from "../features/settings/api/platformSettingsApi";
import type { PromoSettings } from "../types";

type FormState = Record<PlatformSettingField, string>;

const FIELD_LABELS: Record<PlatformSettingField, string> = {
  defaultCommissionRate: "نسبة العمولة الافتراضية (%)",
  baseDeliveryFee: "الرسم الأساسي للتوصيل (ل.س)",
  perKmRate: "سعر الكيلومتر (ل.س)",
  driverOfferTimeoutSeconds: "مهلة رد الكابتن على العرض (ثوانٍ)",
  driverMaxOffers: "أقصى عدد كباتن يُعرض عليهم الطلب",
  restaurantResponseTimeoutMinutes: "مهلة رد المطعم (دقائق)",
};

const FIELD_ORDER: PlatformSettingField[] = [
  "defaultCommissionRate",
  "baseDeliveryFee",
  "perKmRate",
  "driverOfferTimeoutSeconds",
  "driverMaxOffers",
  "restaurantResponseTimeoutMinutes",
];

type IntegerSettingField =
  | "driverOfferTimeoutSeconds"
  | "driverMaxOffers"
  | "restaurantResponseTimeoutMinutes";

/** إعدادات المهل والعروض: أعداد صحيحة ضمن مدى محدد */
const INTEGER_FIELD_CONFIG: Record<
  IntegerSettingField,
  { min: number; max: number; hint: string }
> = {
  driverOfferTimeoutSeconds: {
    min: 15,
    max: 300,
    hint: "لكل كابتن، قبل الانتقال للتالي",
  },
  driverMaxOffers: {
    min: 1,
    max: 10,
    hint: "بعدهم يُلغى الطلب: لا كابتن",
  },
  restaurantResponseTimeoutMinutes: {
    min: 1,
    max: 30,
    hint: "من لحظة إنشاء الطلب",
  },
};

const INTEGER_FIELDS = Object.keys(INTEGER_FIELD_CONFIG) as IntegerSettingField[];

const toFormState = (s: PlatformSettings): FormState => ({
  defaultCommissionRate: String(s.defaultCommissionRate),
  baseDeliveryFee: String(s.baseDeliveryFee),
  perKmRate: String(s.perKmRate),
  driverOfferTimeoutSeconds: String(s.driverOfferTimeoutSeconds),
  driverMaxOffers: String(s.driverMaxOffers),
  restaurantResponseTimeoutMinutes: String(s.restaurantResponseTimeoutMinutes),
});

/** يرجع رسالة خطأ للقيمة، أو null إن كانت صالحة */
const validateField = (field: PlatformSettingField, raw: string): string | null => {
  if (raw.trim() === "" || Number.isNaN(Number(raw))) {
    return `${FIELD_LABELS[field]}: أدخل رقماً صحيحاً`;
  }
  const n = Number(raw);
  switch (field) {
    case "defaultCommissionRate":
      return n < 0 || n > 50 ? `${FIELD_LABELS[field]}: القيمة بين 0 و 50` : null;
    case "baseDeliveryFee":
    case "perKmRate":
      return n < 0 ? `${FIELD_LABELS[field]}: القيمة لا تقل عن 0` : null;
    case "driverOfferTimeoutSeconds":
    case "driverMaxOffers":
    case "restaurantResponseTimeoutMinutes": {
      const { min, max } = INTEGER_FIELD_CONFIG[field];
      return !Number.isInteger(n) || n < min || n > max
        ? `${FIELD_LABELS[field]}: عدد صحيح بين ${min} و ${max}`
        : null;
    }
  }
};

export const SettingsPage: React.FC = () => {
  const { user: currentAdmin } = useAuthStore();
  const isSuperAdmin = checkSuperAdmin(currentAdmin);

  const [saved, setSaved] = useState<PlatformSettings | null>(null);
  const [updatedByName, setUpdatedByName] = useState<string | null>(null);
  const [formState, setFormState] = useState<FormState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [isPromoModalOpen, setIsPromoModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [promoSettings, setPromoSettings] = useState<PromoSettings | null>(null);
  const [promoError, setPromoError] = useState<any>(null);
  const [promoLoading, setPromoLoading] = useState(true);

  const loadPromoSettings = useCallback(async () => {
    setPromoLoading(true);
    const { data, error } = await promotionsApi.getPromoSettings();
    setPromoSettings(data);
    setPromoError(error);
    setPromoLoading(false);
  }, []);

  const loadPlatformSettings = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    const { data, error } = await getPlatformSettings();
    if (error) {
      setLoadError(true);
      setSaved(null);
      setFormState(null);
      setUpdatedByName(null);
    } else {
      setSaved(data);
      setFormState(toFormState(data));
      setUpdatedByName(await getUserFullName(data.updatedBy));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadPromoSettings();
    loadPlatformSettings();
  }, [loadPromoSettings, loadPlatformSettings]);

  const getChanges = (): Partial<Record<PlatformSettingField, number>> => {
    const changes: Partial<Record<PlatformSettingField, number>> = {};
    if (!saved || !formState) return changes;
    for (const field of FIELD_ORDER) {
      const next = Number(formState[field]);
      if (next !== Number(saved[field])) changes[field] = next;
    }
    return changes;
  };

  const handleOpenSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) {
      toast.error("ليست لديك صلاحية لهذه العملية.");
      return;
    }
    if (!formState) return;

    for (const field of FIELD_ORDER) {
      const err = validateField(field, formState[field]);
      if (err) {
        toast.error(err);
        return;
      }
    }

    if (Object.keys(getChanges()).length === 0) {
      toast.info("لا توجد تغييرات");
      return;
    }
    setIsConfirmModalOpen(true);
  };

  const handleConfirmSave = async () => {
    const changes = getChanges();
    setIsSaving(true);
    try {
      const failed = await updatePlatformSettings(changes, currentAdmin?.id ?? null);
      if (failed.length === 0) {
        toast.success("تم حفظ الإعدادات");
      } else {
        const isRls = failed.some(
          (f) => f.error?.code === "42501" || f.error?.message?.includes("row-level security")
        );
        toast.error(
          isRls
            ? "ليست لديك صلاحية لهذه العملية."
            : `فشل حفظ: ${failed.map((f) => FIELD_LABELS[f.field]).join("، ")}`
        );
      }
      setIsConfirmModalOpen(false);
      await loadPlatformSettings();
    } finally {
      setIsSaving(false);
    }
  };

  const setField = (field: PlatformSettingField, value: string) =>
    setFormState((prev) => (prev ? { ...prev, [field]: value } : prev));

  const fieldsDisabled = !isSuperAdmin || loading || loadError || !formState;
  const changesList = FIELD_ORDER.filter((f) => f in getChanges());

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <PageHeader
        title="إعدادات المنصة والسياسات التشغيلية"
        subtitle="تحديد نسبة العمولة الافتراضية، تسعيرة رسوم التوصيل بالكيلومتر، ومهل رد المطعم والكابتن."
        actions={
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground font-mono">
              آخر تحديث: {saved?.updatedAt ? formatDate(saved.updatedAt) : "—"} (
              {updatedByName || "—"})
            </span>
          </div>
        }
      />

      {/* Role Notice for Support Staff */}
      {!isSuperAdmin && (
        <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50/50 dark:border-amber-900/40 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
          <div>
            <p className="font-semibold">وضع القراءة فقط (Read-Only)</p>
            <p className="mt-0.5">
              حسابك الحالي برتبة دعم فني (Support)؛ يمكنك معاينة قيم الإعدادات والسياسات، بينما تعديل معايير التسعير والعمولات مقتصر على إدارة النظام (Admin).
            </p>
          </div>
        </div>
      )}

      {loadError && (
        <div className="p-3.5 rounded-lg border border-rose-200 bg-rose-50/50 dark:border-rose-900/40 dark:bg-rose-950/20 text-xs text-rose-800 dark:text-rose-300 flex items-center justify-between gap-2">
          <span>تعذّر تحميل الإعدادات</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadPlatformSettings}
            disabled={loading}
            className="gap-1.5 text-xs h-7"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>إعادة المحاولة</span>
          </Button>
        </div>
      )}

      {/* Main Settings Form */}
      <form onSubmit={handleOpenSave} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Section 1: Financial & Commission Rules */}
          <Card className="border shadow-xs">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <div className="text-primary flex items-center justify-center">
                  <Percent className="w-5 h-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">
                    العمولات ورسوم التوصيل الأساسية
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground mt-0.5">
                    المعايير المطبقة افتراضياً على المطاعم والطلبات الجديدة
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 pt-1 text-xs">
              {loading && !formState ? (
                <div className="py-8 flex items-center justify-center gap-2 text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جارٍ تحميل الإعدادات...</span>
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-xs">{FIELD_LABELS.defaultCommissionRate}</Label>
                    <div className="relative">
                      <Input
                        type="number"
                        step="0.5"
                        min="0"
                        max="50"
                        disabled={fieldsDisabled}
                        value={formState?.defaultCommissionRate ?? ""}
                        onChange={(e) => setField("defaultCommissionRate", e.target.value)}
                        className="font-mono text-xs ps-8"
                      />
                      <Percent className="w-3.5 h-3.5 text-muted-foreground absolute start-2.5 top-3" />
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      تُقترح لكل مطعم جديد عند إنشائه، ولا تغيّر عمولة المطاعم الحالية.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">{FIELD_LABELS.baseDeliveryFee}</Label>
                      <Input
                        type="number"
                        step="1"
                        min="0"
                        disabled={fieldsDisabled}
                        value={formState?.baseDeliveryFee ?? ""}
                        onChange={(e) => setField("baseDeliveryFee", e.target.value)}
                        className="font-mono text-xs"
                      />
                      <p className="text-[10px] text-muted-foreground">
                        يُطبَّق على الطلبات الجديدة فقط
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs">{FIELD_LABELS.perKmRate}</Label>
                      <Input
                        type="number"
                        step="1"
                        min="0"
                        disabled={fieldsDisabled}
                        value={formState?.perKmRate ?? ""}
                        onChange={(e) => setField("perKmRate", e.target.value)}
                        className="font-mono text-xs"
                      />
                      <p className="text-[10px] text-muted-foreground">
                        يُطبَّق على الطلبات الجديدة فقط
                      </p>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Section 2: Order response timeouts */}
          <Card className="border shadow-xs">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <div className="text-amber-500 dark:text-amber-400 flex items-center justify-center">
                  <Coins className="w-5 h-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">مهل ردّ المطعم والكباتن</CardTitle>
                  <CardDescription className="text-xs text-muted-foreground mt-0.5">
                    المعايير المطبقة على الطلبات الجديدة
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 pt-1 text-xs">
              {loading && !formState ? (
                <div className="py-8 flex items-center justify-center gap-2 text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جارٍ تحميل الإعدادات...</span>
                </div>
              ) : (
                <>
                  {INTEGER_FIELDS.map((field) => (
                    <div key={field} className="space-y-1.5">
                      <Label className="text-xs">{FIELD_LABELS[field]}</Label>
                      <div className="relative">
                        <Input
                          type="number"
                          step="1"
                          min={INTEGER_FIELD_CONFIG[field].min}
                          max={INTEGER_FIELD_CONFIG[field].max}
                          disabled={fieldsDisabled}
                          value={formState?.[field] ?? ""}
                          onChange={(e) => setField(field, e.target.value)}
                          className="font-mono text-xs ps-8"
                        />
                        <Clock className="w-3.5 h-3.5 text-muted-foreground absolute start-2.5 top-3" />
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {INTEGER_FIELD_CONFIG[field].hint}
                      </p>
                    </div>
                  ))}
                </>
              )}
            </CardContent>
          </Card>

          {/* Section 3: Promotion Guardrails (00-shared-contract §9) */}
          <Card className="border shadow-xs md:col-span-2 bg-gradient-to-l from-primary/5 via-card to-card">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="text-primary flex items-center justify-center">
                    <Percent className="w-5 h-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-semibold">
                      ضوابط العروض والكوبونات (Promotion Guardrails)
                    </CardTitle>
                    <CardDescription className="text-xs text-muted-foreground mt-0.5">
                      قواعد سقف الخصم، إعفاء التوصيل، حد المحاولات، وأساس العمولة المخزنة في public.app_settings
                    </CardDescription>
                  </div>
                </div>
                {isSuperAdmin && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsPromoModalOpen(true)}
                    className="gap-1.5 text-xs shadow-xs"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>تعديل ضوابط العروض (app_settings)</span>
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="pt-0 text-xs">
              {promoError && (
                <div className="mb-3 p-2.5 rounded-lg border border-amber-200 bg-amber-50/50 dark:border-amber-900/40 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
                  <span>تعذّر تحميل الضوابط، القيم المعروضة افتراضية</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={loadPromoSettings}
                    disabled={promoLoading}
                    className="gap-1.5 text-xs h-7"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${promoLoading ? "animate-spin" : ""}`} />
                    <span>إعادة المحاولة</span>
                  </Button>
                </div>
              )}
              {promoSettings && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-1">
                  <div className="p-2.5 bg-background rounded-lg border">
                    <span className="text-[11px] text-muted-foreground block">سقف الخصم النسبي الأقصى</span>
                    <span className="font-mono font-bold text-foreground mt-0.5 block">
                      {promoSettings.promoMaxDiscountPercent}%
                    </span>
                  </div>
                  <div className="p-2.5 bg-background rounded-lg border">
                    <span className="text-[11px] text-muted-foreground block">سقف مبلغ الخصم</span>
                    <span className="font-mono font-bold text-foreground mt-0.5 block">
                      {promoSettings.promoMaxDiscountAmount != null
                        ? formatCurrency(promoSettings.promoMaxDiscountAmount)
                        : "بدون سقف"}
                    </span>
                  </div>
                  <div className="p-2.5 bg-background rounded-lg border">
                    <span className="text-[11px] text-muted-foreground block">سقف التوصيل المجاني</span>
                    <span className="font-mono font-bold text-foreground mt-0.5 block">
                      {promoSettings.promoMaxFreeDeliveryAmount != null
                        ? formatCurrency(promoSettings.promoMaxFreeDeliveryAmount)
                        : "بدون سقف"}
                    </span>
                  </div>
                  <div className="p-2.5 bg-background rounded-lg border">
                    <span className="text-[11px] text-muted-foreground block">سقف محاولات الرموز</span>
                    <span className="font-mono font-bold text-foreground mt-0.5 block">
                      {promoSettings.promoCodeAttemptLimitPerHour} / ساعة
                    </span>
                  </div>
                  <div className="p-2.5 bg-background rounded-lg border">
                    <span className="text-[11px] text-muted-foreground block">أساس احتساب العمولة</span>
                    <span className="font-mono font-bold text-foreground mt-0.5 block">
                      {promoSettings.promoCommissionBasis === "post_discount"
                        ? "بعد الخصم"
                        : "قبل الخصم"}
                    </span>
                  </div>
                  <div className="p-2.5 bg-background rounded-lg border">
                    <span className="text-[11px] text-muted-foreground block">المنطقة الزمنية</span>
                    <span className="font-mono font-bold text-foreground mt-0.5 block">
                      {promoSettings.promoTimezone}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Action Button */}
        {isSuperAdmin && (
          <div className="flex justify-end pt-2">
            <Button type="submit" size="sm" className="gap-1.5 text-xs" disabled={fieldsDisabled}>
              <Save className="w-4 h-4" />
              <span>حفظ واعتماد إعدادات المنصة</span>
            </Button>
          </div>
        )}
      </form>

      {/* Confirmation Modal: list of changes */}
      <Dialog open={isConfirmModalOpen} onOpenChange={(open) => !isSaving && setIsConfirmModalOpen(open)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <Settings className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold">
                  تأكيد تعديل إعدادات النظام
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  ستُحفظ التغييرات التالية وتسري على الطلبات الجديدة.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-3 pt-2 text-xs">
            <ul className="space-y-1.5">
              {changesList.map((field) => (
                <li
                  key={field}
                  className="flex items-center justify-between gap-2 p-2 rounded-lg border bg-muted/20"
                >
                  <span className="text-muted-foreground">{FIELD_LABELS[field]}</span>
                  <span className="font-mono font-semibold" dir="ltr">
                    {saved ? saved[field] : ""} ← {formState?.[field]}
                  </span>
                </li>
              ))}
            </ul>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsConfirmModalOpen(false)}
                disabled={isSaving}
              >
                إلغاء
              </Button>
              <Button type="button" size="sm" onClick={handleConfirmSave} disabled={isSaving}>
                {isSaving ? "جارٍ الحفظ..." : "حفظ"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Promotion Guardrails Modal */}
      <PromoSettingsModal
        isOpen={isPromoModalOpen}
        onClose={() => setIsPromoModalOpen(false)}
        onSettingsSaved={() => loadPromoSettings()}
      />
    </div>
  );
};
