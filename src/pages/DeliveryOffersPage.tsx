import React, { useState, useEffect, useCallback, useMemo } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import {
  Truck,
  Plus,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  Store,
  Coins,
  Eye,
  Pencil,
  Trash2,
  Power,
  RefreshCw,
  Info,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { DataTable } from "../components/shared/DataTable";
import { ConfirmDialog } from "../components/shared/ConfirmDialog";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Card } from "../components/ui/card";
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
  type MenuItemOption,
} from "../features/promotions/api/promotionsApi";
import { formatCurrency, formatDamascusDate, toDamascusDateInput } from "../lib/utils";
import { ARABIC_WEEKDAYS, formatWeekdays } from "../features/promotions/utils/promoStatus";
import { RLS_MESSAGE, isRlsError, promoLimitMessage } from "../features/promotions/utils/promoErrors";
import { describePlatformScope } from "../features/promotions/utils/platformOfferScope";
import type { ItemDiscount, PlatformOffer, PromoSettings, Restaurant } from "../types";
import { useCan } from "../lib/roles";

/** صف في جدول التوصيل المجاني: عرض صنف (قابل للتعديل هنا) أو عرض منصة (للقراءة فقط) */
type DeliveryRow =
  | { origin: "item"; offer: ItemDiscount }
  | { origin: "platform"; offer: PlatformOffer };

export const DeliveryOffersPage: React.FC = () => {
  const canCreate = useCan("platform_offers.create");
  const canEdit = useCan("platform_offers.edit");
  const canDelete = useCan("platform_offers.delete");
  const [deliveryOffers, setDeliveryOffers] = useState<ItemDiscount[]>([]);
  const [platformOffers, setPlatformOffers] = useState<PlatformOffer[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [promoSettings, setPromoSettings] = useState<PromoSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  // Dialogs
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<ItemDiscount | null>(null);
  const [viewModalOffer, setViewModalOffer] = useState<ItemDiscount | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ItemDiscount | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  // Form states
  const [formRestaurantId, setFormRestaurantId] = useState("");
  const [formMenuItems, setFormMenuItems] = useState<MenuItemOption[]>([]);
  const [formMenuItemId, setFormMenuItemId] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formDiscountType, setFormDiscountType] = useState<"percent" | "fixed_amount">("percent");
  const [formDiscountValue, setFormDiscountValue] = useState<number>(0);
  const [formValidFrom, setFormValidFrom] = useState("");
  const [formValidUntil, setFormValidUntil] = useState("");
  const [formWeekdays, setFormWeekdays] = useState<number[]>([]);
  const [formDailyStart, setFormDailyStart] = useState("");
  const [formDailyEnd, setFormDailyEnd] = useState("");
  const [formTotalLimit, setFormTotalLimit] = useState("");
  const [formBudgetAmount, setFormBudgetAmount] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadingMenuItems, setLoadingMenuItems] = useState(false);

  // Load Data
  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [offersRes, platformRes, restRes, settings] = await Promise.all([
        promotionsApi.getItemDiscounts(),
        promotionsApi.getPlatformOffers(),
        restaurantsSupabaseApi.getRestaurants(),
        promotionsApi.getPromoSettings(),
      ]);

      if (offersRes.error) {
        toast.error(`تعذر تحميل عروض التوصيل: ${offersRes.error.message || "خطأ غير متوقع"}`);
      }
      setDeliveryOffers((offersRes.data || []).filter((d) => d.isFreeDelivery));
      if (platformRes.error) {
        toast.error(`تعذر تحميل عروض المنصة: ${platformRes.error.message || "خطأ غير متوقع"}`);
      }
      setPlatformOffers(platformRes.data.filter((p) => p.isFreeDelivery));
      if (restRes.data) {
        setRestaurants(restRes.data);
      }
      setPromoSettings(settings.data);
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

  const rows = useMemo<DeliveryRow[]>(
    () => [
      ...deliveryOffers.map((offer): DeliveryRow => ({ origin: "item", offer })),
      ...platformOffers.map((offer): DeliveryRow => ({ origin: "platform", offer })),
    ],
    [deliveryOffers, platformOffers]
  );

  // KPIs (real data only)
  const kpis = useMemo(() => {
    const activeCount = rows.filter((r) => r.offer.isActive).length;
    const totalUsed = rows.reduce((sum, r) => sum + (r.offer.usedCount || 0), 0);
    // Money totals stay on item offers only (as before task23): a platform offer's spend mixes discounts
    // and free delivery. Server-side campaign totals come with task28.
    const totalSpent = deliveryOffers.reduce((sum, o) => sum + (o.spentAmount || 0), 0);
    const totalBudget = deliveryOffers.reduce((sum, o) => sum + (o.budgetAmount || 0), 0);
    return { activeCount, totalUsed, totalSpent, totalBudget };
  }, [rows, deliveryOffers]);

  // Filtered list
  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      const { offer } = row;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          row.origin === "item"
            ? offer.title.toLowerCase().includes(q) ||
              row.offer.restaurantName?.toLowerCase().includes(q) ||
              row.offer.menuItemName?.toLowerCase().includes(q)
            : offer.title.toLowerCase().includes(q) ||
              describePlatformScope(row.offer).toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (statusFilter === "active" && !offer.isActive) return false;
      if (statusFilter === "inactive" && offer.isActive) return false;
      return true;
    });
  }, [rows, searchQuery, statusFilter]);

  const loadMenuItemsFor = async (restaurantId: string, selectFirst: boolean) => {
    if (!restaurantId) {
      setFormMenuItems([]);
      return;
    }
    setLoadingMenuItems(true);
    try {
      const res = await promotionsApi.getMenuItemsByRestaurant(restaurantId);
      setFormMenuItems(res.data || []);
      if (selectFirst && res.data && res.data.length > 0) {
        setFormMenuItemId(res.data[0].id);
      }
    } catch (err) {
      console.warn("Failed to load menu items for restaurant:", err);
    } finally {
      setLoadingMenuItems(false);
    }
  };

  const handleRestaurantChange = async (newRestId: string) => {
    setFormRestaurantId(newRestId);
    setFormMenuItemId("");
    await loadMenuItemsFor(newRestId, true);
  };

  // Handlers
  const handleOpenCreate = async () => {
    setEditingOffer(null);
    const initialRestId = restaurants[0]?.id || "";
    setFormRestaurantId(initialRestId);
    setFormMenuItemId("");
    setFormMenuItems([]);
    setFormTitle("");
    setFormDescription("");
    setFormDiscountType("percent");
    setFormDiscountValue(0);
    setFormValidFrom(toDamascusDateInput());
    setFormValidUntil("");
    setFormWeekdays([]);
    setFormDailyStart("");
    setFormDailyEnd("");
    setFormTotalLimit("");
    setFormBudgetAmount("");
    setIsDialogOpen(true);
    await loadMenuItemsFor(initialRestId, true);
  };

  const handleOpenEdit = async (offer: ItemDiscount) => {
    setEditingOffer(offer);
    setFormRestaurantId(offer.restaurantId);
    setFormMenuItemId(offer.menuItemId);
    setFormTitle(offer.title);
    setFormDescription(offer.description || "");
    setFormDiscountType(offer.discountType);
    setFormDiscountValue(offer.discountValue);
    setFormValidFrom(toDamascusDateInput(offer.validFrom));
    setFormValidUntil(toDamascusDateInput(offer.validUntil));
    setFormWeekdays(offer.weekdays || []);
    setFormDailyStart(offer.dailyStart || "");
    setFormDailyEnd(offer.dailyEnd || "");
    setFormTotalLimit(offer.totalRedemptionLimit ? String(offer.totalRedemptionLimit) : "");
    setFormBudgetAmount(offer.budgetAmount ? String(offer.budgetAmount) : "");
    setIsDialogOpen(true);
    await loadMenuItemsFor(offer.restaurantId, false);
  };

  const reportError = (err: any, prefix: string) => {
    const limitMsg = promoLimitMessage(err, promoSettings);
    if (isRlsError(err)) {
      toast.error(RLS_MESSAGE);
    } else if (limitMsg) {
      toast.error(limitMsg);
    } else {
      toast.error(`${prefix}: ${err?.message || "خطأ غير متوقع"}`);
    }
  };

  const handleSaveOffer = async () => {
    if (!formRestaurantId) {
      toast.error("يرجى اختيار المطعم");
      return;
    }
    if (!formMenuItemId) {
      toast.error("يرجى اختيار الصنف المرتبط بعرض التوصيل");
      return;
    }
    if (!formTitle.trim()) {
      toast.error("يرجى إدخال عنوان حملة التوصيل المجاني");
      return;
    }
    if (formDiscountValue < 0) {
      toast.error("قيمة الخصم لا يمكن أن تكون سالبة");
      return;
    }
    if (formDiscountType === "percent") {
      const maxAllowed = promoSettings?.promoMaxDiscountPercent || 50;
      if (formDiscountValue > 100) {
        toast.error("نسبة الخصم المئوية يجب أن تكون بين 0% و 100%");
        return;
      }
      if (formDiscountValue > maxAllowed) {
        toast.error(
          `نسبة الخصم (${formDiscountValue}%) تتجاوز السقف المحدد في إعدادات المنصة (${maxAllowed}%)`
        );
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const common = {
        title: formTitle.trim(),
        description: formDescription,
        discountType: formDiscountType,
        discountValue: Number(formDiscountValue) || 0,
        isFreeDelivery: true,
        validFrom: formValidFrom || null,
        validUntil: formValidUntil || null,
        weekdays: formWeekdays.length > 0 ? formWeekdays : null,
        dailyStart: formDailyStart || null,
        dailyEnd: formDailyEnd || null,
        totalRedemptionLimit: formTotalLimit ? Number(formTotalLimit) : null,
        budgetAmount: formBudgetAmount ? Number(formBudgetAmount) : null,
      };

      if (editingOffer) {
        const res = await promotionsApi.updateItemDiscount(editingOffer.id, common);
        if (res.error) {
          reportError(res.error, "فشل تعديل عرض التوصيل");
          return;
        }
        toast.success("تم تحديث حملة التوصيل المجاني بنجاح");
      } else {
        const res = await promotionsApi.createItemDiscount({
          menuItemId: formMenuItemId,
          ...common,
        });
        if (res.error) {
          reportError(res.error, "فشل إنشاء عرض التوصيل");
          return;
        }
        toast.success("تم إنشاء حملة التوصيل المجاني بنجاح");
      }

      setIsDialogOpen(false);
      loadData();
    } catch (err: any) {
      reportError(err, "حدث خطأ غير متوقع");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (offer: ItemDiscount) => {
    try {
      const next = !offer.isActive;
      const res = await promotionsApi.toggleItemDiscountActive(offer.id, next);
      if (!res.success) {
        reportError(res.error, "فشل تحديث الحالة");
        return;
      }
      toast.success(next ? "تم تفعيل عرض التوصيل بنجاح" : "تم إيقاف عرض التوصيل مؤقتاً");
      loadData();
    } catch (err: any) {
      reportError(err, "فشل تحديث الحالة");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await promotionsApi.deleteItemDiscount(deleteTarget.id);
      if (!res.success) {
        reportError(res.error, "فشل حذف عرض التوصيل");
        return;
      }
      toast.success("تم حذف عرض التوصيل بنجاح");
      setIsDeleteDialogOpen(false);
      setDeleteTarget(null);
      loadData();
    } catch (err: any) {
      reportError(err, "فشل حذف عرض التوصيل");
    }
  };

  const toggleWeekday = (day: number) => {
    setFormWeekdays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const formatExtraDiscount = (o: Pick<ItemDiscount, "discountType" | "discountValue">) =>
    o.discountType === "percent" ? `${o.discountValue}%` : formatCurrency(o.discountValue);

  const columns: ColumnDef<DeliveryRow>[] = [
    // Column 1: حملة التوصيل
    {
      accessorKey: "title",
      header: "حملة التوصيل",
      cell: ({ row }) => {
        const { offer } = row.original;
        return (
          <div className="space-y-1 max-w-[220px]">
            <div className="flex items-center gap-1.5 font-bold text-xs text-foreground">
              <Truck className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="truncate">{offer.title}</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge variant="info">
                توصيل مجاني
              </Badge>
              {offer.discountValue > 0 && (
                <Badge variant="default">
                  + خصم {formatExtraDiscount(offer)}
                </Badge>
              )}
            </div>
            {offer.description && (
              <p className="text-xs text-muted-foreground truncate">{offer.description}</p>
            )}
          </div>
        );
      },
    },
    // Column: المصدر
    {
      id: "source",
      header: "المصدر",
      cell: ({ row }) => (
        <Badge variant={row.original.origin === "platform" ? "info" : "secondary"}>
          {row.original.origin === "platform" ? "عرض منصة" : "صنف"}
        </Badge>
      ),
    },
    // Column 2: المطعم والصنف (أو نطاق عرض المنصة)
    {
      id: "restaurant",
      header: "المطعم والصنف",
      cell: ({ row }) => {
        const item = row.original;
        if (item.origin === "platform") {
          return (
            <p className="text-xs font-medium text-foreground truncate max-w-[180px]">
              {describePlatformScope(item.offer)}
            </p>
          );
        }
        return (
          <div className="space-y-0.5 text-xs">
            <div className="flex items-center gap-1.5 font-medium text-foreground">
              <Store className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span className="truncate max-w-[140px]">{item.offer.restaurantName}</span>
            </div>
            <p className="text-xs text-muted-foreground truncate max-w-[160px]">
              {item.offer.menuItemName}
            </p>
          </div>
        );
      },
    },
    // Column 3: الاستخدام
    {
      id: "usage",
      header: "الاستخدام",
      cell: ({ row }) => {
        const { offer } = row.original;
        return (
          <div className="text-xs text-muted-foreground space-y-0.5">
            <p>
              مرات الاستخدام:{" "}
              <span className="font-semibold text-foreground">{offer.usedCount}</span>
              {offer.totalRedemptionLimit ? ` / ${offer.totalRedemptionLimit}` : ""}
            </p>
            <p className="text-xs">
              المصروف: {formatCurrency(offer.spentAmount)}
              {offer.budgetAmount ? ` من ${formatCurrency(offer.budgetAmount)}` : ""}
            </p>
          </div>
        );
      },
    },
    // Column 4: الحالة والصلاحية
    {
      accessorKey: "isActive",
      header: "الحالة والصلاحية",
      cell: ({ row }) => {
        const { offer } = row.original;
        return (
          <div className="space-y-1 max-w-[130px]">
            <Badge variant={offer.isActive ? "success" : "secondary"}>
              <span>{offer.isActive ? "نشط ومفعل" : "معطل"}</span>
            </Badge>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Calendar className="w-3 h-3 shrink-0" />
              <span>{offer.validUntil ? formatDamascusDate(offer.validUntil) : "دائم"}</span>
            </div>
          </div>
        );
      },
    },
    // Column 5: الإجراءات
    {
      id: "actions",
      header: "الإجراءات",
      cell: ({ row }) => {
        const item = row.original;
        if (item.origin === "platform") {
          return (
            <span className="text-xs text-muted-foreground">
              للقراءة فقط: التعديل من صفحة عروض المنصة
            </span>
          );
        }
        const offer = item.offer;
        return (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="iconSm"
              onClick={() => setViewModalOffer(offer)}
              title="عرض التفاصيل الكاملة للعرض"
              className="text-primary hover:text-primary hover:bg-primary/10"
            >
              <Eye className="w-4 h-4" />
            </Button>
            {canEdit && (<Button
              variant="ghost"
              size="iconSm"
              onClick={() => handleOpenEdit(offer)}
              title="تعديل الحملة"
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
              onClick={() => {
                setDeleteTarget(offer);
                setIsDeleteDialogOpen(true);
              }}
              title="حذف الحملة"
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
      {/* Page Header */}
      <PageHeader
        title="عروض التوصيل (توصيل مجاني)"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadData}
              disabled={isLoading}
              className="text-xs gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </Button>
            {canCreate && (<Button
              onClick={handleOpenCreate}
              size="sm"
              className="text-xs gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>إنشاء عرض توصيل مجاني</span>
            </Button>)}
          </div>
        }
      />

      {/* Notice */}
      <div className="p-3.5 rounded-lg border border-primary/20 bg-primary/5 flex items-start gap-3">
        <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0 mt-0.5">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="space-y-1 text-xs">
          <span className="font-bold text-foreground">
            عرض التوصيل المجاني يُربط بصنف محدد من مطعم محدد. وتظهر هنا أيضاً عروض المنصة ذات التوصيل المجاني (للقراءة فقط).
          </span>
        </div>
      </div>

      {/* KPIs Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-3.5 border-border/80 bg-card">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">العروض الفعالة</span>
            <Truck className="w-4 h-4 text-primary" />
          </div>
          <div className="text-xl font-bold text-foreground font-mono">{kpis.activeCount}</div>
          <span className="text-xs text-muted-foreground">
            من أصل {rows.length} عرض
          </span>
        </Card>

        <Card className="p-3.5 border-border/80 bg-card">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">مرات الاستخدام</span>
            <CheckCircle2 className="w-4 h-4 text-success" />
          </div>
          <div className="text-xl font-bold text-foreground font-mono">{kpis.totalUsed}</div>
          <span className="text-xs text-muted-foreground">طلب تم إعفاؤه من التوصيل</span>
        </Card>

        <Card className="p-3.5 border-border/80 bg-card">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">إجمالي الدعم المصروف</span>
            <Coins className="w-4 h-4 text-success" />
          </div>
          <div className="text-xl font-bold text-success font-mono">
            {formatCurrency(kpis.totalSpent)}
          </div>
          <span className="text-xs text-muted-foreground">مدفوع من المنصة</span>
        </Card>

        <Card className="p-3.5 border-border/80 bg-card">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">الميزانية المخصصة</span>
            <Sparkles className="w-4 h-4 text-warning" />
          </div>
          <div className="text-xl font-bold text-info font-mono">
            {formatCurrency(kpis.totalBudget)}
          </div>
          <span className="text-xs text-muted-foreground">
            المتبقي: {formatCurrency(Math.max(0, kpis.totalBudget - kpis.totalSpent))}
          </span>
        </Card>
      </div>

      {/* Filter Bar */}
      <div className="p-3 bg-card rounded-lg border border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 max-w-sm">
          <Input
            placeholder="بحث بالاسم أو المطعم أو الصنف..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-8 text-xs"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Select value={statusFilter} onValueChange={(val: any) => setStatusFilter(val)}>
            <SelectTrigger className="h-8 text-xs w-[130px]">
              <SelectValue placeholder="الحالة" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كافة الحالات</SelectItem>
              <SelectItem value="active">النشطة فقط</SelectItem>
              <SelectItem value="inactive">المعطلة</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Data Table */}
      <DataTable
        columns={columns}
        data={filteredRows}
        isLoading={isLoading}
        searchColumnKey="title"
        searchPlaceholder="بحث في عروض التوصيل..."
      />

      {/* Details Modal (View Action) */}
      {viewModalOffer && (
        <Dialog open={Boolean(viewModalOffer)} onOpenChange={(open) => !open && setViewModalOffer(null)}>
          <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-primary/10 text-primary">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div>
                    <DialogTitle className="text-base font-bold flex items-center gap-2">
                      <span>تفاصيل عرض التوصيل:</span>
                      <span className="text-primary">{viewModalOffer.title}</span>
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                      {viewModalOffer.description || "تفاصيل حملة التوصيل المجاني"}
                    </DialogDescription>
                  </div>
                </div>
                <Badge variant={viewModalOffer.isActive ? "success" : "secondary"}>
                  <span>{viewModalOffer.isActive ? "نشط ومفعل" : "معطل"}</span>
                </Badge>
              </div>
            </DialogHeader>

            <div className="space-y-4 py-2 text-xs">
              {/* Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="p-2.5 rounded-lg border bg-muted/30">
                  <span className="text-xs text-muted-foreground block">خصم إضافي على الصنف</span>
                  <span className="font-bold text-sm text-foreground">
                    {viewModalOffer.discountValue > 0 ? formatExtraDiscount(viewModalOffer) : "بدون"}
                  </span>
                </div>

                <div className="p-2.5 rounded-lg border bg-muted/30">
                  <span className="text-xs text-muted-foreground block">مرات الاستخدام</span>
                  <span className="font-bold text-sm text-foreground">{viewModalOffer.usedCount}</span>
                  <span className="text-xs text-muted-foreground block">
                    {viewModalOffer.totalRedemptionLimit
                      ? `الحد: ${viewModalOffer.totalRedemptionLimit}`
                      : "بدون حد"}
                  </span>
                </div>

                <div className="p-2.5 rounded-lg border bg-muted/30">
                  <span className="text-xs text-muted-foreground block">المصروف من الدعم</span>
                  <span className="font-bold text-sm text-success">
                    {formatCurrency(viewModalOffer.spentAmount)}
                  </span>
                  <span className="text-xs text-muted-foreground block">
                    {viewModalOffer.budgetAmount
                      ? `من ${formatCurrency(viewModalOffer.budgetAmount)}`
                      : "ميزانية مفتوحة"}
                  </span>
                </div>
              </div>

              {/* Specs Grid */}
              <div className="p-3 rounded-lg border bg-card space-y-2.5">
                <h4 className="font-semibold text-xs text-foreground flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-primary" />
                  <span>تفاصيل وشروط حملة التوصيل</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">المطعم:</span>
                    <span className="font-medium text-foreground">{viewModalOffer.restaurantName}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">الصنف:</span>
                    <span className="font-medium text-foreground">{viewModalOffer.menuItemName}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">تاريخ البدء:</span>
                    <span className="font-medium text-foreground">
                      {viewModalOffer.validFrom ? formatDamascusDate(viewModalOffer.validFrom) : "مباشر"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">تاريخ الانتهاء:</span>
                    <span className="font-medium text-foreground">
                      {viewModalOffer.validUntil
                        ? formatDamascusDate(viewModalOffer.validUntil)
                        : "دائم (مفتوح)"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">الأيام الفعالة:</span>
                    <span className="font-medium text-foreground">
                      {viewModalOffer.weekdays && viewModalOffer.weekdays.length > 0
                        ? formatWeekdays(viewModalOffer.weekdays)
                        : "كافة أيام الأسبوع"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">ساعات الفعالية:</span>
                    <span className="font-medium text-foreground">
                      {viewModalOffer.dailyStart && viewModalOffer.dailyEnd
                        ? `${viewModalOffer.dailyStart} - ${viewModalOffer.dailyEnd}`
                        : "طوال اليوم"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Raw Record Metadata */}
              <div className="p-3 rounded-lg border bg-muted/20 space-y-2">
                <span className="text-xs font-mono text-muted-foreground block">
                  معرف السجل الخام (System ID):
                </span>
                <div className="flex items-center justify-between bg-card p-1.5 rounded border font-mono text-xs">
                  <span>Offer ID:</span>
                  <span className="text-foreground select-all truncate max-w-[280px]">
                    {viewModalOffer.id}
                  </span>
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setViewModalOffer(null)}
                className="text-xs"
              >
                إغلاق
              </Button>
              {canEdit && (<Button
                type="button"
                size="sm"
                onClick={() => {
                  const of = viewModalOffer;
                  setViewModalOffer(null);
                  handleOpenEdit(of);
                }}
                className="text-xs gap-1.5"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>تعديل الحملة</span>
              </Button>)}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Truck className="w-4 h-4 text-primary" />
              <span>{editingOffer ? "تعديل حملة التوصيل المجاني" : "إنشاء حملة توصيل مجاني جديدة"}</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              اربط الإعفاء من رسوم التوصيل بصنف محدد من مطعم محدد.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-2 text-xs">
            {/* Restaurant & Item */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">المطعم *</Label>
                <Select
                  value={formRestaurantId}
                  onValueChange={handleRestaurantChange}
                  disabled={Boolean(editingOffer)}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="اختر المطعم..." />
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

              <div className="space-y-1">
                <Label className="text-xs">الصنف *</Label>
                <Select
                  value={formMenuItemId}
                  onValueChange={setFormMenuItemId}
                  disabled={Boolean(editingOffer) || loadingMenuItems}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder={loadingMenuItems ? "جارٍ التحميل..." : "اختر الصنف..."} />
                  </SelectTrigger>
                  <SelectContent>
                    {formMenuItems.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Title */}
            <div className="space-y-1">
              <Label className="text-xs">عنوان الحملة *</Label>
              <Input
                placeholder="مثال: توصيل مجاني لعطلة نهاية الأسبوع"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            {/* Description */}
            <div className="space-y-1">
              <Label className="text-xs">الوصف الترويجي</Label>
              <Textarea
                placeholder="تفاصيل العرض للزبائن..."
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                rows={2}
                className="text-xs"
              />
            </div>

            {/* Extra item discount */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">نوع الخصم الإضافي على الصنف</Label>
                <Select
                  value={formDiscountType}
                  onValueChange={(val: any) => setFormDiscountType(val)}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent">نسبة مئوية (%)</SelectItem>
                    <SelectItem value="fixed_amount">مبلغ ثابت (ل.س)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">قيمة الخصم الإضافي (0 = بدون)</Label>
                <Input
                  type="number"
                  min="0"
                  value={formDiscountValue}
                  onChange={(e) => setFormDiscountValue(Number(e.target.value))}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            {/* Limit & Budget */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">حد الاستخدام الكلي (اختياري)</Label>
                <Input
                  type="number"
                  min="0"
                  placeholder="بدون حد"
                  value={formTotalLimit}
                  onChange={(e) => setFormTotalLimit(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">ميزانية دعم الحملة (ل.س)</Label>
                <Input
                  type="number"
                  min="0"
                  placeholder="بدون ميزانية محددة"
                  value={formBudgetAmount}
                  onChange={(e) => setFormBudgetAmount(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            {/* Dates */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">تاريخ البدء</Label>
                <Input
                  type="date"
                  value={formValidFrom}
                  onChange={(e) => setFormValidFrom(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">تاريخ الانتهاء (اتركه فارغاً للدائم)</Label>
                <Input
                  type="date"
                  value={formValidUntil}
                  onChange={(e) => setFormValidUntil(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            {/* Daily window */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">بداية ساعات الفعالية</Label>
                <Input
                  type="time"
                  value={formDailyStart}
                  onChange={(e) => setFormDailyStart(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">نهاية ساعات الفعالية</Label>
                <Input
                  type="time"
                  value={formDailyEnd}
                  onChange={(e) => setFormDailyEnd(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            {/* Weekdays */}
            <div className="space-y-1.5 pt-1">
              <Label className="text-xs">أيام الأسبوع المحددة (اختياري)</Label>
              <div className="flex items-center gap-1.5 flex-wrap">
                {ARABIC_WEEKDAYS.map((day) => {
                  const isSelected = formWeekdays.includes(day.index);
                  return (
                    <Button
                      key={day.index}
                      type="button"
                      variant={isSelected ? "default" : "outline"}
                      size="sm"
                      onClick={() => toggleWeekday(day.index)}
                      className="h-7 text-xs px-2"
                    >
                      {day.label}
                    </Button>
                  );
                })}
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsDialogOpen(false)}
              disabled={isSubmitting}
              className="text-xs"
            >
              إلغاء
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSaveOffer}
              disabled={isSubmitting}
              className="text-xs"
            >
              {isSubmitting ? "جارٍ الحفظ..." : editingOffer ? "حفظ التعديلات" : "إنشاء الحملة"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <ConfirmDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={handleDelete}
        title="حذف عرض التوصيل"
        description={`هل أنت متأكد من حذف عرض التوصيل "${deleteTarget?.title}" نهائياً؟`}
        confirmLabel="تأكيد الحذف"
        cancelLabel="تراجع"
        variant="destructive"
      />
    </div>
  );
};
