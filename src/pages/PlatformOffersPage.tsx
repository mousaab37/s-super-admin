import React, { useState, useEffect, useCallback, useMemo } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import {
  Globe,
  Plus,
  Percent,
  Coins,
  Truck,
  Calendar,
  Trash2,
  Power,
  RefreshCw,
  Pencil,
  Info,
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
import { Switch } from "../components/ui/switch";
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
  ItemDiscountType,
  PlatformOffer,
  PlatformOfferScope,
  PromoDerivedStatus,
  Restaurant,
} from "../types";
import { useCan } from "../lib/roles";


interface OfferFormState {
  title: string;
  description: string;
  scope: PlatformOfferScope;
  categoryId: string;
  restaurantId: string;
  discountType: ItemDiscountType;
  discountValue: string;
  maxDiscountAmount: string;
  isFreeDelivery: boolean;
  schedule: ScheduleValue;
  limits: LimitsValue;
}

const emptyForm = (): OfferFormState => ({
  title: "",
  description: "",
  scope: "all",
  categoryId: "",
  restaurantId: "",
  discountType: "percent",
  discountValue: "",
  maxDiscountAmount: "",
  isFreeDelivery: false,
  schedule: { ...EMPTY_SCHEDULE, startDate: toDamascusDateInput() },
  limits: { totalLimit: "", budgetAmount: "" },
});

const formFromOffer = (offer: PlatformOffer): OfferFormState => ({
  title: offer.title,
  description: offer.description || "",
  scope: offer.scope,
  categoryId: offer.categoryId ?? "",
  restaurantId: offer.restaurantId ?? "",
  discountType: offer.discountType,
  discountValue: offer.discountValue ? String(offer.discountValue) : "",
  maxDiscountAmount: offer.maxDiscountAmount ? String(offer.maxDiscountAmount) : "",
  isFreeDelivery: offer.isFreeDelivery,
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

/** يتحقق من النموذج ويعيد الحمولة، أو رسالة الخطأ */
function buildPayload(form: OfferFormState): { payload: PlatformOfferPayload } | { error: string } {
  if (!form.title.trim()) return { error: "يرجى إدخال عنوان العرض" };

  const value = Number(form.discountValue) || 0;
  if (!form.isFreeDelivery && value <= 0) {
    return { error: "يرجى إدخال قيمة خصم أكبر من صفر، أو تفعيل التوصيل المجاني" };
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
    isFreeDelivery: form.isFreeDelivery,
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
  const [offers, setOffers] = useState<PlatformOffer[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | PromoDerivedStatus>("all");
  const [scopeFilter, setScopeFilter] = useState<"any" | PlatformOfferScope>("any");

  // Dialogs
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<PlatformOffer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PlatformOffer | null>(null);
  const [form, setForm] = useState<OfferFormState>(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const patchForm = (partial: Partial<OfferFormState>) => setForm((prev) => ({ ...prev, ...partial }));

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [offersRes, restRes, catRes] = await Promise.all([
        promotionsApi.getPlatformOffers(),
        restaurantsSupabaseApi.getRestaurants(),
        promotionsApi.getCategories(),
      ]);

      if (offersRes.error) {
        toast.error(`تعذر تحميل عروض المنصة: ${offersRes.error.message || "خطأ غير متوقع"}`);
      }
      setOffers(offersRes.data);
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

  const handleOpenEdit = (offer: PlatformOffer) => {
    setEditingOffer(offer);
    setForm(formFromOffer(offer));
    setIsDialogOpen(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = buildPayload(form);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = editingOffer
        ? await promotionsApi.updatePlatformOffer(editingOffer.id, result.payload)
        : await promotionsApi.createPlatformOffer(result.payload);
      if (res.error) {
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

  const handleToggleActive = async (offer: PlatformOffer) => {
    const next = !offer.isActive;
    const res = await promotionsApi.togglePlatformOfferActive(offer.id, next);
    if (res.error) {
      reportError(res.error, "فشل تحديث الحالة");
      return;
    }
    toast.info(next ? `تم تفعيل العرض "${offer.title}"` : `تم إيقاف العرض "${offer.title}" مؤقتاً`);
    loadData();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await promotionsApi.deletePlatformOffer(deleteTarget.id);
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
      offers.map((offer) => ({
        ...offer,
        statusInfo: computePromoStatus({
          isActive: offer.isActive,
          startDate: offer.validFrom,
          endDate: offer.validUntil,
          usedCount: offer.usedCount,
          totalRedemptionLimit: offer.totalRedemptionLimit,
          spentAmount: offer.spentAmount,
          budgetAmount: offer.budgetAmount,
        }),
      })),
    [offers]
  );

  const filteredOffers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return offersWithStatus.filter((offer) => {
      if (q) {
        const matches =
          offer.title.toLowerCase().includes(q) ||
          describePlatformScope(offer).toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (statusFilter !== "all" && offer.statusInfo.status !== statusFilter) return false;
      if (scopeFilter !== "any" && offer.scope !== scopeFilter) return false;
      return true;
    });
  }, [offersWithStatus, searchQuery, statusFilter, scopeFilter]);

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
            {offer.description && (
              <p className="text-xs text-muted-foreground truncate">{offer.description}</p>
            )}
          </div>
        );
      },
    },
    {
      id: "scope",
      header: "النطاق",
      cell: ({ row }) => (
        <Badge variant="default" className="max-w-[180px] truncate">
          {describePlatformScope(row.original)}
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
                  <Percent className="w-3.5 h-3.5 text-warning shrink-0" />
                ) : (
                  <Coins className="w-3.5 h-3.5 text-success shrink-0" />
                )}
                <span>{isPct ? `${offer.discountValue}%` : `${formatCurrency(offer.discountValue)} للوحدة`}</span>
              </div>
            )}
            {offer.maxDiscountAmount ? (
              <span className="text-xs text-muted-foreground block">
                سقف لكل سطر: {formatCurrency(offer.maxDiscountAmount)}
              </span>
            ) : null}
            {offer.isFreeDelivery && (
              <Badge variant="info" className="gap-1">
                <Truck className="w-3 h-3" />
                <span>توصيل مجاني</span>
              </Badge>
            )}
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
        return (
          <div className="flex items-center gap-1">
            {canEdit && (<Button
              variant="ghost"
              size="iconSm"
              onClick={() => handleOpenEdit(offer)}
              title="تعديل العرض"
              className="text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              <Pencil className="w-3.5 h-3.5" />
            </Button>)}
            {canEdit && (<Button
              variant="ghost"
              size="iconSm"
              onClick={() => handleToggleActive(offer)}
              title={offer.isActive ? "إيقاف العرض مؤقتاً" : "تفعيل العرض"}
              className={
                offer.isActive
                  ? "text-warning hover:text-warning hover:bg-warning/10"
                  : "text-success hover:bg-success/10"
              }
            >
              <Power className="w-3.5 h-3.5" />
            </Button>)}
            {canDelete && (<Button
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
            {canCreate && (<Button onClick={handleOpenCreate} size="sm" className="gap-2">
              <Plus className="w-4 h-4" />
              <span>إنشاء عرض منصة</span>
            </Button>)}
          </div>
        }
      />

      <div className="flex items-start gap-2 px-4 py-2.5 rounded-lg border border-primary/20 bg-primary/5 text-xs text-primary">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          عرض المنصة يشمل تصنيف مطاعم كاملاً أو مطعماً واحداً أو كل المنصة. إن كان على الصنف عرض من المطعم، يُطبَّق عرض المطعم ويُلغى عرض المنصة. العدّادات تتحرك عند الطلب وترجع عند الإلغاء، والحدود والميزانية توقف العرض تلقائياً.
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3 bg-card p-3 rounded-lg border">
        <div className="flex-1 min-w-[200px]">
          <Input
            placeholder="بحث بالعنوان أو النطاق..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="text-xs h-9"
          />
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
              يُطبَّق تلقائياً على الأصناف ضمن النطاق المحدد، ويتحمل كلفته المنصة
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitForm} className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label htmlFor="po-title" className="text-xs font-semibold">
                عنوان العرض (إلزامي)
              </Label>
              <Input
                id="po-title"
                placeholder="مثال: خصم 15% على كل مطاعم الشوي"
                value={form.title}
                onChange={(e) => patchForm({ title: e.target.value })}
                className="text-xs"
                required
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
                      <SelectItem value="category">تصنيف مطاعم</SelectItem>
                      <SelectItem value="restaurant">مطعم واحد</SelectItem>
                      <SelectItem value="all">كل المنصة</SelectItem>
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
                      <SelectItem value="fixed_amount">مبلغ ثابت للوحدة (ل.س)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="po-value" className="text-xs">
                    {form.discountType === "percent" ? "نسبة الخصم (%)" : "مبلغ الخصم للوحدة (ل.س)"}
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
                <div className="space-y-1.5">
                  <Label htmlFor="po-max" className="text-xs">
                    سقف الخصم لكل سطر (ل.س)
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
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-lg border bg-background text-xs">
                <div className="space-y-0.5">
                  <Label htmlFor="po-free-delivery" className="font-semibold text-xs cursor-pointer">
                    توصيل مجاني
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    تتحمل المنصة رسوم التوصيل عن الزبون
                  </p>
                </div>
                <Switch
                  id="po-free-delivery"
                  checked={form.isFreeDelivery}
                  onCheckedChange={(checked) => patchForm({ isFreeDelivery: checked })}
                />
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
