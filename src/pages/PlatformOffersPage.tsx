import React, { useState, useEffect, useCallback, useMemo } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import {
  Globe,
  Plus,
  Percent,
  Coins,
  Calendar,
  Trash2,
  Power,
  RefreshCw,
  Pencil,
} from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { DataTable } from "../components/shared/DataTable";
import { ConfirmDialog } from "../components/shared/ConfirmDialog";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { Label } from "../components/ui/label";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { restaurantsSupabaseApi } from "../features/restaurants/api/restaurantsSupabaseApi";
import {
  promotionsApi,
  type ApiError,
  type CategoryOption,
  type PlatformOfferPayload,
} from "../features/promotions/api/promotionsApi";
import {
  EMPTY_SCHEDULE,
  ScheduleFields,
  type ScheduleValue,
} from "../features/promotions/components/ScheduleFields";
import { RLS_MESSAGE, isRlsError, promoLimitMessage } from "../features/promotions/utils/promoErrors";
import { LimitsFields, limitsToPayload, type LimitsValue } from "../features/promotions/components/LimitsFields";
import { computePromoStatus } from "../features/promotions/utils/promoStatus";
import { describePlatformScope } from "../features/promotions/utils/platformOfferScope";
import { formatCurrency, formatDamascusDate, toDamascusDateInput } from "../lib/utils";
import type {
  Coupon,
  ItemDiscountType,
  PlatformOffer,
  PlatformOfferScope,
  PromoDerivedStatus,
  PromoVisibility,
  Restaurant,
} from "../types";
import { useCan } from "../lib/roles";

type CouponArgs = Parameters<typeof promotionsApi.createCoupon>[0];

/** صف موحّد في الجدول: عرض تلقائي أو كوبون منصة */
interface Row {
  kind: "offer" | "coupon";
  id: string;
  title: string;
  description?: string;
  code?: string;
  visibility?: PromoVisibility;
  scope: PlatformOfferScope;
  scopeLabel: string;
  discountType: ItemDiscountType;
  discountValue: number;
  maxDiscountAmount?: number;
  isActive: boolean;
  validUntil?: string;
  usedCount: number;
  totalRedemptionLimit?: number;
  spentAmount: number;
  budgetAmount?: number;
  offer?: PlatformOffer;
  coupon?: Coupon;
}

const rowFromOffer = (o: PlatformOffer): Row => ({
  kind: "offer",
  id: o.id,
  title: o.title,
  description: o.description,
  scope: o.scope,
  scopeLabel: describePlatformScope(o),
  discountType: o.discountType,
  discountValue: o.discountValue,
  maxDiscountAmount: o.maxDiscountAmount ?? undefined,
  isActive: o.isActive,
  validUntil: o.validUntil ?? undefined,
  usedCount: o.usedCount,
  totalRedemptionLimit: o.totalRedemptionLimit ?? undefined,
  spentAmount: o.spentAmount,
  budgetAmount: o.budgetAmount ?? undefined,
  offer: o,
});

const rowFromCoupon = (c: Coupon): Row => ({
  kind: "coupon",
  id: c.id,
  title: c.title || c.code,
  description: c.description,
  code: c.code,
  visibility: c.visibility,
  scope: c.restaurantId ? "restaurant" : "all",
  scopeLabel: c.restaurantId ? `مطعم: ${c.restaurantName}` : "كل المطاعم",
  discountType: c.discountType === "fixed" ? "fixed_amount" : "percent",
  discountValue: c.discountValue,
  maxDiscountAmount: c.maxDiscountAmount,
  isActive: c.isActive,
  validUntil: c.endDate,
  usedCount: c.usedCount,
  totalRedemptionLimit: c.totalRedemptionLimit,
  spentAmount: c.spentAmount,
  budgetAmount: c.budgetAmount,
  coupon: c,
});

interface OfferFormState {
  kind: "offer" | "coupon";
  code: string;
  visibility: PromoVisibility;
  minOrderValue: string;
  title: string;
  description: string;
  scope: PlatformOfferScope;
  categoryId: string;
  restaurantId: string;
  discountType: ItemDiscountType;
  discountValue: string;
  maxDiscountAmount: string;
  schedule: ScheduleValue;
  limits: LimitsValue;
}

const emptyForm = (): OfferFormState => ({
  kind: "offer",
  code: "",
  visibility: "PUBLIC",
  minOrderValue: "",
  title: "",
  description: "",
  scope: "all",
  categoryId: "",
  restaurantId: "",
  discountType: "percent",
  discountValue: "",
  maxDiscountAmount: "",
  schedule: { ...EMPTY_SCHEDULE, startDate: toDamascusDateInput() },
  limits: { totalLimit: "", budgetAmount: "" },
});

const formFromOffer = (offer: PlatformOffer): OfferFormState => ({
  ...emptyForm(),
  title: offer.title,
  description: offer.description || "",
  scope: offer.scope,
  categoryId: offer.categoryId ?? "",
  restaurantId: offer.restaurantId ?? "",
  discountType: offer.discountType,
  discountValue: offer.discountValue ? String(offer.discountValue) : "",
  maxDiscountAmount: offer.maxDiscountAmount ? String(offer.maxDiscountAmount) : "",
  schedule: {
    startDate: toDamascusDateInput(offer.validFrom),
    endDate: toDamascusDateInput(offer.validUntil),
    weekdays: offer.weekdays || [],
    dailyStart: offer.dailyStart || "",
    dailyEnd: offer.dailyEnd || "",
  },
  limits: {
    totalLimit: offer.totalRedemptionLimit ? String(offer.totalRedemptionLimit) : "",
    budgetAmount: offer.budgetAmount ? String(offer.budgetAmount) : "",
  },
});

const formFromCoupon = (c: Coupon): OfferFormState => ({
  ...emptyForm(),
  kind: "coupon",
  code: c.code,
  visibility: c.visibility ?? "PUBLIC",
  minOrderValue: c.minOrderValue ? String(c.minOrderValue) : "",
  title: c.title && c.title !== c.code ? c.title : "",
  description: c.description || "",
  scope: c.restaurantId ? "restaurant" : "all",
  restaurantId: c.restaurantId ?? "",
  discountType: c.discountType === "fixed" ? "fixed_amount" : "percent",
  discountValue: c.discountValue ? String(c.discountValue) : "",
  maxDiscountAmount: c.maxDiscountAmount ? String(c.maxDiscountAmount) : "",
  schedule: {
    startDate: toDamascusDateInput(c.startDate),
    endDate: toDamascusDateInput(c.endDate),
    weekdays: c.weekdays || [],
    dailyStart: c.dailyStart || "",
    dailyEnd: c.dailyEnd || "",
  },
  limits: {
    totalLimit: c.totalRedemptionLimit ? String(c.totalRedemptionLimit) : "",
    perCustomerLimit: c.perCustomerLimit ? String(c.perCustomerLimit) : "",
    budgetAmount: c.budgetAmount ? String(c.budgetAmount) : "",
  },
});

/** يتحقق من نموذج الكوبون ويعيد الحمولة، أو رسالة الخطأ */
function buildCouponPayload(form: OfferFormState): { payload: Omit<CouponArgs, "funder"> } | { error: string } {
  const code = form.code.trim().toUpperCase().replace(/\s+/g, "");
  if (!code) return { error: "يرجى إدخال رمز الكوبون" };
  const value = Number(form.discountValue) || 0;
  if (value <= 0) return { error: "يرجى إدخال قيمة خصم أكبر من صفر" };
  if (form.discountType === "percent" && value > 100) {
    return { error: "نسبة الخصم المئوية يجب ألا تتجاوز 100%" };
  }
  if (form.scope === "restaurant" && !form.restaurantId) return { error: "يرجى اختيار المطعم" };
  return {
    payload: {
      restaurantId: form.scope === "restaurant" ? form.restaurantId : null,
      code,
      title: form.title.trim() || code,
      description: form.description,
      discountType: form.discountType === "percent" ? "percentage" : "fixed",
      discountValue: value,
      maxDiscountAmount: form.maxDiscountAmount ? Number(form.maxDiscountAmount) : null,
      minOrderValue: Number(form.minOrderValue) || 0,
      visibility: form.visibility,
      startDate: form.schedule.startDate || null,
      endDate: form.schedule.endDate || null,
      weekdays: form.schedule.weekdays.length > 0 ? form.schedule.weekdays : null,
      dailyStart: form.schedule.dailyStart || null,
      dailyEnd: form.schedule.dailyEnd || null,
      ...limitsToPayload(form.limits),
    },
  };
}

/** يتحقق من النموذج ويعيد الحمولة، أو رسالة الخطأ */
function buildPayload(form: OfferFormState): { payload: PlatformOfferPayload } | { error: string } {
  if (!form.title.trim()) return { error: "يرجى إدخال عنوان العرض" };

  const value = Number(form.discountValue) || 0;
  if (value <= 0) {
    return { error: "يرجى إدخال قيمة خصم أكبر من صفر" };
  }
  if (form.discountType === "percent" && value > 100) {
    return { error: "نسبة الخصم المئوية يجب ألا تتجاوز 100%" };
  }

  let target: PlatformOfferPayload;
  const common = {
    title: form.title,
    description: form.description,
    discountType: form.discountType,
    discountValue: value,
    maxDiscountAmount: form.maxDiscountAmount ? Number(form.maxDiscountAmount) : null,
    validFrom: form.schedule.startDate || null,
    validUntil: form.schedule.endDate || null,
    weekdays: form.schedule.weekdays.length > 0 ? form.schedule.weekdays : null,
    dailyStart: form.schedule.dailyStart || null,
    dailyEnd: form.schedule.dailyEnd || null,
    ...limitsToPayload(form.limits),
  };

  switch (form.scope) {
    case "category":
      if (!form.categoryId) return { error: "يرجى اختيار التصنيف" };
      target = { ...common, scope: "category", categoryId: form.categoryId };
      break;
    case "restaurant":
      if (!form.restaurantId) return { error: "يرجى اختيار المطعم" };
      target = { ...common, scope: "restaurant", restaurantId: form.restaurantId };
      break;
    case "all":
      target = { ...common, scope: "all" };
      break;
  }
  return { payload: target };
}

export const PlatformOffersPage: React.FC = () => {
  const canCreate = useCan("platform_offers.create");
  const canEdit = useCan("platform_offers.edit");
  const canDelete = useCan("platform_offers.delete");
  const canCreateCoupon = useCan("coupons.create");
  const canEditCoupon = useCan("coupons.edit");
  const canDeleteCoupon = useCan("coupons.delete");
  const [offers, setOffers] = useState<PlatformOffer[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | PromoDerivedStatus>("all");
  const [scopeFilter, setScopeFilter] = useState<"any" | PlatformOfferScope>("any");
  const [kindFilter, setKindFilter] = useState<"all" | Row["kind"]>("all");

  // Dialogs
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<Row | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Row | null>(null);
  const [form, setForm] = useState<OfferFormState>(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const patchForm = (partial: Partial<OfferFormState>) => setForm((prev) => ({ ...prev, ...partial }));

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [offersRes, couponsRes, restRes, catRes] = await Promise.all([
        promotionsApi.getPlatformOffers(),
        promotionsApi.getCoupons(),
        restaurantsSupabaseApi.getRestaurants(),
        promotionsApi.getCategories(),
      ]);

      if (offersRes.error) {
        toast.error(`تعذر تحميل عروض المنصة: ${offersRes.error.message || "خطأ غير متوقع"}`);
      }
      if (couponsRes.error) {
        toast.error(`تعذر تحميل كوبونات المنصة: ${couponsRes.error.message || "خطأ غير متوقع"}`);
      }
      setOffers(offersRes.data);
      setCoupons(couponsRes.data.filter((c) => c.funder === "platform" && c.appliesTo !== "delivery"));
      setRestaurants(restRes.data);
      setCategories(catRes.data);
    } catch (err) {
      console.error("Error loading platform offers:", err);
      toast.error("تعذر تحميل عروض المنصة");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const reportError = (err: ApiError | null, prefix: string) => {
    const limitMsg = promoLimitMessage(err);
    if (isRlsError(err)) {
      toast.error(RLS_MESSAGE);
    } else if (limitMsg) {
      toast.error(limitMsg);
    } else {
      toast.error(`${prefix}: ${err?.message || "خطأ غير متوقع"}`);
    }
  };

  const handleOpenCreate = () => {
    setEditingOffer(null);
    setForm(emptyForm());
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (row: Row) => {
    setEditingOffer(row);
    setForm(row.coupon ? formFromCoupon(row.coupon) : formFromOffer(row.offer!));
    setIsDialogOpen(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const isCoupon = form.kind === "coupon";
    const result = isCoupon ? buildCouponPayload(form) : buildPayload(form);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }

    setIsSubmitting(true);
    try {
      let res: { error: any };
      if (isCoupon) {
        const p = result.payload as Omit<CouponArgs, "funder">;
        res = editingOffer
          ? await promotionsApi.updateCoupon(editingOffer.id, p)
          : await promotionsApi.createCoupon({ ...p, funder: "platform" });
      } else {
        const p = result.payload as PlatformOfferPayload;
        res = editingOffer
          ? await promotionsApi.updatePlatformOffer(editingOffer.id, p)
          : await promotionsApi.createPlatformOffer(p);
      }
      if (res.error) {
        if (isCoupon && res.error.code === "23505") {
          toast.error("هذا الرمز مستخدم مسبقاً");
          return;
        }
        reportError(res.error, editingOffer ? "فشل تعديل العرض" : "فشل إنشاء العرض");
        return;
      }
      toast.success(
        editingOffer ? `تم تحديث العرض "${form.title}" بنجاح` : `تم نشر عرض المنصة "${form.title}" بنجاح`
      );
      setIsDialogOpen(false);
      loadData();
    } catch (err) {
      reportError(err as ApiError, "حدث خطأ غير متوقع");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (offer: Row) => {
    const next = !offer.isActive;
    const res =
      offer.kind === "coupon"
        ? await promotionsApi.toggleCouponActive(offer.id, next)
        : await promotionsApi.togglePlatformOfferActive(offer.id, next);
    if (res.error) {
      reportError(res.error, "فشل تحديث الحالة");
      return;
    }
    toast.info(next ? `تم تفعيل العرض "${offer.title}"` : `تم إيقاف العرض "${offer.title}" مؤقتاً`);
    loadData();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const res =
      deleteTarget.kind === "coupon"
        ? await promotionsApi.deleteCoupon(deleteTarget.id)
        : await promotionsApi.deletePlatformOffer(deleteTarget.id);
    if (res.error) {
      reportError(res.error, "فشل حذف العرض");
      return;
    }
    toast.success(`تم حذف العرض "${deleteTarget.title}"`);
    setDeleteTarget(null);
    loadData();
  };


  const offersWithStatus = useMemo(
    () =>
      [...offers.map(rowFromOffer), ...coupons.map(rowFromCoupon)].map((row) => ({
        ...row,
        statusInfo: computePromoStatus({
          isActive: row.isActive,
          startDate: row.offer ? row.offer.validFrom : row.coupon!.startDate,
          endDate: row.validUntil,
          usedCount: row.usedCount,
          totalRedemptionLimit: row.totalRedemptionLimit,
          spentAmount: row.spentAmount,
          budgetAmount: row.budgetAmount,
        }),
      })),
    [offers, coupons]
  );

  const filteredOffers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return offersWithStatus.filter((offer) => {
      if (q) {
        const matches =
          offer.title.toLowerCase().includes(q) ||
          offer.scopeLabel.toLowerCase().includes(q) ||
          (offer.code ?? "").toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (statusFilter !== "all" && offer.statusInfo.status !== statusFilter) return false;
      if (scopeFilter !== "any" && offer.scope !== scopeFilter) return false;
      if (kindFilter !== "all" && offer.kind !== kindFilter) return false;
      return true;
    });
  }, [offersWithStatus, searchQuery, statusFilter, scopeFilter, kindFilter]);

  const columns: ColumnDef<(typeof offersWithStatus)[number]>[] = [
    {
      accessorKey: "title",
      header: "العرض",
      cell: ({ row }) => {
        const offer = row.original;
        return (
          <div className="space-y-1 max-w-[220px]">
            <div className="flex items-center gap-1.5 font-bold text-xs text-foreground">
              <Globe className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="truncate">{offer.title}</span>
            </div>
            {offer.code && <p className="text-xs font-mono text-foreground">{offer.code}</p>}
            {offer.description && (
              <p className="text-xs text-muted-foreground truncate">{offer.description}</p>
            )}
          </div>
        );
      },
    },
    {
      id: "kind",
      header: "النوع",
      cell: ({ row }) => {
        const r = row.original;
        return (
          <Badge variant={r.kind === "offer" ? "default" : "info"}>
            {r.kind === "offer" ? "عرض تلقائي" : r.visibility === "PRIVATE" ? "كوبون خاص" : "كوبون عام"}
          </Badge>
        );
      },
    },
    {
      id: "scope",
      header: "النطاق",
      cell: ({ row }) => (
        <Badge variant="default" className="max-w-[180px] truncate">
          {row.original.scopeLabel}
        </Badge>
      ),
    },
    {
      accessorKey: "discountValue",
      header: "الخصم",
      cell: ({ row }) => {
        const offer = row.original;
        const isPct = offer.discountType === "percent";
        return (
          <div className="space-y-1">
            {offer.discountValue > 0 && (
              <div className="flex items-center gap-1 font-bold text-xs text-foreground">
                {isPct ? (
                  <Percent className="w-3.5 h-3.5 text-warning-strong shrink-0" />
                ) : (
                  <Coins className="w-3.5 h-3.5 text-success-strong shrink-0" />
                )}
                <span>{isPct ? `${offer.discountValue}%` : `${formatCurrency(offer.discountValue)} ${offer.kind === "coupon" ? "على الطلب" : "للوحدة"}`}</span>
              </div>
            )}
            {offer.maxDiscountAmount ? (
              <span className="text-xs text-muted-foreground block">
                {offer.kind === "coupon" ? "السقف" : "سقف لكل سطر"}: {formatCurrency(offer.maxDiscountAmount)}
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      id: "usage",
      header: "الاستعمال والمصروف",
      cell: ({ row }) => {
        const offer = row.original;
        return (
          <div className="text-xs text-muted-foreground space-y-0.5">
            <p>
              الاستعمال:{" "}
              <span className="font-semibold text-foreground font-mono">
                {offer.usedCount}
                {offer.totalRedemptionLimit ? ` / ${offer.totalRedemptionLimit}` : ""}
              </span>
            </p>
            <p>
              المصروف:{" "}
              <span className="font-semibold text-foreground">
                {formatCurrency(offer.spentAmount)}
                {offer.budgetAmount ? ` / ${formatCurrency(offer.budgetAmount)}` : ""}
              </span>
            </p>
          </div>
        );
      },
    },
    {
      id: "status",
      header: "الحالة والصلاحية",
      cell: ({ row }) => {
        const offer = row.original;
        return (
          <div className="space-y-1 max-w-[130px]">
            <Badge variant={offer.statusInfo.badgeVariant}>{offer.statusInfo.label}</Badge>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Calendar className="w-3 h-3 shrink-0" />
              <span>{offer.validUntil ? formatDamascusDate(offer.validUntil) : "دائم"}</span>
            </div>
          </div>
        );
      },
    },
    {
      id: "actions",
      header: "الإجراءات",
      cell: ({ row }) => {
        const offer = row.original;
        const canEditRow = offer.kind === "coupon" ? canEditCoupon : canEdit;
        const canDeleteRow = offer.kind === "coupon" ? canDeleteCoupon : canDelete;
        return (
          <div className="flex items-center gap-1">
            {canEditRow && (<Button
              variant="ghost"
              size="iconSm"
              onClick={() => handleOpenEdit(offer)}
              title="تعديل العرض"
              className="text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              <Pencil className="w-3.5 h-3.5" />
            </Button>)}
            {canEditRow && (<Button
              variant="ghost"
              size="iconSm"
              onClick={() => handleToggleActive(offer)}
              title={offer.isActive ? "إيقاف العرض مؤقتاً" : "تفعيل العرض"}
              className={
                offer.isActive
                  ? "text-warning-strong hover:text-warning-strong hover:bg-warning/10"
                  : "text-success-strong hover:bg-success/10"
              }
            >
              <Power className="w-3.5 h-3.5" />
            </Button>)}
            {canDeleteRow && (<Button
              variant="ghost"
              size="iconSm"
              onClick={() => setDeleteTarget(offer)}
              title="حذف العرض"
              className="text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>)}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="عروض المنصة"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadData}
              disabled={isLoading}
              className="gap-1.5 text-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </Button>
            {(canCreate || canCreateCoupon) && (<Button onClick={handleOpenCreate} size="sm" className="gap-2">
              <Plus className="w-4 h-4" />
              <span>إنشاء عرض منصة</span>
            </Button>)}
          </div>
        }
      />

      <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
        إن كان على الصنف عرض من المطعم، يُطبَّق عرض المطعم بدل عرض المنصة. الحدود والميزانية توقف العرض تلقائياً.
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[200px]">
          <Input
            placeholder="بحث بالعنوان أو النطاق..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="text-xs h-9"
          />
        </div>

        <div className="w-[150px]">
          <Select value={kindFilter} onValueChange={(v) => setKindFilter(v as "all" | Row["kind"])}>
            <SelectTrigger className="text-xs h-9">
              <SelectValue placeholder="النوع" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الأنواع</SelectItem>
              <SelectItem value="offer">عروض تلقائية</SelectItem>
              <SelectItem value="coupon">كوبونات</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="w-[150px]">
          <Select value={scopeFilter} onValueChange={(v) => setScopeFilter(v as "any" | PlatformOfferScope)}>
            <SelectTrigger className="text-xs h-9">
              <SelectValue placeholder="النطاق" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">كل النطاقات</SelectItem>
              <SelectItem value="category">تصنيف مطاعم</SelectItem>
              <SelectItem value="restaurant">مطعم واحد</SelectItem>
              <SelectItem value="all">كل المنصة</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="w-[150px]">
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as "all" | PromoDerivedStatus)}>
            <SelectTrigger className="text-xs h-9">
              <SelectValue placeholder="الحالة" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كافة الحالات</SelectItem>
              <SelectItem value="ACTIVE">نشط وسارٍ</SelectItem>
              <SelectItem value="SCHEDULED">مجدول</SelectItem>
              <SelectItem value="PAUSED">موقوف مؤقتاً</SelectItem>
              <SelectItem value="EXPIRED">منتهي الصلاحية</SelectItem>
              <SelectItem value="EXHAUSTED">نفدت الميزانية/الحد</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredOffers}
        isLoading={isLoading}
        searchColumnKey="title"
        searchPlaceholder="بحث سريع في العروض المعروضة..."
        emptyTitle="لا توجد عروض منصة"
        emptyDescription="أنشئ أول عرض على تصنيف مطاعم أو مطعم أو كل المنصة."
      />

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingOffer ? `تعديل العرض: ${editingOffer.title}` : "إنشاء عرض منصة"}</DialogTitle>
            <DialogDescription>
              {form.kind === "coupon"
                ? "يطبّقه الزبون برمز، وتتحمل المنصة كلفته. لا يشمل الأصناف التي عليها عرض من المطعم"
                : "يُطبَّق تلقائياً على الأصناف ضمن النطاق المحدد، وتتحمل المنصة كلفته"}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitForm} className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label htmlFor="po-kind" className="text-xs font-semibold">
                نوع العرض
              </Label>
              <Select
                value={form.kind}
                disabled={editingOffer !== null}
                onValueChange={(v) => {
                  const kind = v as OfferFormState["kind"];
                  patchForm({
                    kind,
                    scope: kind === "coupon" && form.scope === "category" ? "all" : form.scope,
                    limits: { ...form.limits, perCustomerLimit: kind === "coupon" ? "" : undefined },
                  });
                }}
              >
                <SelectTrigger id="po-kind" className="text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="offer" disabled={!canCreate}>عرض تلقائي</SelectItem>
                  <SelectItem value="coupon" disabled={!canCreateCoupon}>كوبون</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {form.kind === "coupon" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="po-code" className="text-xs font-semibold">
                    الرمز (إلزامي)
                  </Label>
                  <Input
                    id="po-code"
                    placeholder="SOMBS20"
                    value={form.code}
                    onChange={(e) => patchForm({ code: e.target.value.toUpperCase().replace(/\s+/g, "") })}
                    className="font-mono text-xs"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="po-visibility" className="text-xs">
                    الظهور
                  </Label>
                  <Select
                    value={form.visibility}
                    onValueChange={(v) => patchForm({ visibility: v as PromoVisibility })}
                  >
                    <SelectTrigger id="po-visibility" className="text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PUBLIC">عام — يظهر في التطبيق للجميع</SelectItem>
                      <SelectItem value="PRIVATE">خاص — يعمل فقط لمن يدخل الرمز</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="po-min-order" className="text-xs">
                    الحد الأدنى للطلب (ل.س)
                  </Label>
                  <Input
                    id="po-min-order"
                    type="number"
                    min="0"
                    placeholder="0"
                    value={form.minOrderValue}
                    onChange={(e) => patchForm({ minOrderValue: e.target.value })}
                    className="font-mono text-xs"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="po-title" className="text-xs font-semibold">
                {form.kind === "coupon" ? "عنوان الكوبون (اختياري)" : "عنوان العرض (إلزامي)"}
              </Label>
              <Input
                id="po-title"
                placeholder="مثال: خصم 15% على كل مطاعم الشوي"
                value={form.title}
                onChange={(e) => patchForm({ title: e.target.value })}
                className="text-xs"
                required={form.kind === "offer"}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="po-desc" className="text-xs">
                وصف العرض (اختياري)
              </Label>
              <Textarea
                id="po-desc"
                value={form.description}
                onChange={(e) => patchForm({ description: e.target.value })}
                rows={2}
                className="text-xs"
              />
            </div>

            <div className="p-3.5 bg-muted/20 rounded-lg border border-border/60 space-y-3">
              <span className="text-xs font-bold text-foreground block">نطاق العرض</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="po-scope" className="text-xs">
                    النطاق
                  </Label>
                  <Select
                    value={form.scope}
                    onValueChange={(v) => patchForm({ scope: v as PlatformOfferScope })}
                  >
                    <SelectTrigger id="po-scope" className="text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {form.kind === "offer" && <SelectItem value="category">تصنيف مطاعم</SelectItem>}
                      <SelectItem value="restaurant">مطعم واحد</SelectItem>
                      <SelectItem value="all">{form.kind === "coupon" ? "كل المطاعم" : "كل المنصة"}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {form.scope === "category" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="po-category" className="text-xs">
                      التصنيف
                    </Label>
                    <Select value={form.categoryId} onValueChange={(v) => patchForm({ categoryId: v })}>
                      <SelectTrigger id="po-category" className="text-xs">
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

                {form.scope === "restaurant" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="po-restaurant" className="text-xs">
                      المطعم
                    </Label>
                    <Select value={form.restaurantId} onValueChange={(v) => patchForm({ restaurantId: v })}>
                      <SelectTrigger id="po-restaurant" className="text-xs">
                        <SelectValue placeholder="اختر المطعم" />
                      </SelectTrigger>
                      <SelectContent>
                        {restaurants.map((r) => (
                          <SelectItem key={r.id} value={r.id}>
                            {r.restaurantName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            </div>

            <div className="p-3.5 bg-muted/20 rounded-lg border border-border/60 space-y-3">
              <span className="text-xs font-bold text-foreground block">قيمة الخصم</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="po-type" className="text-xs">
                    نوع الخصم
                  </Label>
                  <Select
                    value={form.discountType}
                    onValueChange={(v) => patchForm({ discountType: v as ItemDiscountType })}
                  >
                    <SelectTrigger id="po-type" className="text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percent">نسبة مئوية (%)</SelectItem>
                      <SelectItem value="fixed_amount">{form.kind === "coupon" ? "مبلغ ثابت على الطلب (ل.س)" : "مبلغ ثابت للوحدة (ل.س)"}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="po-value" className="text-xs">
                    {form.discountType === "percent"
                      ? "نسبة الخصم (%)"
                      : form.kind === "coupon"
                        ? "مبلغ الخصم على الطلب (ل.س)"
                        : "مبلغ الخصم للوحدة (ل.س)"}
                  </Label>
                  <Input
                    id="po-value"
                    type="number"
                    min="0"
                    max={form.discountType === "percent" ? 100 : undefined}
                    value={form.discountValue}
                    onChange={(e) => patchForm({ discountValue: e.target.value })}
                    className="font-mono text-xs"
                  />
                </div>
                {(form.kind === "offer" || form.discountType === "percent") && (
                <div className="space-y-1.5">
                  <Label htmlFor="po-max" className="text-xs">
                    {form.kind === "coupon" ? "سقف الخصم (ل.س)" : "سقف الخصم لكل سطر (ل.س)"}
                  </Label>
                  <Input
                    id="po-max"
                    type="number"
                    min="1"
                    placeholder="بدون سقف"
                    value={form.maxDiscountAmount}
                    onChange={(e) => patchForm({ maxDiscountAmount: e.target.value })}
                    className="font-mono text-xs"
                  />
                </div>
                )}
              </div>
            </div>

            <ScheduleFields value={form.schedule} onChange={(schedule) => patchForm({ schedule })} />

            <LimitsFields value={form.limits} onChange={(limits) => patchForm({ limits })} />

            <DialogFooter className="gap-2 sm:gap-0 pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsDialogOpen(false)}
                disabled={isSubmitting}
              >
                إلغاء
              </Button>
              <Button type="submit" size="sm" disabled={isSubmitting}>
                {isSubmitting ? "جارٍ الحفظ..." : editingOffer ? "حفظ التعديلات" : "نشر العرض"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="حذف عرض المنصة"
        description={`هل أنت متأكد من حذف العرض "${deleteTarget?.title}" نهائياً؟`}
        confirmLabel="تأكيد الحذف"
        cancelLabel="تراجع"
        variant="destructive"
      />
    </div>
  );
};
