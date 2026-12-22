import React, { useState, useEffect, useCallback } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import {
  Settings,
  Percent,
  Clock,
  Save,
  RefreshCw,
  Loader2,
  Wallet,
  Bike,
  Route,
  Store,
  Tag,
  Smartphone,
  Database,
  CalendarClock,
  LayoutGrid,
  type LucideIcon,
} from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../components/ui/dialog";
import { useAuthStore } from "../store/authStore";
import { cn, formatDate } from "../lib/utils";
import { toast } from "sonner";
import { hasPermission } from "../lib/roles";
import {
  getPlatformSettings,
  getUserFullName,
  updatePlatformSettings,
  type PlatformSettingField,
  type PlatformSettings,
} from "../features/settings/api/platformSettingsApi";
import { AppVersionsTab } from "../features/settings/components/AppVersionsTab";
import { HomeMinItemsTab } from "../features/settings/components/HomeMinItemsTab";
import { OrderingSettingsTab } from "../features/ordering/components/OrderingSettingsTab";

type FormState = Record<PlatformSettingField, string>;
type SettingValue = number | null;

const FIELD_LABELS: Record<PlatformSettingField, string> = {
  defaultCommissionRate: "نسبة العمولة الافتراضية (%)",
  perKmRate: "سعر الكيلومتر (ل.س)",
  driverOfferTimeoutSeconds: "مهلة رد الكابتن على العرض (ثوانٍ)",
  driverMaxOffers: "أقصى عدد كباتن يُعرض عليهم الطلب",
  restaurantResponseTimeoutMinutes: "مهلة رد المطعم (دقائق)",
  preparingTimeoutMinutes: "مهلة التحضير (دقائق)",
  readyForPickupTimeoutMinutes: "مهلة الاستلام من المطعم (دقائق)",
  outForDeliveryTimeoutMinutes: "مهلة التوصيل (دقائق)",
  orderMaxLifetimeMinutes: "الإلغاء التلقائي بعد (دقائق)",
  driverCommissionRate: "نسبة المنصة من رسوم التوصيل (%)",
  deliveryMinFee: "الحد الأدنى لرسوم التوصيل (ل.س)",
  deliveryDistanceFactor: "معامل المسافة",
  roundingUnit: "وحدة التقريب (ل.س)",
  driverDebtLimit: "سقف دين الكابتن (ل.س)",
  restaurantDebtLimit: "سقف دين المطعم (ل.س)",
  debtWarningPercent: "نسبة التحذير من السقف (%)",
  customerRefusalsBeforeBlock: "عدد رفضات الاستلام قبل منع الزبون",
  promoMaxDiscountPercent: "سقف الخصم النسبي (%)",
  promoMaxDiscountAmount: "سقف مبلغ الخصم الثابت (ل.س)",
  logRetentionDays: "مدة حفظ السجلات (أيام)",
  acceptanceWarningRate: "حد التحذير (%)",
  acceptanceBlockRate: "حد إيقاف العروض (%)",
  acceptanceMinOffers: "أقل عدد عروض قبل التطبيق",
  ratingWarning: "حد تحذير التقييم (نجوم)",
  ratingBlock: "حد إيقاف العروض بالتقييم (نجوم)",
  ratingMinCount: "أقل عدد تقييمات قبل التطبيق",
  ratingGraceCount: "فرصة بعد رفع الحظر (تقييمات)",
  nearbyRadiusKm: "مسافة لبابك (كم)",
  trendingMinOrders: "الحد الأدنى للطلبات",
  trendingRatingMinCount: "حد المقيّمين",
  trendingMinRating: "الحد الأدنى للتقييم (نجوم)",
  driverMaxDistanceKm: "أقصى مسافة للكابتن (كم)",
  driverRingWidthM: "عرض الحلقة (متر)",
  driverSearchSeconds: "مدة البحث عن كابتن (ثوانٍ)",
  driverHeartbeatIntervalSeconds: "فاصل نبضة الكابتن (ثوانٍ)",
  driverLocationStaleSeconds: "عمر الموقع المقبول (ثوانٍ)",
  driverAutoOfflineMinutes: "الإنزال التلقائي بعد (دقائق)",
  maxOrderDistanceKm: "أقصى مسافة للطلب (كم)",
  driverLocationRetentionDays: "مدة حفظ مسار الكابتن (أيام)",
};

interface FieldRule {
  min: number;
  max?: number;
  integer: boolean;
  step: number;
  /** الحقل يقبل فارغاً (يُحفظ null) */
  optional?: boolean;
}

/** مصدر واحد لقواعد التحقق ولخصائص min/max/step في الحقول */
const FIELD_RULES: Record<PlatformSettingField, FieldRule> = {
  defaultCommissionRate: { min: 0, max: 50, integer: false, step: 0.5 },
  perKmRate: { min: 0, integer: false, step: 1 },
  driverOfferTimeoutSeconds: { min: 15, max: 300, integer: true, step: 1 },
  driverMaxOffers: { min: 1, max: 10, integer: true, step: 1 },
  restaurantResponseTimeoutMinutes: { min: 1, max: 30, integer: true, step: 1 },
  preparingTimeoutMinutes: { min: 1, max: 600, integer: true, step: 1 },
  readyForPickupTimeoutMinutes: { min: 1, max: 600, integer: true, step: 1 },
  outForDeliveryTimeoutMinutes: { min: 1, max: 600, integer: true, step: 1 },
  orderMaxLifetimeMinutes: { min: 30, max: 1440, integer: true, step: 1 },
  driverCommissionRate: { min: 0, max: 50, integer: false, step: 0.5 },
  deliveryMinFee: { min: 0, integer: true, step: 1 },
  deliveryDistanceFactor: { min: 1, max: 3, integer: false, step: 0.1 },
  roundingUnit: { min: 1, max: 1000, integer: true, step: 1 },
  driverDebtLimit: { min: 0, integer: true, step: 1 },
  restaurantDebtLimit: { min: 0, integer: true, step: 1 },
  debtWarningPercent: { min: 1, max: 99, integer: true, step: 1 },
  customerRefusalsBeforeBlock: { min: 1, max: 10, integer: true, step: 1 },
  promoMaxDiscountPercent: { min: 1, max: 100, integer: true, step: 1 },
  promoMaxDiscountAmount: { min: 0, integer: true, step: 1, optional: true },
  logRetentionDays: { min: 30, max: 3650, integer: true, step: 1 },
  acceptanceWarningRate: { min: 1, max: 100, integer: true, step: 1 },
  acceptanceBlockRate: { min: 0, max: 100, integer: true, step: 1 },
  acceptanceMinOffers: { min: 1, max: 50, integer: true, step: 1 },
  ratingWarning: { min: 1, max: 5, integer: false, step: 0.1 },
  ratingBlock: { min: 1, max: 5, integer: false, step: 0.1 },
  ratingMinCount: { min: 1, max: 50, integer: true, step: 1 },
  ratingGraceCount: { min: 1, max: 100, integer: true, step: 1 },
  nearbyRadiusKm: { min: 0.1, max: 50, integer: false, step: 0.1 },
  trendingMinOrders: { min: 1, max: 10000, integer: true, step: 1 },
  trendingRatingMinCount: { min: 1, max: 10000, integer: true, step: 1 },
  trendingMinRating: { min: 1, max: 5, integer: false, step: 0.1 },
  driverMaxDistanceKm: { min: 1, max: 50, integer: false, step: 0.5 },
  driverRingWidthM: { min: 100, max: 5000, integer: true, step: 1 },
  driverSearchSeconds: { min: 30, max: 600, integer: true, step: 1 },
  driverHeartbeatIntervalSeconds: { min: 15, max: 300, integer: true, step: 1 },
  driverLocationStaleSeconds: { min: 30, max: 1800, integer: true, step: 1 },
  driverAutoOfflineMinutes: { min: 1, max: 120, integer: true, step: 1 },
  maxOrderDistanceKm: { min: 0.1, max: 50, integer: false, step: 0.1 },
  driverLocationRetentionDays: { min: 7, max: 365, integer: true, step: 1 },
};

interface FieldHint {
  field: PlatformSettingField;
  hint: string;
  icon?: LucideIcon;
}

interface FieldGroup {
  title?: string;
  /** سطر ثابت يُعرض تحت الحقول */
  note?: string;
  fields: FieldHint[];
}

interface TabConfig {
  id: string;
  label: string;
  title: string;
  description: string;
  icon: LucideIcon;
  groups: FieldGroup[];
}

/** إضافة تبويب جديد = إضافة عنصر هنا فقط */
const TABS: TabConfig[] = [
  {
    id: "finance",
    label: "المالية والعمولات",
    title: "المالية والعمولات",
    description: "تؤثر على الطلبات الجديدة فقط، ولا تغيّر ما سُجّل سابقاً",
    icon: Wallet,
    groups: [
      {
        title: "العمولات والتقريب",
        fields: [
          {
            field: "defaultCommissionRate",
            hint: "تُقترح لكل مطعم جديد عند إنشائه، ولا تغيّر عمولة المطاعم الحالية.",
            icon: Percent,
          },
          {
            field: "driverCommissionRate",
            hint: "نسبة واحدة لكل الكباتن، والباقي مستحق الكابتن",
          },
          {
            field: "roundingUnit",
            hint: "كل مبلغ يدفعه أو يقبضه أحد يُقرَّب للأعلى إلى مضاعفاتها. العمولات تبقى دقيقة",
          },
        ],
      },
      {
        title: "سقوف الديون",
        fields: [
          { field: "driverDebtLimit", hint: "فوقه يتوقف الكابتن عن استقبال الطلبات حتى يسدد" },
          { field: "restaurantDebtLimit", hint: "فوقه يقرر الأدمن، ولا يتوقف المطعم تلقائياً" },
          { field: "debtWarningPercent", hint: "يُنبَّه الطرف والأدمن عند بلوغها" },
        ],
      },
    ],
  },
  {
    id: "drivers",
    label: "الكباتن",
    title: "الكباتن",
    description: "مهل العروض وعدد الكباتن المعروض عليهم الطلب",
    icon: Bike,
    groups: [
      {
        title: "العروض والبحث بالحلقات",
        fields: [
          {
            field: "driverOfferTimeoutSeconds",
            hint: "لكل كابتن، قبل الانتقال للتالي",
            icon: Clock,
          },
          { field: "driverMaxOffers", hint: "بعدها يُلغى الطلب: لا كابتن" },
          { field: "driverMaxDistanceKm", hint: "أبعد كابتن يصله العرض، بعد معامل المسافة" },
          {
            field: "driverRingWidthM",
            hint: "نبحث في أقرب حلقة للمطعم ثم التي تليها. داخل الحلقة يأخذ الأطول انتظاراً",
          },
          { field: "driverSearchSeconds", hint: "إن مرّت دون أي كابتن مناسب يُلغى الطلب" },
        ],
      },
      {
        title: "الاتصال والموقع",
        fields: [
          { field: "driverHeartbeatIntervalSeconds", hint: "يقرؤه تطبيق الكابتن من الخادم" },
          {
            field: "driverLocationStaleSeconds",
            hint: "بعدها بلا موقع يبقى الكابتن متصلاً لكن لا تصله عروض. على الأقل ضعف فاصل النبضة",
          },
          {
            field: "driverAutoOfflineMinutes",
            hint: "بعدها بلا نبضة يُطفأ «متصل» تلقائياً ويصله إشعار، إلا إن كان معه طلب",
          },
        ],
      },
      {
        title: "نسبة القبول",
        fields: [
          {
            field: "acceptanceWarningRate",
            hint: "تحته يرى الكابتن تنبيهاً في تطبيقه",
          },
          {
            field: "acceptanceBlockRate",
            hint: "تحته لا تصله عروض جديدة من التوزيع حتى يصفّرها الدعم. حسابه يبقى يعمل",
          },
          {
            field: "acceptanceMinOffers",
            hint: "لا تحذير ولا إيقاف قبل هذا العدد من العروض بعد آخر تصفير. النسبة تُحسب على آخر 50 عرضاً",
          },
        ],
      },
      {
        title: "التقييم",
        fields: [
          { field: "ratingWarning", hint: "تحته يرى الكابتن تنبيهاً" },
          {
            field: "ratingBlock",
            hint: "تحته تتوقف عنه العروض حتى يرفع الدعم الحظر",
          },
          {
            field: "ratingMinCount",
            hint: "المتوسط على آخر 50 تقييماً ولا يُصفَّر",
          },
          {
            field: "ratingGraceCount",
            hint: "لا يُحظر بالتقييم مرة أخرى قبل هذا العدد من التقييمات الجديدة",
          },
        ],
      },
    ],
  },
  {
    id: "delivery",
    label: "التوصيل والتوزيع",
    title: "التوصيل والتوزيع",
    description: "احتساب رسوم التوصيل وسياسة منع الزبائن",
    icon: Route,
    groups: [
      {
        title: "رسوم التوصيل",
        fields: [
          {
            field: "deliveryMinFee",
            hint: "الرسوم = الأكبر بين هذا و(الكيلومترات مقرّبة للأعلى × سعر الكيلومتر)",
          },
          { field: "perKmRate", hint: "يُطبَّق على الطلبات الجديدة فقط" },
          {
            field: "deliveryDistanceFactor",
            hint: "المسافة المستقيمة × هذا المعامل لتقريب مسافة الطريق",
          },
        ],
      },
      {
        title: "أقصى مسافة الطلب",
        fields: [
          {
            field: "maxOrderDistanceKm",
            hint: "تُقاس بعد معامل المسافة مثل مسافة الفاتورة (7 كم ≈ 5.4 كم مستقيمة). الأبعد يرى المطعم ويُرفض طلبه عند التأكيد",
          },
        ],
      },
      {
        title: "لبابك بـ30 دقيقة",
        fields: [
          {
            field: "nearbyRadiusKm",
            hint: "المسافة المستقيمة من عنوان الزبون. المطاعم ضمنها تظهر في قسم لبابك في تطبيق الزبون. لا يُطبَّق عليها معامل المسافة.",
          },
        ],
      },
      {
        title: "الزبائن",
        fields: [
          { field: "customerRefusalsBeforeBlock", hint: "يستطيع الأدمن فك المنع لاحقاً" },
        ],
      },
    ],
  },
  {
    id: "restaurants",
    label: "المطاعم",
    title: "المطاعم",
    description: "المهل المطبقة على الطلبات الجديدة",
    icon: Store,
    groups: [
      {
        fields: [
          {
            field: "restaurantResponseTimeoutMinutes",
            hint: "من لحظة إنشاء الطلب",
            icon: Clock,
          },
        ],
      },
      {
        title: "مهل خطوات الطلب",
        note: "تجاوز مهلة الخطوة يعلّم الطلب متأخراً فقط. الإلغاء التلقائي يحدث عند المدة القصوى.",
        fields: [
          { field: "preparingTimeoutMinutes", hint: "من قبول المطعم حتى الجاهزية" },
          { field: "readyForPickupTimeoutMinutes", hint: "من الجاهزية حتى استلام الكابتن" },
          { field: "outForDeliveryTimeoutMinutes", hint: "من الاستلام حتى التسليم" },
          { field: "orderMaxLifetimeMinutes", hint: "من إنشاء الطلب، لأي طلب لم ينتهِ" },
        ],
      },
    ],
  },
  {
    id: "home-sections",
    label: "أقسام الشاشة الرئيسية",
    title: "أقسام الشاشة الرئيسية",
    description:
      "شروط ظهور المطاعم في أقسام الشاشة الرئيسية لتطبيق الزبون. تُطبَّق فوراً دون تحديث التطبيق.",
    icon: LayoutGrid,
    groups: [
      {
        title: "شائع على سُمبس",
        note: "المدة 30 يوماً ثابتة. الترتيب بعدد الطلبات المُسلَّمة، ويُعرض أعلى 10 مطاعم.",
        fields: [
          {
            field: "trendingMinOrders",
            hint: "عدد الطلبات المُسلَّمة للمطعم خلال آخر 30 يوماً ليدخل القسم",
          },
          {
            field: "trendingRatingMinCount",
            hint: "دون هذا العدد من المقيّمين لا يُنظر إلى تقييم المطعم",
          },
          {
            field: "trendingMinRating",
            hint: "المتوسط المطلوب عندما يبلغ المطعم حد المقيّمين",
          },
        ],
      },
    ],
  },
  {
    id: "promo",
    label: "ضوابط العروض",
    title: "ضوابط العروض والكوبونات",
    description:
      "يرفض الخادم أي كوبون أو عرض يتجاوز هذا السقف، من اللوحة أو من تطبيق المطعم. العروض الحالية لا تتأثر.",
    icon: Tag,
    groups: [
      {
        fields: [
          {
            field: "promoMaxDiscountPercent",
            hint: "أعلى نسبة خصم مسموحة لأي كوبون أو عرض نسبي",
            icon: Percent,
          },
          {
            field: "promoMaxDiscountAmount",
            hint: "اتركه فارغاً لعدم وضع سقف على الخصم بمبلغ ثابت",
          },
        ],
      },
    ],
  },
  {
    id: "system",
    label: "النظام",
    title: "النظام",
    description: "إعدادات عامة للمنصة",
    icon: Database,
    groups: [
      {
        fields: [
          {
            field: "logRetentionDays",
            hint: "تُحذف السجلات الأقدم من هذه المدة يومياً الساعة 3 فجراً بتوقيت دمشق. لا تُحذف الطلبات نفسها.",
            icon: Clock,
          },
          {
            field: "driverLocationRetentionDays",
            hint: "مسار الكابتن أثناء التوصيل يُحذف بعد هذه المدة",
          },
        ],
      },
    ],
  },
];

/** تبويبات بمكوّنات مستقلة (تحمّل بياناتها وتحفظها بنفسها) وتأتي بعد التبويبات الرقمية */
const CUSTOM_TABS: { id: string; label: string; icon: LucideIcon }[] = [
  { id: "versions", label: "إصدارات التطبيقات", icon: Smartphone },
  { id: "ordering", label: "ساعات العمل وإيقاف الطلبات", icon: CalendarClock },
  { id: "home-min", label: "حدود ظهور الأقسام", icon: LayoutGrid },
];

/** التبويبات الرئيسية وتبويباتها الفرعية، بالترتيب المعروض */
const NAV_GROUPS: { title: string; ids: string[] }[] = [
  { title: "التشغيل", ids: ["finance", "drivers", "delivery", "restaurants", "promo"] },
  { title: "التطبيقات", ids: ["home-sections", "home-min", "versions", "ordering"] },
  { title: "النظام", ids: ["system"] },
];

/** فهرس البحث العام: كل إعداد مع تبويبه */
export const SETTINGS_SEARCH_INDEX: { tab: string; label: string; section: string }[] = [
  ...TABS.flatMap((tab) =>
    tab.groups.flatMap((g) => g.fields.map((f) => ({ tab: tab.id, label: FIELD_LABELS[f.field], section: tab.label }))),
  ),
  ...CUSTOM_TABS.map((tab) => ({ tab: tab.id, label: tab.label, section: "الإعدادات" })),
];

const DEFAULT_TAB = TABS[0].id;

const navItem = (id: string) => TABS.find((t) => t.id === id) ?? CUSTOM_TABS.find((t) => t.id === id);

const tabFields = (tab: TabConfig): PlatformSettingField[] =>
  tab.groups.flatMap((g) => g.fields.map((f) => f.field));

const ALL_FIELDS: PlatformSettingField[] = TABS.flatMap(tabFields);

const toFormState = (s: PlatformSettings): FormState => {
  const out = {} as FormState;
  for (const field of ALL_FIELDS) {
    const v = s[field];
    out[field] = v === null || v === undefined ? "" : String(v);
  }
  return out;
};

/** يحوّل نص الحقل إلى القيمة المرسلة: الفارغ في الحقل الاختياري = null */
const parseValue = (field: PlatformSettingField, raw: string): SettingValue =>
  FIELD_RULES[field].optional && raw.trim() === "" ? null : Number(raw);

const formatValue = (v: SettingValue): string => (v === null ? "بلا سقف" : String(v));

/** يرجع رسالة خطأ للقيمة، أو null إن كانت صالحة */
const validateField = (field: PlatformSettingField, raw: string): string | null => {
  const label = FIELD_LABELS[field];
  const { min, max, integer, step, optional } = FIELD_RULES[field];
  if (optional && raw.trim() === "") return null;
  if (raw.trim() === "" || Number.isNaN(Number(raw))) {
    return `${label}: أدخل رقماً صحيحاً`;
  }
  const n = Number(raw);
  // noValidate on the form disables the browser's step check, so fractional steps (0.5, 0.1) are checked here
  if (!integer && step < 1) {
    const ratio = n / step;
    if (Math.abs(ratio - Math.round(ratio)) > 1e-9) {
      return `${label}: القيمة بخطوات ${step} (مثل ${min + step})`;
    }
  }
  if ((integer && !Number.isInteger(n)) || n < min || (max !== undefined && n > max)) {
    if (integer) {
      return max !== undefined
        ? `${label}: عدد صحيح بين ${min} و ${max}`
        : `${label}: عدد صحيح لا يقل عن ${min}`;
    }
    return max !== undefined
      ? `${label}: القيمة بين ${min} و ${max}`
      : `${label}: القيمة لا تقل عن ${min}`;
  }
  return null;
};

/** القيود المتقاطعة بين حقول التبويب نفسه (الخادم يفرضها أيضاً). */
const crossCheck = (tabId: string, f: FormState): string | null => {
  const n = (k: PlatformSettingField) => Number(f[k]);
  if (tabId === "drivers") {
    if (n("driverRingWidthM") >= n("driverMaxDistanceKm") * 1000) {
      return `${FIELD_LABELS.driverRingWidthM}: يجب أن يكون أقل من أقصى مسافة للكابتن`;
    }
    if (n("driverLocationStaleSeconds") < 2 * n("driverHeartbeatIntervalSeconds")) {
      return `${FIELD_LABELS.driverLocationStaleSeconds}: على الأقل ضعف فاصل النبضة`;
    }
    if (n("driverAutoOfflineMinutes") * 60 <= n("driverLocationStaleSeconds")) {
      return `${FIELD_LABELS.driverAutoOfflineMinutes}: يجب أن يكون أطول من مدة الاستبعاد بلا موقع`;
    }
  }
  if (
    tabId === "delivery" &&
    n("maxOrderDistanceKm") < n("nearbyRadiusKm") * n("deliveryDistanceFactor")
  ) {
    return `${FIELD_LABELS.maxOrderDistanceKm}: لا تقل عن مسافة لبابك × معامل المسافة`;
  }
  return null;
};

const DirtyDot: React.FC = () => (
  <span className="h-2 w-2 shrink-0 rounded-full bg-warning" title="تغييرات غير محفوظة" aria-label="تغييرات غير محفوظة" />
);

interface NumberFieldProps {
  field: PlatformSettingField;
  hint: string;
  value: string;
  disabled: boolean;
  onChange: (field: PlatformSettingField, value: string) => void;
  icon?: LucideIcon;
}

const NumberField: React.FC<NumberFieldProps> = ({
  field,
  hint,
  value,
  disabled,
  onChange,
  icon: Icon,
}) => {
  const { min, max, step, optional } = FIELD_RULES[field];
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{FIELD_LABELS[field]}</Label>
      <div className="relative">
        <Input
          type="number"
          step={step}
          min={min}
          max={max}
          disabled={disabled}
          value={value}
          placeholder={optional ? "بلا سقف" : undefined}
          onChange={(e) => onChange(field, e.target.value)}
          className={Icon ? "font-mono text-xs ps-8" : "font-mono text-xs"}
        />
        {Icon && <Icon className="w-3.5 h-3.5 text-muted-foreground absolute start-2.5 top-3" />}
      </div>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const { user: currentAdmin } = useAuthStore();
  const canEdit = hasPermission(currentAdmin, "settings.edit");

  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab =
    TABS.some((t) => t.id === tabParam) || CUSTOM_TABS.some((t) => t.id === tabParam)
      ? (tabParam as string)
      : DEFAULT_TAB;

  const [customDirty, setCustomDirty] = useState<Record<string, boolean>>({});
  const setVersionsDirty = useCallback(
    (d: boolean) => setCustomDirty((p) => (p.versions === d ? p : { ...p, versions: d })),
    []
  );

  const setHomeMinDirty = useCallback(
    (d: boolean) => setCustomDirty((p) => (p["home-min"] === d ? p : { ...p, "home-min": d })),
    []
  );

  const setOrderingDirty = useCallback(
    (d: boolean) => setCustomDirty((p) => (p.ordering === d ? p : { ...p, ordering: d })),
    []
  );

  const [saved, setSaved] = useState<PlatformSettings | null>(null);
  const [updatedByName, setUpdatedByName] = useState<string | null>(null);
  const [formState, setFormState] = useState<FormState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  /** التبويب الذي تُعرض نافذة تأكيد حفظه (null = النافذة مغلقة) */
  const [confirmTabId, setConfirmTabId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  /**
   * يحمّل الإعدادات. resetFields: الحقول التي يُعاد ضبط نموذجها من القاعدة؛
   * بدونها يُعاد ضبط كل الحقول. بقية الحقول (تغييرات تبويبات أخرى لم تُحفظ) تبقى كما هي.
   */
  const loadPlatformSettings = useCallback(async (resetFields?: PlatformSettingField[]) => {
    setLoading(true);
    setLoadError(false);
    const { data, error } = await getPlatformSettings();
    if (error) {
      setLoadError(true);
      if (resetFields) {
        // إعادة تحميل بعد حفظ: نُبقي تغييرات المستخدم غير المحفوظة في التبويبات الأخرى
        toast.error("تعذّر تحديث الإعدادات بعد الحفظ");
      } else {
        setSaved(null);
        setFormState(null);
        setUpdatedByName(null);
      }
    } else {
      setSaved(data);
      const fresh = toFormState(data);
      setFormState((prev) => {
        if (!resetFields || !prev) return fresh;
        const next = { ...prev };
        for (const f of resetFields) next[f] = fresh[f];
        return next;
      });
      setUpdatedByName(await getUserFullName(data.updatedBy));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadPlatformSettings();
  }, [loadPlatformSettings]);

  const getTabChanges = (tab: TabConfig): Partial<Record<PlatformSettingField, SettingValue>> => {
    const changes: Partial<Record<PlatformSettingField, SettingValue>> = {};
    if (!saved || !formState) return changes;
    for (const field of tabFields(tab)) {
      const next = parseValue(field, formState[field]);
      if (next !== saved[field]) changes[field] = next;
    }
    return changes;
  };

  const isTabDirty = (tab: TabConfig): boolean => {
    if (!saved || !formState) return false;
    // قيمة غير رقمية تُعدّ تغييراً غير محفوظ أيضاً
    return (
      Object.keys(getTabChanges(tab)).length > 0 ||
      tabFields(tab).some((field) => Number.isNaN(parseValue(field, formState[field])))
    );
  };

  const handleTabChange = (value: string) => {
    setSearchParams({ tab: value }, { replace: true });
  };

  const handleOpenSave = (e: React.FormEvent, tab: TabConfig) => {
    e.preventDefault();
    if (!canEdit) {
      toast.error("ليست لديك صلاحية لهذه العملية.");
      return;
    }
    if (!formState) return;

    for (const field of tabFields(tab)) {
      const err = validateField(field, formState[field]);
      if (err) {
        toast.error(err);
        return;
      }
    }

    if (
      tab.id === "drivers" &&
      Number(formState.acceptanceBlockRate) > Number(formState.acceptanceWarningRate)
    ) {
      toast.error("حد إيقاف العروض يجب ألا يتجاوز حد التحذير");
      return;
    }

    if (tab.id === "drivers" && Number(formState.ratingBlock) > Number(formState.ratingWarning)) {
      toast.error("حد إيقاف العروض بالتقييم يجب ألا يتجاوز حد التحذير");
      return;
    }

    const crossErr = crossCheck(tab.id, formState);
    if (crossErr) {
      toast.error(crossErr);
      return;
    }

    if (Object.keys(getTabChanges(tab)).length === 0) {
      toast.info("لا توجد تغييرات");
      return;
    }
    setConfirmTabId(tab.id);
  };

  const confirmTab = TABS.find((t) => t.id === confirmTabId) ?? null;

  const handleConfirmSave = async () => {
    if (!confirmTab) return;
    const changes = getTabChanges(confirmTab);
    setIsSaving(true);
    try {
      const failed = await updatePlatformSettings(changes, currentAdmin?.id ?? null);
      if (failed.length === 0) {
        toast.success("تم حفظ الإعدادات");
      } else {
        const isRls = failed.some(
          (f) => f.error?.code === "42501" || f.error?.message?.includes("row-level security")
        );
        const isInvalidHome = failed.some(
          (f) =>
            f.error?.code === "23514" ||
            f.error?.message?.includes("INVALID_HOME_SECTION_SETTING")
        );
        const isCombination = failed.some((f) =>
          f.error?.message?.includes("INVALID_DISPATCH_SETTING_COMBINATION")
        );
        toast.error(
          isCombination
            ? "القيم لا تتوافق: تحقق من عرض الحلقة ومدة الاستبعاد والإنزال التلقائي وأقصى مسافة الطلب"
            : isInvalidHome
            ? "قيمة غير صالحة لإعداد أقسام الشاشة الرئيسية. راجع الحدود المسموحة."
            : isRls
            ? "ليست لديك صلاحية لهذه العملية."
            : `فشل حفظ: ${failed.map((f) => FIELD_LABELS[f.field]).join("، ")}`
        );
      }
      setConfirmTabId(null);
      await loadPlatformSettings(tabFields(confirmTab));
    } finally {
      setIsSaving(false);
    }
  };

  const setField = (field: PlatformSettingField, value: string) =>
    setFormState((prev) => (prev ? { ...prev, [field]: value } : prev));

  const fieldsDisabled = !canEdit || loading || loadError || !formState;
  const changesList = confirmTab
    ? tabFields(confirmTab).filter((f) => f in getTabChanges(confirmTab))
    : [];

  const isDirty = (id: string): boolean => {
    const numeric = TABS.find((t) => t.id === id);
    return numeric ? isTabDirty(numeric) : Boolean(customDirty[id]);
  };
  const activeGroup = NAV_GROUPS.find((g) => g.ids.includes(activeTab)) ?? NAV_GROUPS[0];

  if (tabParam === "vehicles") return <Navigate to="/vehicle-types" replace />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="الإعدادات"
        actions={
          <span className="text-xs text-muted-foreground">
            آخر تحديث: {saved?.updatedAt ? formatDate(saved.updatedAt) : "—"} · {updatedByName || "—"}
          </span>
        }
      />

      {/* Read-only notice for users without settings.edit */}
      {!canEdit && (
        <p className="rounded-lg bg-warning-soft px-4 py-2.5 text-sm text-warning-strong">
          للقراءة فقط: التعديل لمدير النظام.
        </p>
      )}

      {loadError && (
        <div className="p-3.5 rounded-lg border border-destructive/30 bg-destructive/5 text-xs text-destructive flex items-center justify-between gap-2">
          <span>تعذّر تحميل الإعدادات</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => loadPlatformSettings()}
            disabled={loading}
            className="gap-1.5 text-xs h-7"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>إعادة المحاولة</span>
          </Button>
        </div>
      )}

      {/* التبويبات الرئيسية: تختار المجموعة، والفرعية تختار القسم داخلها */}
      <Tabs value={activeGroup.title} onValueChange={(g) => handleTabChange(NAV_GROUPS.find((x) => x.title === g)!.ids[0])}>
        <TabsList className="h-auto">
          {NAV_GROUPS.map((group) => (
            <TabsTrigger key={group.title} value={group.title} className="gap-2 px-5 py-1.5">
              {group.title}
              {group.ids.some(isDirty) && <DirtyDot />}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        {activeGroup.ids.length > 1 && (
          <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto overflow-y-hidden rounded-none border-b border-border bg-transparent p-0">
            {activeGroup.ids.map((id) => (
              <TabsTrigger
                key={id}
                value={id}
                className="gap-2 rounded-none border-0 border-b-2 border-transparent px-3 py-2.5 text-muted-foreground data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary"
              >
                {navItem(id)?.label}
                {isDirty(id) && <DirtyDot />}
              </TabsTrigger>
            ))}
          </TabsList>
        )}
        <div>
        {TABS.map((tab) => {
          return (
            <TabsContent key={tab.id} value={tab.id}>
              <form onSubmit={(e) => handleOpenSave(e, tab)} noValidate className="space-y-4">
                <Card className="border">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-semibold">{tab.title}</CardTitle>
                    <CardDescription className="text-xs text-muted-foreground mt-0.5">
                      {tab.description}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-5 pt-1 text-xs">
                    {loading && !formState ? (
                      <div className="py-8 flex items-center justify-center gap-2 text-muted-foreground">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>جارٍ تحميل الإعدادات...</span>
                      </div>
                    ) : (
                      tab.groups.map((group, i) => (
                        <div key={group.title ?? i} className="space-y-3">
                          {group.title && (
                            <h4 className="text-xs font-semibold text-foreground">{group.title}</h4>
                          )}
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {group.fields.map(({ field, hint, icon }) => (
                              <NumberField
                                key={field}
                                field={field}
                                hint={hint}
                                icon={icon}
                                value={formState?.[field] ?? ""}
                                disabled={fieldsDisabled}
                                onChange={setField}
                              />
                            ))}
                          </div>
                          {group.note && (
                            <p className="text-xs text-muted-foreground">{group.note}</p>
                          )}
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>

                {canEdit && (
                  <div className="flex justify-end pt-2">
                    <Button
                      type="submit"
                      size="sm"
                      className="gap-1.5 text-xs"
                      disabled={fieldsDisabled}
                    >
                      <Save className="w-4 h-4" />
                      <span>حفظ إعدادات «{tab.label}»</span>
                    </Button>
                  </div>
                )}
              </form>
            </TabsContent>
          );
        })}

        {/* forceMount: يبقى المكوّن في DOM مخفياً كي لا تضيع تغييراته غير المحفوظة عند تبديل التبويب */}
        <TabsContent value="versions" forceMount className="data-[state=inactive]:hidden">
          <AppVersionsTab canEdit={canEdit} onDirtyChange={setVersionsDirty} />
        </TabsContent>
        <TabsContent value="home-min" forceMount className="data-[state=inactive]:hidden">
          <HomeMinItemsTab canEdit={canEdit} userId={currentAdmin?.id ?? null} onDirtyChange={setHomeMinDirty} />
        </TabsContent>
        <TabsContent value="ordering" forceMount className="data-[state=inactive]:hidden">
          <OrderingSettingsTab
            canEdit={canEdit}
            userId={currentAdmin?.id ?? null}
            onDirtyChange={setOrderingDirty}
          />
        </TabsContent>
        </div>
      </Tabs>

      {/* Confirmation Modal: old to new for the changed fields of this tab */}
      <Dialog
        open={confirmTab !== null}
        onOpenChange={(open) => !isSaving && !open && setConfirmTabId(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <Settings className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold">
                  تأكيد تعديل إعدادات «{confirmTab?.label}»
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
                  <span className="font-mono font-semibold">
                    {saved ? formatValue(saved[field]) : ""} ← {formState ? formatValue(parseValue(field, formState[field])) : ""}
                  </span>
                </li>
              ))}
            </ul>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirmTabId(null)}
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
    </div>
  );
};
