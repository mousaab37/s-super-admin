import React, { useState, useEffect, useCallback, useMemo } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import {
  Sparkles,
  Plus,
  Percent,
  Coins,
  Truck,
  CheckCircle2,
  Calendar,
  Trash2,
  Power,
  Store,
  Database,
  RefreshCw,
  FileText,
  AlertTriangle,
  UtensilsCrossed,
  Pencil,
  Eye,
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
import { Switch } from "../components/ui/switch";
import { restaurantsSupabaseApi } from "../features/restaurants/api/restaurantsSupabaseApi";
import { promotionsApi, type MenuItemOption } from "../features/promotions/api/promotionsApi";
import { PromoUsageLogModal } from "../features/promotions/components/PromoUsageLogModal";
import {
  computePromoStatus,
  ARABIC_WEEKDAYS,
  formatWeekdays,
} from "../features/promotions/utils/promoStatus";
import { formatCurrency, formatDamascusDate, toDamascusDateInput } from "../lib/utils";
import type { ItemDiscount, Restaurant, PromoDerivedStatus, PromoSettings } from "../types";

export const ItemDiscountsPage: React.FC = () => {
  const [offers, setOffers] = useState<ItemDiscount[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [promoSettings, setPromoSettings] = useState<PromoSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | PromoDerivedStatus>("all");
  const [restaurantFilter, setRestaurantFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "percent" | "fixed_amount" | "free_delivery">("all");

  // Modals
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<ItemDiscount | null>(null);
  const [detailsOffer, setDetailsOffer] = useState<ItemDiscount | null>(null);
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
  const [formDiscountValue, setFormDiscountValue] = useState<number>(20);
  const [formIsFreeDelivery, setFormIsFreeDelivery] = useState<boolean>(false);
  const [formValidFrom, setFormValidFrom] = useState<string>("");
  const [formValidUntil, setFormValidUntil] = useState<string>("");
  const [formWeekdays, setFormWeekdays] = useState<number[]>([]);
  const [formDailyStart, setFormDailyStart] = useState<string>("");
  const [formDailyEnd, setFormDailyEnd] = useState<string>("");
  const [formTotalLimit, setFormTotalLimit] = useState<string>("");
  const [formBudgetAmount, setFormBudgetAmount] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadingMenuItems, setLoadingMenuItems] = useState(false);

  // Load Data
  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [offersRes, restRes, settings] = await Promise.all([
        promotionsApi.getItemDiscounts(),
        restaurantsSupabaseApi.getRestaurants(),
        promotionsApi.getPromoSettings(),
      ]);

      if (restRes.data) {
        setRestaurants(restRes.data);
      }
      if (offersRes.data) {
        setOffers(offersRes.data);
      }
      setPromoSettings(settings.data);
    } catch (err) {
      console.warn("Failed to load item discounts:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // When restaurant selection changes in the form, load its menu items
  const handleRestaurantChange = async (newRestId: string) => {
    setFormRestaurantId(newRestId);
    setFormMenuItemId("");
    if (!newRestId) {
      setFormMenuItems([]);
      return;
    }
    setLoadingMenuItems(true);
    try {
      const res = await promotionsApi.getMenuItemsByRestaurant(newRestId);
      setFormMenuItems(res.data || []);
      if (res.data && res.data.length > 0) {
        setFormMenuItemId(res.data[0].id);
      }
    } catch (err) {
      console.warn("Failed to load menu items for restaurant:", err);
    } finally {
      setLoadingMenuItems(false);
    }
  };

  // Open Create Dialog
  const handleOpenCreate = async () => {
    setEditingOffer(null);
    const initialRestId = restaurants[0]?.id || "";
    setFormRestaurantId(initialRestId);
    setFormTitle("");
    setFormDescription("");
    setFormDiscountType("percent");
    setFormDiscountValue(20);
    setFormIsFreeDelivery(false);
    setFormValidFrom(toDamascusDateInput());
    setFormValidUntil("");
    setFormWeekdays([]);
    setFormDailyStart("");
    setFormDailyEnd("");
    setFormTotalLimit("");
    setFormBudgetAmount("");
    setIsDialogOpen(true);

    if (initialRestId) {
      setLoadingMenuItems(true);
      try {
        const res = await promotionsApi.getMenuItemsByRestaurant(initialRestId);
        setFormMenuItems(res.data || []);
        if (res.data && res.data.length > 0) {
          setFormMenuItemId(res.data[0].id);
        }
      } finally {
        setLoadingMenuItems(false);
      }
    }
  };

  // Open Edit Dialog
  const handleOpenEdit = async (offer: ItemDiscount) => {
    setEditingOffer(offer);
    setFormRestaurantId(offer.restaurantId);
    setFormMenuItemId(offer.menuItemId);
    setFormTitle(offer.title);
    setFormDescription(offer.description || "");
    setFormDiscountType(offer.discountType);
    setFormDiscountValue(offer.discountValue);
    setFormIsFreeDelivery(offer.isFreeDelivery);
    setFormValidFrom(toDamascusDateInput(offer.validFrom));
    setFormValidUntil(toDamascusDateInput(offer.validUntil));
    setFormWeekdays(offer.weekdays || []);
    setFormDailyStart(offer.dailyStart || "");
    setFormDailyEnd(offer.dailyEnd || "");
    setFormTotalLimit(offer.totalRedemptionLimit ? String(offer.totalRedemptionLimit) : "");
    setFormBudgetAmount(offer.budgetAmount ? String(offer.budgetAmount) : "");
    setIsDialogOpen(true);

    if (offer.restaurantId) {
      setLoadingMenuItems(true);
      try {
        const res = await promotionsApi.getMenuItemsByRestaurant(offer.restaurantId);
        setFormMenuItems(res.data || []);
      } finally {
        setLoadingMenuItems(false);
      }
    }
  };

  // Submit Create or Update
  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formMenuItemId) {
      toast.error("يرجى اختيار الصنف التابع للعرض من قائمة أصناف المطعم");
      return;
    }
    if (!formTitle.trim()) {
      toast.error("يرجى إدخال عنوان العرض");
      return;
    }

    if (formDiscountType === "percent") {
      const maxAllowed = promoSettings?.promoMaxDiscountPercent || 50;
      if (formDiscountValue <= 0 || formDiscountValue > 100) {
        toast.error("نسبة الخصم المئوية يجب أن تكون بين 1% و 100%");
        return;
      }
      if (formDiscountValue > maxAllowed) {
        toast.error(`نسبة الخصم (${formDiscountValue}%) تتجاوز السقف المحدد في إعدادات المنصة (${maxAllowed}%)`);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      if (editingOffer) {
        const res = await promotionsApi.updateItemDiscount(editingOffer.id, {
          title: formTitle.trim(),
          description: formDescription,
          discountType: formDiscountType,
          discountValue: Number(formDiscountValue),
          isFreeDelivery: formIsFreeDelivery,
          validFrom: formValidFrom || null,
          validUntil: formValidUntil || null,
          weekdays: formWeekdays.length > 0 ? formWeekdays : null,
          dailyStart: formDailyStart || null,
          dailyEnd: formDailyEnd || null,
          totalRedemptionLimit: formTotalLimit ? Number(formTotalLimit) : null,
          budgetAmount: formBudgetAmount ? Number(formBudgetAmount) : null,
        });

        if (res.error) {
          if (res.error.message?.includes("row-level security")) {
            toast.error("ليست لديك صلاحية لهذه العملية.");
            return;
          }
          toast.error(`فشل تعديل العرض: ${res.error.message}`);
          return;
        }

        toast.success(`تم تحديث العرض "${formTitle}" بنجاح في Supabase`);
      } else {
        const res = await promotionsApi.createItemDiscount({
          menuItemId: formMenuItemId,
          title: formTitle.trim(),
          description: formDescription,
          discountType: formDiscountType,
          discountValue: Number(formDiscountValue),
          isFreeDelivery: formIsFreeDelivery,
          validFrom: formValidFrom || null,
          validUntil: formValidUntil || null,
          weekdays: formWeekdays.length > 0 ? formWeekdays : null,
          dailyStart: formDailyStart || null,
          dailyEnd: formDailyEnd || null,
          totalRedemptionLimit: formTotalLimit ? Number(formTotalLimit) : null,
          budgetAmount: formBudgetAmount ? Number(formBudgetAmount) : null,
        });

        if (res.error) {
          if (res.error.message?.includes("row-level security")) {
            toast.error("ليست لديك صلاحية لهذه العملية.");
            return;
          }
          toast.error(`فشل إنشاء العرض: ${res.error.message}`);
          return;
        }

        toast.success(`تم تفعيل ونشر العرض التلقائي "${formTitle}" بنجاح`);
      }

      setIsDialogOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err.message || "حدث خطأ غير متوقع");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Toggle active
  const handleToggleActive = async (offer: ItemDiscount) => {
    try {
      const next = !offer.isActive;
      const res = await promotionsApi.toggleItemDiscountActive(offer.id, next);
      if (res.error) {
        toast.error(`فشل تحديث الحالة: ${res.error.message}`);
        return;
      }
      toast.info(next ? `تم تفعيل العرض "${offer.title}"` : `تم إيقاف العرض "${offer.title}" مؤقتاً`);
      loadData();
    } catch (err: any) {
      toast.error(err.message || "فشل التحديث");
    }
  };

  // Delete
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await promotionsApi.deleteItemDiscount(deleteTarget.id);
      if (res.error) {
        toast.error(`فشل حذف العرض: ${res.error.message}`);
        return;
      }
      toast.success(`تم حذف العرض "${deleteTarget.title}" من Supabase`);
      setIsDeleteDialogOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err.message || "فشل الحذف");
    }
  };

  // Computed status
  const offersWithStatus = useMemo(() => {
    return offers.map((offer) => {
      const statusInfo = computePromoStatus({
        isActive: offer.isActive,
        startDate: offer.validFrom,
        endDate: offer.validUntil,
        usedCount: offer.usedCount,
        totalRedemptionLimit: offer.totalRedemptionLimit,
        spentAmount: offer.spentAmount,
        budgetAmount: offer.budgetAmount,
      });
      return {
        ...offer,
        statusInfo,
      };
    });
  }, [offers]);

  // Filtered offers
  const filteredOffers = useMemo(() => {
    return offersWithStatus.filter((offer) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const titleMatch = offer.title.toLowerCase().includes(q);
        const itemMatch = (offer.menuItemName || "").toLowerCase().includes(q);
        const restMatch = (offer.restaurantName || "").toLowerCase().includes(q);
        if (!titleMatch && !itemMatch && !restMatch) return false;
      }
      if (statusFilter !== "all" && offer.statusInfo.status !== statusFilter) {
        return false;
      }
      if (restaurantFilter !== "all" && offer.restaurantId !== restaurantFilter) {
        return false;
      }
      if (typeFilter !== "all") {
        if (typeFilter === "free_delivery" && !offer.isFreeDelivery) return false;
        if (typeFilter === "percent" && offer.discountType !== "percent") return false;
        if (typeFilter === "fixed_amount" && offer.discountType !== "fixed_amount") return false;
      }
      return true;
    });
  }, [offersWithStatus, searchQuery, statusFilter, restaurantFilter, typeFilter]);

  // KPIs
  const kpis = useMemo(() => {
    const activeCount = offersWithStatus.filter((o) => o.statusInfo.status === "ACTIVE").length;
    const freeDeliveryCount = offers.filter((o) => o.isFreeDelivery && o.isActive).length;
    const totalRedemptions = offers.reduce((sum, o) => sum + (o.usedCount || 0), 0);
    const totalSpent = offers.reduce((sum, o) => sum + (o.spentAmount || 0), 0);
    const totalBudget = offers.reduce((sum, o) => sum + (o.budgetAmount || 0), 0);
    const remainingBudget = Math.max(0, totalBudget - totalSpent);

    return {
      activeCount,
      freeDeliveryCount,
      totalRedemptions,
      totalSpent,
      remainingBudget,
    };
  }, [offers, offersWithStatus]);

  // Columns definition (06-admin-offers.md §2.1)
  const columns: ColumnDef<any>[] = [
    // Column 1: الصنف والعرض
    {
      accessorKey: "title",
      header: "الصنف والعرض",
      cell: ({ row }) => {
        const offer = row.original;
        return (
          <div className="space-y-1 max-w-[220px]">
            <div className="flex items-center gap-1.5 font-bold text-xs text-foreground">
              <UtensilsCrossed className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="truncate">{offer.menuItemName || "صنف غير محدد"}</span>
            </div>
            {offer.title && (
              <p className="text-[11px] text-muted-foreground truncate">{offer.title}</p>
            )}
            {offer.isFreeDelivery && (
              <Badge
                variant="outline"
                className="bg-sky-500/10 text-sky-600 border-sky-500/20 text-[10px] gap-1 px-1.5 py-0 mt-0.5"
              >
                <Truck className="w-2.5 h-2.5" />
                <span>إعفاء رسوم التوصيل</span>
              </Badge>
            )}
          </div>
        );
      },
    },
    // Column 2: المطعم
    {
      accessorKey: "restaurantName",
      header: "المطعم",
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
          <Store className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span className="truncate max-w-[140px]">{row.original.restaurantName}</span>
        </div>
      ),
    },
    // Column 3: نوع وقيمة الخصم
    {
      accessorKey: "discountValue",
      header: "قيمة الخصم",
      cell: ({ row }) => {
        const offer = row.original;
        const isPct = offer.discountType === "percent";
        const finalPrice =
          offer.menuItemPrice > 0
            ? isPct
              ? Math.max(0, offer.menuItemPrice * (1 - offer.discountValue / 100))
              : Math.max(0, offer.menuItemPrice - offer.discountValue)
            : 0;

        return (
          <div className="space-y-0.5">
            <div className="flex items-center gap-1 font-bold text-xs text-foreground">
              {isPct ? (
                <Percent className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              ) : (
                <Coins className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              )}
              <span>{isPct ? `${offer.discountValue}%` : formatCurrency(offer.discountValue)}</span>
            </div>
            {offer.menuItemPrice > 0 && (
              <div className="text-[10px] font-mono text-muted-foreground flex items-center gap-1">
                <span className="line-through">{formatCurrency(offer.menuItemPrice)}</span>
                <span className="text-emerald-600 font-bold">{formatCurrency(finalPrice)}</span>
              </div>
            )}
          </div>
        );
      },
    },
    // Column 4: الحالة والصلاحية
    {
      accessorKey: "statusInfo",
      header: "الحالة والصلاحية",
      cell: ({ row }) => {
        const offer = row.original;
        const info = offer.statusInfo;
        return (
          <div className="space-y-1 max-w-[130px]">
            <Badge
              variant="outline"
              className={`text-[10px] font-medium gap-1 px-1.5 py-0.5 border ${info.badgeClass}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${info.dotColor}`} />
              <span>{info.label}</span>
            </Badge>
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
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
        const offer = row.original;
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
            <Button
              variant="ghost"
              size="iconSm"
              onClick={() => handleOpenEdit(offer)}
              title="تعديل العرض"
              className="text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              <Pencil className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="iconSm"
              onClick={() => handleToggleActive(offer)}
              title={offer.isActive ? "إيقاف العرض مؤقتاً" : "تفعيل العرض"}
              className={offer.isActive ? "text-amber-500 hover:text-amber-600 hover:bg-amber-500/10" : "text-emerald-600 hover:bg-emerald-500/10"}
            >
              <Power className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="iconSm"
              onClick={() => {
                setDeleteTarget(offer);
                setIsDeleteDialogOpen(true);
              }}
              title="حذف العرض"
              className="text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <PageHeader
        title="عروض وخصومات الأصناف (Item Discounts)"
        subtitle="عروض الخصم التلقائية على أصناف المطاعم (item_discounts) مع إعفاء التوصيل والجدولة الزمنية."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadData}
              disabled={isLoading}
              className="gap-1.5 shadow-xs text-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </Button>
            <Button onClick={handleOpenCreate} size="sm" className="gap-2 shadow-xs">
              <Plus className="w-4 h-4" />
              <span>إضافة عرض لصنف</span>
            </Button>
          </div>
        }
      />

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-3.5 border shadow-xs bg-card">
          <div className="flex items-center justify-between text-muted-foreground text-xs">
            <span>العروض النشطة</span>
            <Sparkles className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-foreground">{kpis.activeCount}</span>
            <span className="text-xs text-muted-foreground">من أصل {offers.length}</span>
          </div>
        </Card>

        <Card className="p-3.5 border shadow-xs bg-card">
          <div className="flex items-center justify-between text-muted-foreground text-xs">
            <span>عروض التوصيل المجاني</span>
            <Truck className="w-4 h-4 text-sky-500" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-foreground">
            {kpis.freeDeliveryCount}
          </div>
        </Card>

        <Card className="p-3.5 border shadow-xs bg-card">
          <div className="flex items-center justify-between text-muted-foreground text-xs">
            <span>الاستخدامات المنفذة</span>
            <CheckCircle2 className="w-4 h-4 text-primary" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-foreground">
            {kpis.totalRedemptions}
          </div>
        </Card>

        <Card className="p-3.5 border shadow-xs bg-card">
          <div className="flex items-center justify-between text-muted-foreground text-xs">
            <span>الخصومات الممنوحة</span>
            <Coins className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
            {formatCurrency(kpis.totalSpent)}
          </div>
        </Card>
      </div>

      {/* Database Context Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-primary/20 bg-primary/5 text-xs">
        <div className="flex items-center gap-2 text-primary font-medium">
          <Database className="w-4 h-4 shrink-0" />
          <span>تُطبَّق تلقائياً على مستوى الصنف في سلة الزبون بدون إدخال رمز • التوقيت: دمشق</span>
        </div>
        {promoSettings && (
          <span className="text-[11px] text-muted-foreground bg-background/80 px-2 py-0.5 rounded border">
            سقف الخصم العام: {promoSettings.promoMaxDiscountPercent}%
          </span>
        )}
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center gap-3 bg-card p-3 rounded-xl border">
        {/* Search Input */}
        <div className="flex-1 min-w-[200px]">
          <Input
            placeholder="بحث بالعنوان، اسم الصنف، أو المطعم..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="text-xs h-9"
          />
        </div>

        {/* Restaurant Filter */}
        <div className="w-[180px]">
          <Select value={restaurantFilter} onValueChange={setRestaurantFilter}>
            <SelectTrigger className="text-xs h-9">
              <SelectValue placeholder="كل المطاعم" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كافة المطاعم ({restaurants.length})</SelectItem>
              {restaurants.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.restaurantName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Status Filter */}
        <div className="w-[150px]">
          <Select value={statusFilter} onValueChange={(val: any) => setStatusFilter(val)}>
            <SelectTrigger className="text-xs h-9">
              <SelectValue placeholder="الحالة المشتقة" />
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

        {/* Type Filter */}
        <div className="w-[160px]">
          <Select value={typeFilter} onValueChange={(val: any) => setTypeFilter(val)}>
            <SelectTrigger className="text-xs h-9">
              <SelectValue placeholder="نوع العرض" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كافة الأنواع</SelectItem>
              <SelectItem value="percent">نسبة مئوية (%)</SelectItem>
              <SelectItem value="fixed_amount">مبلغ ثابت (ل.س)</SelectItem>
              <SelectItem value="free_delivery">توصيل مجاني فقط</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Main Table */}
      <DataTable
        columns={columns}
        data={filteredOffers}
        searchColumnKey="title"
        searchPlaceholder="بحث سريع في العروض المعروضة..."
        emptyTitle="لا توجد عروض تلقائية مسجلة"
        emptyDescription="يمكنك إنشاء أول عرض خصم على صنف معين وتحديد أيام وساعات سريانه."
      />

      {/* Create / Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingOffer ? `تعديل العرض: ${editingOffer.title}` : "إنشاء عرض تلقائي جديد على صنف"}
            </DialogTitle>
            <DialogDescription>
              اختر المطعم والصنف المستهدف؛ الخصم يطبّق تلقائياً للزبون في سلة الطلب
            </DialogDescription>
          </DialogHeader>

          {editingOffer && editingOffer.usedCount > 0 && (
            <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-700 dark:text-amber-400 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">تنبيه تشغيلي (00-shared-contract §16):</p>
                <p className="mt-0.5">
                  هذا العرض استُخدم سابقاً في {editingOffer.usedCount} طلب. التعديل يسري على الطلبات الجديدة فقط.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmitForm} className="space-y-4 py-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Step 1: Restaurant */}
              <div className="space-y-1.5">
                <Label htmlFor="offer-rest" className="text-xs font-semibold">
                  1. اختر المطعم (إلزامي)
                </Label>
                <Select
                  value={formRestaurantId}
                  onValueChange={handleRestaurantChange}
                  disabled={Boolean(editingOffer)}
                >
                  <SelectTrigger id="offer-rest" className="text-xs">
                    <SelectValue placeholder="اختر المطعم" />
                  </SelectTrigger>
                  <SelectContent>
                    {restaurants.map((rst) => (
                      <SelectItem key={rst.id} value={rst.id}>
                        {rst.restaurantName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Step 2: Dependent Menu Item */}
              <div className="space-y-1.5">
                <Label htmlFor="offer-item" className="text-xs font-semibold flex items-center justify-between">
                  <span>2. الصنف المستهدف</span>
                  {loadingMenuItems && <span className="text-[10px] text-primary">جارٍ تحميل الأصناف...</span>}
                </Label>
                <Select
                  value={formMenuItemId}
                  onValueChange={setFormMenuItemId}
                  disabled={Boolean(editingOffer) || formMenuItems.length === 0}
                >
                  <SelectTrigger id="offer-item" className="text-xs">
                    <SelectValue placeholder={formMenuItems.length === 0 ? "لا توجد أصناف لهذا المطعم" : "اختر الصنف"} />
                  </SelectTrigger>
                  <SelectContent>
                    {formMenuItems.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name} ({formatCurrency(item.price)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Title */}
            <div className="space-y-1.5">
              <Label htmlFor="offer-title" className="text-xs font-semibold">
                عنوان العرض (إلزامي)
              </Label>
              <Input
                id="offer-title"
                placeholder="مثال: خصم 20% على وجبة الشاورما العائلية"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                className="text-xs"
                required
              />
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <Label htmlFor="offer-desc" className="text-xs">
                وصف العرض الإعلاني (اختياري)
              </Label>
              <Textarea
                id="offer-desc"
                placeholder="تفاصيل الصنف أو الوجبة أو المشروب المجاني المصاحب..."
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                rows={2}
                className="text-xs"
              />
            </div>

            {/* Discount Type and Value */}
            <div className="p-3.5 bg-muted/20 rounded-xl border border-border/60 space-y-3">
              <span className="text-xs font-bold text-foreground block">
                قيمة الخصم والإعفاءات
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="item-disc-type" className="text-xs">
                    نوع الخصم
                  </Label>
                  <Select
                    value={formDiscountType}
                    onValueChange={(val: any) => setFormDiscountType(val)}
                  >
                    <SelectTrigger id="item-disc-type" className="text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percent">نسبة مئوية (%)</SelectItem>
                      <SelectItem value="fixed_amount">مبلغ ثابت (ل.س)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="item-disc-val" className="text-xs">
                    {formDiscountType === "percent" ? "نسبة الخصم (%)" : "مبلغ الخصم (ل.س)"}
                  </Label>
                  <Input
                    id="item-disc-val"
                    type="number"
                    min="1"
                    max={formDiscountType === "percent" ? (promoSettings?.promoMaxDiscountPercent || 100) : undefined}
                    value={formDiscountValue}
                    onChange={(e) => setFormDiscountValue(Number(e.target.value))}
                    required
                    className="font-mono text-xs"
                  />
                </div>
              </div>

              {/* Free delivery flag */}
              <div className="flex items-center justify-between p-2.5 rounded-lg border bg-background text-xs">
                <div className="space-y-0.5">
                  <Label htmlFor="free-delivery-toggle" className="font-semibold text-xs cursor-pointer">
                    إعفاء رسوم التوصيل للعميل (is_free_delivery)
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    عند تفعيل هذا الخيار، تصبح رسوم توصيل الطلب 0 ل.س تلقائياً للزبون
                  </p>
                </div>
                <Switch
                  id="free-delivery-toggle"
                  checked={formIsFreeDelivery}
                  onCheckedChange={setFormIsFreeDelivery}
                />
              </div>
            </div>

            {/* Scheduling */}
            <div className="p-3.5 bg-muted/20 rounded-xl border border-border/60 space-y-3">
              <span className="text-xs font-bold text-foreground block">
                الجدولة الزمنية (توقيت دمشق Asia/Damascus)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="valid-from" className="text-xs">
                    تاريخ البدء
                  </Label>
                  <Input
                    id="valid-from"
                    type="date"
                    value={formValidFrom}
                    onChange={(e) => setFormValidFrom(e.target.value)}
                    className="text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="valid-until" className="text-xs">
                    تاريخ الانتهاء
                  </Label>
                  <Input
                    id="valid-until"
                    type="date"
                    value={formValidUntil}
                    onChange={(e) => setFormValidUntil(e.target.value)}
                    className="text-xs"
                  />
                </div>
              </div>

              {/* Weekdays */}
              <div className="space-y-1.5 pt-1">
                <Label className="text-xs">أيام الأسبوع السارية (اتركها فارغة لكل الأيام):</Label>
                <div className="flex flex-wrap gap-1.5">
                  {ARABIC_WEEKDAYS.map((day) => {
                    const isSelected = formWeekdays.includes(day.index);
                    return (
                      <button
                        key={day.index}
                        type="button"
                        onClick={() => {
                          setFormWeekdays((prev) =>
                            isSelected ? prev.filter((d) => d !== day.index) : [...prev, day.index]
                          );
                        }}
                        className={`px-2.5 py-1 text-xs rounded-lg border transition-all ${
                          isSelected
                            ? "bg-primary text-primary-foreground border-primary font-bold shadow-xs"
                            : "bg-background text-muted-foreground border-border hover:bg-muted"
                        }`}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Daily start & end */}
              <div className="grid grid-cols-2 gap-3 pt-1 max-w-sm">
                <div className="space-y-1.5">
                  <Label htmlFor="daily-start-offer" className="text-xs">
                    ساعة البدء اليومية
                  </Label>
                  <Input
                    id="daily-start-offer"
                    type="time"
                    value={formDailyStart}
                    onChange={(e) => setFormDailyStart(e.target.value)}
                    className="text-xs font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="daily-end-offer" className="text-xs">
                    ساعة الانتهاء اليومية
                  </Label>
                  <Input
                    id="daily-end-offer"
                    type="time"
                    value={formDailyEnd}
                    onChange={(e) => setFormDailyEnd(e.target.value)}
                    className="text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Limits & Budget */}
            <div className="p-3.5 bg-muted/20 rounded-xl border border-border/60 space-y-3">
              <span className="text-xs font-bold text-foreground block">
                سقف الاستخدام والميزانية
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="total-limit-offer" className="text-xs">
                    إجمالي مرات الاستخدام
                  </Label>
                  <Input
                    id="total-limit-offer"
                    type="number"
                    min="1"
                    placeholder="بدون حد"
                    value={formTotalLimit}
                    onChange={(e) => setFormTotalLimit(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="budget-amt-offer" className="text-xs">
                    الميزانية الإجمالية (ل.س)
                  </Label>
                  <Input
                    id="budget-amt-offer"
                    type="number"
                    min="1000"
                    placeholder="سقف الصرف بالليرة"
                    value={formBudgetAmount}
                    onChange={(e) => setFormBudgetAmount(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
              </div>
            </div>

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
              <Button type="submit" size="sm" disabled={isSubmitting || !formMenuItemId}>
                {isSubmitting
                  ? "جارٍ الحفظ..."
                  : editingOffer
                  ? "حفظ التعديلات"
                  : "نشر العرض في Supabase"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={handleConfirmDelete}
        title="حذف العرض التلقائي"
        description={`هل أنت متأكد من حذف العرض "${deleteTarget?.title}" نهائياً من قاعدة بيانات Supabase؟`}
        confirmLabel="تأكيد الحذف"
        cancelLabel="تراجع"
        variant="destructive"
      />

      {/* Item Discount Raw Details Modal (View Icon Action) */}
      {viewModalOffer && (
        <Dialog open={Boolean(viewModalOffer)} onOpenChange={(open) => !open && setViewModalOffer(null)}>
          <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-primary/10 text-primary">
                    <UtensilsCrossed className="w-5 h-5" />
                  </div>
                  <div>
                    <DialogTitle className="text-base font-bold flex items-center gap-2">
                      <span>تفاصيل عرض الصنف:</span>
                      <span className="text-primary">{viewModalOffer.menuItemName}</span>
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                      {viewModalOffer.title || "تفاصيل خصم الصنف والسجل الخام"}
                    </DialogDescription>
                  </div>
                </div>
                {(() => {
                  const statusInfo = computePromoStatus(viewModalOffer);
                  return (
                    <Badge
                      variant="outline"
                      className={`text-xs px-2.5 py-0.5 border ${statusInfo.badgeClass}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full me-1.5 ${statusInfo.dotColor}`} />
                      <span>{statusInfo.label}</span>
                    </Badge>
                  );
                })()}
              </div>
            </DialogHeader>

            <div className="space-y-4 py-2 text-xs">
              {/* Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-2.5 rounded-xl border bg-muted/30">
                  <span className="text-[10px] text-muted-foreground block">قيمة الخصم</span>
                  <span className="font-bold text-sm text-foreground">
                    {viewModalOffer.discountType === "percent"
                      ? `${viewModalOffer.discountValue}%`
                      : formatCurrency(viewModalOffer.discountValue)}
                  </span>
                  <span className="text-[10px] text-muted-foreground block">
                    {viewModalOffer.discountType === "percent" ? "نسبة مئوية" : "مبلغ ثابت"}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl border bg-muted/30">
                  <span className="text-[10px] text-muted-foreground block">السعر النهائي</span>
                  <span className="font-bold text-sm text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(
                      (viewModalOffer.menuItemPrice || 0) > 0
                        ? viewModalOffer.discountType === "percent"
                          ? Math.max(0, (viewModalOffer.menuItemPrice || 0) * (1 - viewModalOffer.discountValue / 100))
                          : Math.max(0, (viewModalOffer.menuItemPrice || 0) - viewModalOffer.discountValue)
                        : 0
                    )}
                  </span>
                  <span className="text-[10px] text-muted-foreground block line-through">
                    الأصلي: {formatCurrency(viewModalOffer.menuItemPrice || 0)}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl border bg-muted/30">
                  <span className="text-[10px] text-muted-foreground block">الاستخدامات</span>
                  <span className="font-bold text-sm text-foreground">
                    {viewModalOffer.usedCount}
                  </span>
                  <span className="text-[10px] text-muted-foreground block">
                    {viewModalOffer.totalRedemptionLimit ? `من أصل ${viewModalOffer.totalRedemptionLimit}` : "غير مقيد"}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl border bg-muted/30">
                  <span className="text-[10px] text-muted-foreground block">المصروف من الميزانية</span>
                  <span className="font-bold text-sm text-sky-600 dark:text-sky-400">
                    {formatCurrency(viewModalOffer.spentAmount)}
                  </span>
                  <span className="text-[10px] text-muted-foreground block">
                    {viewModalOffer.budgetAmount ? `من ${formatCurrency(viewModalOffer.budgetAmount)}` : "ميزانية مفتوحة"}
                  </span>
                </div>
              </div>

              {/* Free delivery callout if enabled */}
              {viewModalOffer.isFreeDelivery && (
                <div className="p-3 rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300 flex items-center gap-2">
                  <Truck className="w-4 h-4 shrink-0" />
                  <span className="font-medium">
                    هذا العرض يشمل إعفاء كامل من رسوم التوصيل عند طلب هذا الصنف.
                  </span>
                </div>
              )}

              {/* Description if any */}
              {viewModalOffer.description && (
                <div className="p-3 rounded-xl border bg-card">
                  <span className="text-[10px] font-semibold text-muted-foreground block mb-1">الوصف الترويجي:</span>
                  <p className="text-foreground leading-relaxed">{viewModalOffer.description}</p>
                </div>
              )}

              {/* Detailed Specs Grid */}
              <div className="p-3 rounded-xl border bg-card space-y-2.5">
                <h4 className="font-semibold text-xs text-foreground flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-primary" />
                  <span>بيانات المطعم والجدولة</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">المطعم:</span>
                    <span className="font-medium text-foreground">{viewModalOffer.restaurantName}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">الصنف:</span>
                    <span className="font-medium text-foreground">{viewModalOffer.menuItemName}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">ساري من:</span>
                    <span className="font-medium text-foreground">
                      {viewModalOffer.validFrom ? formatDamascusDate(viewModalOffer.validFrom) : "مباشر"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">ساري حتى:</span>
                    <span className="font-medium text-foreground">
                      {viewModalOffer.validUntil ? formatDamascusDate(viewModalOffer.validUntil) : "دائم (مفتوح)"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">الأيام النشطة:</span>
                    <span className="font-medium text-foreground">
                      {viewModalOffer.weekdays && viewModalOffer.weekdays.length > 0
                        ? formatWeekdays(viewModalOffer.weekdays)
                        : "طوال أيام الأسبوع"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">الساعات اليومية:</span>
                    <span className="font-medium text-foreground">
                      {viewModalOffer.dailyStart && viewModalOffer.dailyEnd
                        ? `${viewModalOffer.dailyStart} - ${viewModalOffer.dailyEnd}`
                        : "طوال اليوم (24 ساعة)"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Raw Record Metadata */}
              <div className="p-3 rounded-xl border bg-muted/20 space-y-2">
                <span className="text-[10px] font-mono text-muted-foreground block uppercase">بيانات السجل الخام (Supabase Record):</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[10px] text-muted-foreground">
                  <div className="flex items-center justify-between bg-card p-1.5 rounded border">
                    <span>Offer ID:</span>
                    <span className="text-foreground select-all truncate max-w-[180px]">{viewModalOffer.id}</span>
                  </div>
                  <div className="flex items-center justify-between bg-card p-1.5 rounded border">
                    <span>Menu Item ID:</span>
                    <span className="text-foreground select-all truncate max-w-[180px]">{viewModalOffer.menuItemId}</span>
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const of = viewModalOffer;
                  setViewModalOffer(null);
                  setDetailsOffer(of);
                }}
                className="text-xs gap-1.5 text-primary border-primary/30 hover:bg-primary/5"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>سجل الاستخدامات (order_discounts)</span>
              </Button>
              <div className="flex items-center gap-2 ms-auto">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setViewModalOffer(null)}
                  className="text-xs"
                >
                  إغلاق
                </Button>
                <Button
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
                  <span>تعديل العرض</span>
                </Button>
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Details & Usage Log Modal */}
      {detailsOffer && (
        <PromoUsageLogModal
          isOpen={Boolean(detailsOffer)}
          onClose={() => setDetailsOffer(null)}
          title={detailsOffer.title}
          codeOrLabel={detailsOffer.menuItemName || "عرض الصنف"}
          source="OFFER"
          targetId={detailsOffer.id}
          usedCount={detailsOffer.usedCount}
          spentAmount={detailsOffer.spentAmount}
          budgetAmount={detailsOffer.budgetAmount}
          totalRedemptionLimit={detailsOffer.totalRedemptionLimit}
        />
      )}
    </div>
  );
};
