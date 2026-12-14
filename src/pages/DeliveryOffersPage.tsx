import React, { useState, useEffect, useCallback, useMemo } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { Truck, Plus, Calendar, Pencil, Trash2, Power, RefreshCw, Percent, Coins } from "lucide-react";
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
import { restaurantsSupabaseApi } from "../features/restaurants/api/restaurantsSupabaseApi";
import {
  promotionsApi,
  type ApiError,
  type CategoryOption,
  type DeliveryOfferPayload,
} from "../features/promotions/api/promotionsApi";
import {
  EMPTY_SCHEDULE,
  ScheduleFields,
  type ScheduleValue,
} from "../features/promotions/components/ScheduleFields";
import { LimitsFields, limitsToPayload, type LimitsValue } from "../features/promotions/components/LimitsFields";
import { RLS_MESSAGE, isRlsError } from "../features/promotions/utils/promoErrors";
import { computePromoStatus } from "../features/promotions/utils/promoStatus";
import { formatCurrency, formatDamascusDate, toDamascusDateInput } from "../lib/utils";
import type {
  Coupon,
  DeliveryOffer,
  DeliveryOfferScope,
  ItemDiscountType,
  PromoDerivedStatus,
  PromoVisibility,
  Restaurant,
} from "../types";
import { useCan } from "../lib/roles";

type CouponArgs = Parameters<typeof promotionsApi.createCoupon>[0];

/** صف موحّد: عرض توصيل تلقائي أو كوبون توصيل */
interface Row {
  kind: "offer" | "coupon";
  id: string;
  title: string;
  code?: string;
  visibility?: PromoVisibility;
  scope: DeliveryOfferScope;
  categoryId: string | null;
  restaurantIds: string[];
  discountType: ItemDiscountType;
  discountValue: number;
  maxDiscountAmount?: number;
  isActive: boolean;
  validFrom?: string;
  validUntil?: string;
  usedCount: number;
  totalRedemptionLimit?: number;
  spentAmount: number;
  budgetAmount?: number;
  offer?: DeliveryOffer;
  coupon?: Coupon;
}

const rowFromOffer = (o: DeliveryOffer): Row => ({ ...o, kind: "offer", offer: o });

const rowFromCoupon = (c: Coupon): Row => ({
  kind: "coupon",
  id: c.id,
  title: c.title || c.code,
  code: c.code,
  visibility: c.visibility,
  scope: c.categoryId ? "category" : c.restaurantIds?.length ? "restaurants" : "all",
  categoryId: c.categoryId ?? null,
  restaurantIds: c.restaurantIds ?? [],
  discountType: c.discountType === "fixed" ? "fixed_amount" : "percent",
  discountValue: c.discountValue,
  maxDiscountAmount: c.maxDiscountAmount,
  isActive: c.isActive,
  validFrom: c.startDate,
  validUntil: c.endDate,
  usedCount: c.usedCount,
  totalRedemptionLimit: c.totalRedemptionLimit,
  spentAmount: c.spentAmount,
  budgetAmount: c.budgetAmount,
  coupon: c,
});

interface FormState {
  kind: "offer" | "coupon";
  code: string;
  visibility: PromoVisibility;
  title: string;
  scope: DeliveryOfferScope;
  categoryId: string;
  restaurantIds: string[];
  discountType: ItemDiscountType;
  discountValue: string;
  maxDiscountAmount: string;
  minOrderValue: string;
  schedule: ScheduleValue;
  limits: LimitsValue;
}

const emptyForm = (): FormState => ({
  kind: "offer",
  code: "",
  visibility: "PUBLIC",
  title: "",
  scope: "all",
  categoryId: "",
  restaurantIds: [],
  discountType: "percent",
  discountValue: "100",
  maxDiscountAmount: "",
  minOrderValue: "",
  schedule: { ...EMPTY_SCHEDULE, startDate: toDamascusDateInput() },
  limits: { totalLimit: "", budgetAmount: "" },
});

const formFromRow = (r: Row): FormState => {
  const c = r.coupon;
  return {
    ...emptyForm(),
    kind: r.kind,
    code: r.code ?? "",
    visibility: r.visibility ?? "PUBLIC",
    title: r.title,
    scope: r.scope,
    categoryId: r.categoryId ?? "",
    restaurantIds: r.restaurantIds,
    discountType: r.discountType,
    discountValue: String(r.discountValue),
    maxDiscountAmount: r.maxDiscountAmount ? String(r.maxDiscountAmount) : "",
    minOrderValue: (c?.minOrderValue ?? r.offer?.minOrderValue) ? String(c?.minOrderValue ?? r.offer?.minOrderValue) : "",
    schedule: {
      startDate: toDamascusDateInput(r.validFrom),
      endDate: toDamascusDateInput(r.validUntil),
      weekdays: (c?.weekdays ?? r.offer?.weekdays) || [],
      dailyStart: (c?.dailyStart ?? r.offer?.dailyStart) || "",
      dailyEnd: (c?.dailyEnd ?? r.offer?.dailyEnd) || "",
    },
    limits: {
      totalLimit: r.totalRedemptionLimit ? String(r.totalRedemptionLimit) : "",
      ...(c ? { perCustomerLimit: c.perCustomerLimit ? String(c.perCustomerLimit) : "" } : {}),
      budgetAmount: r.budgetAmount ? String(r.budgetAmount) : "",
    },
  };
};

/** يتحقق من النموذج ويعيد الحقول المشتركة للعرض والكوبون، أو رسالة الخطأ */
function validate(form: FormState) {
  if (!form.title.trim()) return { error: "يرجى إدخال عنوان العرض" } as const;
  if (form.kind === "coupon" && !form.code.trim()) return { error: "يرجى إدخال رمز الكوبون" } as const;
  const value = Number(form.discountValue) || 0;
  if (value <= 0) return { error: "يرجى إدخال قيمة خصم أكبر من صفر" } as const;
  if (form.discountType === "percent" && value > 100) {
    return { error: "نسبة الخصم المئوية يجب ألا تتجاوز 100%" } as const;
  }
  if (form.scope === "category" && !form.categoryId) return { error: "يرجى اختيار التصنيف" } as const;
  if (form.scope === "restaurants" && form.restaurantIds.length === 0) {
    return { error: "يرجى اختيار مطعم واحد على الأقل" } as const;
  }
  return {
    common: {
      value,
      categoryId: form.scope === "category" ? form.categoryId : null,
      restaurantIds: form.scope === "restaurants" ? form.restaurantIds : [],
      maxDiscountAmount: form.discountType === "percent" && form.maxDiscountAmount ? Number(form.maxDiscountAmount) : null,
      minOrderValue: Number(form.minOrderValue) || 0,
      weekdays: form.schedule.weekdays.length > 0 ? form.schedule.weekdays : null,
      ...limitsToPayload(form.limits),
    },
  } as const;
}

export const DeliveryOffersPage: React.FC = () => {
  const canCreate = useCan("platform_offers.create");
  const canEdit = useCan("platform_offers.edit");
  const canDelete = useCan("platform_offers.delete");
  const canCreateCoupon = useCan("coupons.create");
  const canEditCoupon = useCan("coupons.edit");
  const canDeleteCoupon = useCan("coupons.delete");
  const [offers, setOffers] = useState<DeliveryOffer[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | PromoDerivedStatus>("all");
  const [kindFilter, setKindFilter] = useState<"all" | Row["kind"]>("all");

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<Row | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Row | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const patchForm = (partial: Partial<FormState>) => setForm((prev) => ({ ...prev, ...partial }));

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [offersRes, couponsRes, restRes, catRes] = await Promise.all([
        promotionsApi.getDeliveryOffers(),
        promotionsApi.getCoupons(),
        restaurantsSupabaseApi.getRestaurants(),
        promotionsApi.getCategories(),
      ]);
      if (offersRes.error) toast.error(`تعذر تحميل عروض التوصيل: ${offersRes.error.message || "خطأ غير متوقع"}`);
      if (couponsRes.error) toast.error(`تعذر تحميل كوبونات التوصيل: ${couponsRes.error.message || "خطأ غير متوقع"}`);
      setOffers(offersRes.data);
      setCoupons(couponsRes.data.filter((c) => c.appliesTo === "delivery"));
      setRestaurants(restRes.data || []);
      setCategories(catRes.data);
    } catch (err) {
      console.error("Error loading delivery offers:", err);
      toast.error("تعذر تحميل عروض التوصيل");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const reportError = (err: ApiError | null, prefix: string) => {
    if (isRlsError(err)) {
      toast.error(RLS_MESSAGE);
    } else if (err?.code === "23514") {
      toast.error("لا يمكن حذف عرض استُخدم في طلبات، أوقفه بدلاً من ذلك");
    } else {
      toast.error(`${prefix}: ${err?.message || "خطأ غير متوقع"}`);
    }
  };

  const describeScope = useCallback(
    (r: Row) => {
      if (r.scope === "category") return `تصنيف: ${categories.find((c) => c.id === r.categoryId)?.name ?? "—"}`;
      if (r.scope === "restaurants") {
        const names = r.restaurantIds.map((id) => restaurants.find((x) => x.id === id)?.restaurantName ?? "—");
        return names.length > 2 ? `${names.slice(0, 2).join("، ")} +${names.length - 2}` : names.join("، ");
      }
      return "كل المنصة";
    },
    [categories, restaurants]
  );

  const rows = useMemo(
    () =>
      [...offers.map(rowFromOffer), ...coupons.map(rowFromCoupon)].map((row) => ({
        ...row,
        scopeLabel: describeScope(row),
        statusInfo: computePromoStatus({
          isActive: row.isActive,
          startDate: row.validFrom,
          endDate: row.validUntil,
          usedCount: row.usedCount,
          totalRedemptionLimit: row.totalRedemptionLimit,
          spentAmount: row.spentAmount,
          budgetAmount: row.budgetAmount,
        }),
      })),
    [offers, coupons, describeScope]
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return rows.filter((r) => {
      if (q && !(r.title.toLowerCase().includes(q) || r.scopeLabel.toLowerCase().includes(q) || (r.code ?? "").toLowerCase().includes(q))) {
        return false;
      }
      if (statusFilter !== "all" && r.statusInfo.status !== statusFilter) return false;
      if (kindFilter !== "all" && r.kind !== kindFilter) return false;
      return true;
    });
  }, [rows, searchQuery, statusFilter, kindFilter]);

  const handleOpenCreate = () => {
    setEditingRow(null);
    setForm({ ...emptyForm(), kind: canCreate ? "offer" : "coupon" });
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (row: Row) => {
    setEditingRow(row);
    setForm(formFromRow(row));
    setIsDialogOpen(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = validate(form);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    const c = result.common;
    const isCoupon = form.kind === "coupon";

    setIsSubmitting(true);
    try {
      let res: { error: ApiError | null };
      if (isCoupon) {
        const payload: Omit<CouponArgs, "funder"> = {
          restaurantId: null,
          appliesTo: "delivery",
          categoryId: c.categoryId,
          restaurantIds: c.restaurantIds,
          code: form.code.trim().toUpperCase().replace(/\s+/g, ""),
          title: form.title.trim(),
          discountType: form.discountType === "percent" ? "percentage" : "fixed",
          discountValue: c.value,
          maxDiscountAmount: c.maxDiscountAmount,
          minOrderValue: c.minOrderValue,
          visibility: form.visibility,
          startDate: form.schedule.startDate || null,
          endDate: form.schedule.endDate || null,
          weekdays: c.weekdays,
          dailyStart: form.schedule.dailyStart || null,
          dailyEnd: form.schedule.dailyEnd || null,
          totalRedemptionLimit: c.totalRedemptionLimit,
          perCustomerLimit: c.perCustomerLimit,
          budgetAmount: c.budgetAmount,
        };
        res = editingRow
          ? await promotionsApi.updateCoupon(editingRow.id, payload)
          : await promotionsApi.createCoupon({ ...payload, funder: "platform" });
      } else {
        const payload: DeliveryOfferPayload = {
          title: form.title,
          scope: form.scope,
          categoryId: c.categoryId,
          restaurantIds: c.restaurantIds,
          discountType: form.discountType,
          discountValue: c.value,
          maxDiscountAmount: c.maxDiscountAmount,
          minOrderValue: c.minOrderValue,
          validFrom: form.schedule.startDate || null,
          validUntil: form.schedule.endDate || null,
          weekdays: c.weekdays,
          dailyStart: form.schedule.dailyStart || null,
          dailyEnd: form.schedule.dailyEnd || null,
          totalRedemptionLimit: c.totalRedemptionLimit,
          budgetAmount: c.budgetAmount,
        };
        res = editingRow
          ? await promotionsApi.updateDeliveryOffer(editingRow.id, payload)
          : await promotionsApi.createDeliveryOffer(payload);
      }
      if (res.error) {
        if (isCoupon && res.error.code === "23505") {
          toast.error("هذا الرمز مستخدم مسبقاً");
          return;
        }
        reportError(res.error, editingRow ? "فشل تعديل العرض" : "فشل إنشاء العرض");
        return;
      }
      toast.success(editingRow ? `تم تحديث العرض "${form.title}"` : `تم نشر عرض التوصيل "${form.title}"`);
      setIsDialogOpen(false);
      loadData();
    } catch (err) {
      reportError(err as ApiError, "حدث خطأ غير متوقع");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (row: Row) => {
    const next = !row.isActive;
    const res =
      row.kind === "coupon"
        ? await promotionsApi.toggleCouponActive(row.id, next)
        : await promotionsApi.toggleDeliveryOfferActive(row.id, next);
    if (res.error) {
      reportError(res.error, "فشل تحديث الحالة");
      return;
    }
    toast.info(next ? `تم تفعيل العرض "${row.title}"` : `تم إيقاف العرض "${row.title}" مؤقتاً`);
    loadData();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const res =
      deleteTarget.kind === "coupon"
        ? await promotionsApi.deleteCoupon(deleteTarget.id)
        : await promotionsApi.deleteDeliveryOffer(deleteTarget.id);
    if (res.error) {
      reportError(res.error, "فشل حذف العرض");
      return;
    }
    toast.success(`تم حذف العرض "${deleteTarget.title}"`);
    setDeleteTarget(null);
    loadData();
  };

  const toggleRestaurant = (id: string) =>
    patchForm({
      restaurantIds: form.restaurantIds.includes(id)
        ? form.restaurantIds.filter((x) => x !== id)
        : [...form.restaurantIds, id],
    });

  const columns: ColumnDef<(typeof rows)[number]>[] = [
    {
      accessorKey: "title",
      header: "العرض",
      cell: ({ row }) => {
        const r = row.original;
        return (
          <div className="space-y-1 max-w-[220px]">
            <div className="flex items-center gap-1.5 font-bold text-xs text-foreground">
              <Truck className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="truncate">{r.title}</span>
            </div>
            {r.code && <p className="text-xs font-mono text-foreground">{r.code}</p>}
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
            {r.kind === "offer" ? "تلقائي" : r.visibility === "PRIVATE" ? "كوبون خاص" : "كوبون عام"}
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
        const r = row.original;
        const isPct = r.discountType === "percent";
        return (
          <div className="space-y-1">
            <div className="flex items-center gap-1 font-bold text-xs text-foreground">
              {isPct ? (
                <Percent className="w-3.5 h-3.5 text-warning-strong shrink-0" />
              ) : (
                <Coins className="w-3.5 h-3.5 text-success-strong shrink-0" />
              )}
              <span>
                {isPct ? (r.discountValue >= 100 ? "توصيل مجاني" : `${r.discountValue}%`) : formatCurrency(r.discountValue)}
              </span>
            </div>
            {r.maxDiscountAmount ? (
              <span className="text-xs text-muted-foreground block">السقف: {formatCurrency(r.maxDiscountAmount)}</span>
            ) : null}
          </div>
        );
      },
    },
    {
      id: "usage",
      header: "الاستعمال والمصروف",
      cell: ({ row }) => {
        const r = row.original;
        return (
          <div className="text-xs text-muted-foreground space-y-0.5">
            <p>
              الاستعمال:{" "}
              <span className="font-semibold text-foreground font-mono">
                {r.usedCount}
                {r.totalRedemptionLimit ? ` / ${r.totalRedemptionLimit}` : ""}
              </span>
            </p>
            <p>
              المصروف:{" "}
              <span className="font-semibold text-foreground">
                {formatCurrency(r.spentAmount)}
                {r.budgetAmount ? ` / ${formatCurrency(r.budgetAmount)}` : ""}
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
        const r = row.original;
        return (
          <div className="space-y-1 max-w-[130px]">
            <Badge variant={r.statusInfo.badgeVariant}>{r.statusInfo.label}</Badge>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Calendar className="w-3 h-3 shrink-0" />
              <span>{r.validUntil ? formatDamascusDate(r.validUntil) : "دائم"}</span>
            </div>
          </div>
        );
      },
    },
    {
      id: "actions",
      header: "الإجراءات",
      cell: ({ row }) => {
        const r = row.original;
        const canEditRow = r.kind === "coupon" ? canEditCoupon : canEdit;
        const canDeleteRow = r.kind === "coupon" ? canDeleteCoupon : canDelete;
        return (
          <div className="flex items-center gap-1">
            {canEditRow && (
              <Button
                variant="ghost"
                size="iconSm"
                onClick={() => handleOpenEdit(r)}
                title="تعديل العرض"
                className="text-muted-foreground hover:text-foreground hover:bg-muted"
              >
                <Pencil className="w-3.5 h-3.5" />
              </Button>
            )}
            {canEditRow && (
              <Button
                variant="ghost"
                size="iconSm"
                onClick={() => handleToggleActive(r)}
                title={r.isActive ? "إيقاف العرض مؤقتاً" : "تفعيل العرض"}
                className={
                  r.isActive
                    ? "text-warning-strong hover:text-warning-strong hover:bg-warning/10"
                    : "text-success-strong hover:bg-success/10"
                }
              >
                <Power className="w-3.5 h-3.5" />
              </Button>
            )}
            {canDeleteRow && (
              <Button
                variant="ghost"
                size="iconSm"
                onClick={() => setDeleteTarget(r)}
                title="حذف العرض"
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const isCoupon = form.kind === "coupon";

  return (
    <div className="space-y-6">
      <PageHeader
        title="عروض التوصيل"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadData} disabled={isLoading} className="gap-1.5 text-xs">
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </Button>
            {(canCreate || canCreateCoupon) && (
              <Button onClick={handleOpenCreate} size="sm" className="gap-2">
                <Plus className="w-4 h-4" />
                <span>إنشاء عرض توصيل</span>
              </Button>
            )}
          </div>
        }
      />

      <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
        خصم على رسوم التوصيل فقط، وتتحمل المنصة كلفته. يُطبَّق الأكبر بين العرض التلقائي وكوبون التوصيل، ولا يتراكمان.
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[200px]">
          <Input
            placeholder="بحث بالعنوان أو النطاق أو الرمز..."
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
        data={filteredRows}
        isLoading={isLoading}
        searchColumnKey="title"
        searchPlaceholder="بحث سريع في العروض المعروضة..."
        emptyTitle="لا توجد عروض توصيل"
        emptyDescription="أنشئ أول عرض توصيل تلقائي أو كوبون."
      />

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingRow ? `تعديل العرض: ${editingRow.title}` : "إنشاء عرض توصيل"}</DialogTitle>
            <DialogDescription>
              {isCoupon
                ? "يطبّقه الزبون برمز ويأخذ خانة الكوبون في الطلب، وتتحمل المنصة كلفته"
                : "يُطبَّق تلقائياً على رسوم التوصيل ضمن النطاق المحدد، وتتحمل المنصة كلفته"}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitForm} className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label htmlFor="do-kind" className="text-xs font-semibold">
                نوع العرض
              </Label>
              <Select
                value={form.kind}
                disabled={editingRow !== null}
                onValueChange={(v) => {
                  const kind = v as FormState["kind"];
                  patchForm({ kind, limits: { ...form.limits, perCustomerLimit: kind === "coupon" ? "" : undefined } });
                }}
              >
                <SelectTrigger id="do-kind" className="text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="offer" disabled={!canCreate}>عرض تلقائي</SelectItem>
                  <SelectItem value="coupon" disabled={!canCreateCoupon}>كوبون</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="do-title" className="text-xs font-semibold">
                العنوان (إلزامي)
              </Label>
              <Input
                id="do-title"
                placeholder="مثال: توصيل مجاني لعطلة نهاية الأسبوع"
                value={form.title}
                onChange={(e) => patchForm({ title: e.target.value })}
                className="text-xs"
                required
              />
            </div>

            {isCoupon && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="do-code" className="text-xs font-semibold">
                    الرمز (إلزامي)
                  </Label>
                  <Input
                    id="do-code"
                    placeholder="FREEDELIVERY"
                    value={form.code}
                    onChange={(e) => patchForm({ code: e.target.value.toUpperCase().replace(/\s+/g, "") })}
                    className="font-mono text-xs"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="do-visibility" className="text-xs">
                    الظهور
                  </Label>
                  <Select value={form.visibility} onValueChange={(v) => patchForm({ visibility: v as PromoVisibility })}>
                    <SelectTrigger id="do-visibility" className="text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PUBLIC">عام — يظهر في التطبيق للجميع</SelectItem>
                      <SelectItem value="PRIVATE">خاص — يعمل فقط لمن يدخل الرمز</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            <div className="p-3.5 bg-muted/20 rounded-lg border border-border/60 space-y-3">
              <span className="text-xs font-bold text-foreground block">نطاق العرض</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="do-scope" className="text-xs">
                    النطاق
                  </Label>
                  <Select value={form.scope} onValueChange={(v) => patchForm({ scope: v as DeliveryOfferScope })}>
                    <SelectTrigger id="do-scope" className="text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">كل المنصة</SelectItem>
                      <SelectItem value="category">تصنيف مطاعم</SelectItem>
                      <SelectItem value="restaurants">مطاعم محددة</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {form.scope === "category" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="do-category" className="text-xs">
                      التصنيف
                    </Label>
                    <Select value={form.categoryId} onValueChange={(v) => patchForm({ categoryId: v })}>
                      <SelectTrigger id="do-category" className="text-xs">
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

              {form.scope === "restaurants" && (
                <div className="space-y-1.5">
                  <Label className="text-xs">المطاعم ({form.restaurantIds.length} محدد)</Label>
                  <div className="max-h-40 overflow-y-auto rounded-md border bg-background p-2 space-y-1">
                    {restaurants.map((r) => (
                      <label key={r.id} className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.restaurantIds.includes(r.id)}
                          onChange={() => toggleRestaurant(r.id)}
                        />
                        <span>{r.restaurantName}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="p-3.5 bg-muted/20 rounded-lg border border-border/60 space-y-3">
              <span className="text-xs font-bold text-foreground block">قيمة الخصم على رسوم التوصيل</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="do-type" className="text-xs">
                    نوع الخصم
                  </Label>
                  <Select
                    value={form.discountType}
                    onValueChange={(v) => patchForm({ discountType: v as ItemDiscountType })}
                  >
                    <SelectTrigger id="do-type" className="text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percent">نسبة مئوية (100% = توصيل مجاني)</SelectItem>
                      <SelectItem value="fixed_amount">مبلغ ثابت (ل.س)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="do-value" className="text-xs">
                    {form.discountType === "percent" ? "نسبة الخصم (%)" : "مبلغ الخصم (ل.س)"}
                  </Label>
                  <Input
                    id="do-value"
                    type="number"
                    min="0"
                    max={form.discountType === "percent" ? 100 : undefined}
                    value={form.discountValue}
                    onChange={(e) => patchForm({ discountValue: e.target.value })}
                    className="font-mono text-xs"
                  />
                </div>
                {form.discountType === "percent" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="do-max" className="text-xs">
                      سقف الخصم (ل.س)
                    </Label>
                    <Input
                      id="do-max"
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
              <div className="space-y-1.5 sm:w-1/3">
                <Label htmlFor="do-min-order" className="text-xs">
                  الحد الأدنى للطلب (ل.س)
                </Label>
                <Input
                  id="do-min-order"
                  type="number"
                  min="0"
                  placeholder="0"
                  value={form.minOrderValue}
                  onChange={(e) => patchForm({ minOrderValue: e.target.value })}
                  className="font-mono text-xs"
                />
              </div>
            </div>

            <ScheduleFields value={form.schedule} onChange={(schedule) => patchForm({ schedule })} />

            <LimitsFields value={form.limits} onChange={(limits) => patchForm({ limits })} />

            <DialogFooter className="gap-2 sm:gap-0 pt-3">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsDialogOpen(false)} disabled={isSubmitting}>
                إلغاء
              </Button>
              <Button type="submit" size="sm" disabled={isSubmitting}>
                {isSubmitting ? "جارٍ الحفظ..." : editingRow ? "حفظ التعديلات" : "نشر العرض"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="حذف عرض التوصيل"
        description={`هل أنت متأكد من حذف العرض "${deleteTarget?.title}" نهائياً؟`}
        confirmLabel="تأكيد الحذف"
        cancelLabel="تراجع"
        variant="destructive"
      />
    </div>
  );
};
