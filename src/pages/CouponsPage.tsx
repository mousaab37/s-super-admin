import React, { useState, useEffect, useCallback, useMemo } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import {
  Tag,
  Plus,
  Percent,
  Coins,
  CheckCircle2,
  XCircle,
  Clock,
  Trash2,
  Power,
  Store,
  Database,
  RefreshCw,
  Copy,
  FileText,
  Calendar,
  AlertTriangle,
  Eye,
  Pencil,
  Sparkles,
  Info,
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
import { promotionsApi } from "../features/promotions/api/promotionsApi";
import { PromoUsageLogModal } from "../features/promotions/components/PromoUsageLogModal";
import {
  computePromoStatus,
  ARABIC_WEEKDAYS,
  formatWeekdays,
} from "../features/promotions/utils/promoStatus";
import { formatCurrency, formatDamascusDate, toDamascusDateInput } from "../lib/utils";
import type { Coupon, Restaurant, PromoDerivedStatus, PromoSettings } from "../types";

export const CouponsPage: React.FC = () => {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [promoSettings, setPromoSettings] = useState<PromoSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | PromoDerivedStatus>("all");
  const [restaurantFilter, setRestaurantFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "percentage" | "fixed">("all");
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | "PUBLIC" | "PRIVATE">("all");

  // Modals
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [detailsCoupon, setDetailsCoupon] = useState<Coupon | null>(null);
  const [viewModalCoupon, setViewModalCoupon] = useState<Coupon | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Coupon | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  // Form states
  const [formRestaurantId, setFormRestaurantId] = useState("");
  const [formCode, setFormCode] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formDiscountType, setFormDiscountType] = useState<"percentage" | "fixed">("percentage");
  const [formDiscountValue, setFormDiscountValue] = useState<number>(15);
  const [formMaxDiscountAmount, setFormMaxDiscountAmount] = useState<string>("");
  const [formMinOrderValue, setFormMinOrderValue] = useState<number>(0);
  const [formVisibility, setFormVisibility] = useState<"PUBLIC" | "PRIVATE">("PUBLIC");
  const [formStartDate, setFormStartDate] = useState<string>("");
  const [formEndDate, setFormEndDate] = useState<string>("");
  const [formWeekdays, setFormWeekdays] = useState<number[]>([]);
  const [formDailyStart, setFormDailyStart] = useState<string>("");
  const [formDailyEnd, setFormDailyEnd] = useState<string>("");
  const [formTotalLimit, setFormTotalLimit] = useState<string>("");
  const [formPerCustomerLimit, setFormPerCustomerLimit] = useState<string>("");
  const [formBudgetAmount, setFormBudgetAmount] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [couponsRes, restRes, settings] = await Promise.all([
        promotionsApi.getCoupons(),
        restaurantsSupabaseApi.getRestaurants(),
        promotionsApi.getPromoSettings(),
      ]);

      if (restRes.data) {
        setRestaurants(restRes.data);
      }
      if (couponsRes.data) {
        setCoupons(couponsRes.data);
      }
      setPromoSettings(settings.data);
    } catch (err) {
      console.warn("Failed to load coupons:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Copy coupon code
  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast.success(`تم نسخ الكود "${code}" للحافظة`);
  };

  // Open Create Dialog
  const handleOpenCreate = () => {
    setEditingCoupon(null);
    setFormRestaurantId(restaurants[0]?.id || "");
    setFormCode("");
    setFormTitle("");
    setFormDescription("");
    setFormDiscountType("percentage");
    setFormDiscountValue(15);
    setFormMaxDiscountAmount("");
    setFormMinOrderValue(0);
    setFormVisibility("PUBLIC");
    setFormStartDate(toDamascusDateInput());
    setFormEndDate("");
    setFormWeekdays([]);
    setFormDailyStart("");
    setFormDailyEnd("");
    setFormTotalLimit("");
    setFormPerCustomerLimit("");
    setFormBudgetAmount("");
    setIsDialogOpen(true);
  };

  // Open Edit Dialog
  const handleOpenEdit = (cp: Coupon) => {
    setEditingCoupon(cp);
    setFormRestaurantId(cp.restaurantId);
    setFormCode(cp.code);
    setFormTitle(cp.title || cp.code);
    setFormDescription(cp.description || "");
    setFormDiscountType(cp.discountType);
    setFormDiscountValue(cp.discountValue);
    setFormMaxDiscountAmount(cp.maxDiscountAmount ? String(cp.maxDiscountAmount) : "");
    setFormMinOrderValue(cp.minOrderValue || 0);
    setFormVisibility(cp.visibility || "PUBLIC");
    setFormStartDate(toDamascusDateInput(cp.startDate));
    setFormEndDate(toDamascusDateInput(cp.endDate));
    setFormWeekdays(cp.weekdays || []);
    setFormDailyStart(cp.dailyStart || "");
    setFormDailyEnd(cp.dailyEnd || "");
    setFormTotalLimit(cp.totalRedemptionLimit ? String(cp.totalRedemptionLimit) : "");
    setFormPerCustomerLimit(cp.perCustomerLimit ? String(cp.perCustomerLimit) : "");
    setFormBudgetAmount(cp.budgetAmount ? String(cp.budgetAmount) : "");
    setIsDialogOpen(true);
  };

  // Submit Create or Update
  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = formCode.trim().toUpperCase();

    if (!cleanCode) {
      toast.error("يرجى إدخال رمز الكوبون");
      return;
    }
    if (!formRestaurantId) {
      toast.error("يرجى تحديد المطعم التابع له الكوبون");
      return;
    }

    // Check discount percent guardrails from app_settings
    if (formDiscountType === "percentage") {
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
      if (editingCoupon) {
        const res = await promotionsApi.updateCoupon(editingCoupon.id, {
          code: cleanCode,
          title: formTitle.trim() || cleanCode,
          description: formDescription,
          discountType: formDiscountType,
          discountValue: Number(formDiscountValue),
          maxDiscountAmount: formDiscountType === "percentage" && formMaxDiscountAmount ? Number(formMaxDiscountAmount) : null,
          minOrderValue: Number(formMinOrderValue || 0),
          visibility: formVisibility,
          startDate: formStartDate || null,
          endDate: formEndDate || null,
          weekdays: formWeekdays.length > 0 ? formWeekdays : null,
          dailyStart: formDailyStart || null,
          dailyEnd: formDailyEnd || null,
          totalRedemptionLimit: formTotalLimit ? Number(formTotalLimit) : null,
          perCustomerLimit: formPerCustomerLimit ? Number(formPerCustomerLimit) : null,
          budgetAmount: formBudgetAmount ? Number(formBudgetAmount) : null,
        });

        if (res.error) {
          if (res.error.message?.includes("row-level security")) {
            toast.error("ليست لديك صلاحية لهذه العملية.");
            return;
          }
          toast.error(`فشل تعديل الكوبون: ${res.error.message}`);
          return;
        }

        toast.success(`تم تحديث الكوبون "${cleanCode}" بنجاح في Supabase`);
      } else {
        const res = await promotionsApi.createCoupon({
          restaurantId: formRestaurantId,
          code: cleanCode,
          title: formTitle.trim() || cleanCode,
          description: formDescription,
          discountType: formDiscountType,
          discountValue: Number(formDiscountValue),
          maxDiscountAmount: formDiscountType === "percentage" && formMaxDiscountAmount ? Number(formMaxDiscountAmount) : null,
          minOrderValue: Number(formMinOrderValue || 0),
          visibility: formVisibility,
          startDate: formStartDate || null,
          endDate: formEndDate || null,
          weekdays: formWeekdays.length > 0 ? formWeekdays : null,
          dailyStart: formDailyStart || null,
          dailyEnd: formDailyEnd || null,
          totalRedemptionLimit: formTotalLimit ? Number(formTotalLimit) : null,
          perCustomerLimit: formPerCustomerLimit ? Number(formPerCustomerLimit) : null,
          budgetAmount: formBudgetAmount ? Number(formBudgetAmount) : null,
        });

        if (res.error) {
          if (res.error.message?.includes("row-level security")) {
            toast.error("ليست لديك صلاحية لهذه العملية.");
            return;
          }
          if (res.error.message?.includes("coupons_restaurant_id_code_key") || res.error.code === "23505") {
            toast.error("الرمز مستخدم مسبقاً في هذا المطعم؛ يرجى اختيار رمز مختلف.");
            return;
          }
          toast.error(`فشل إنشاء الكوبون: ${res.error.message}`);
          return;
        }

        toast.success(`تم نشر الكوبون "${cleanCode}" بنجاح في Supabase`);
      }

      setIsDialogOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err.message || "حدث خطأ غير متوقع");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Toggle active/pause
  const handleToggleActive = async (cp: Coupon) => {
    try {
      const next = !cp.isActive;
      const res = await promotionsApi.toggleCouponActive(cp.id, next);
      if (res.error) {
        toast.error(`فشل تحديث الحالة: ${res.error.message}`);
        return;
      }
      toast.info(next ? `تم تفعيل الكوبون "${cp.code}"` : `تم إيقاف الكوبون "${cp.code}" مؤقتاً`);
      loadData();
    } catch (err: any) {
      toast.error(err.message || "فشل التحديث");
    }
  };

  // Confirm delete
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await promotionsApi.deleteCoupon(deleteTarget.id);
      if (res.error) {
        toast.error(`فشل حذف الكوبون: ${res.error.message}`);
        return;
      }
      toast.success(`تم حذف الكوبون "${deleteTarget.code}" من Supabase`);
      setIsDeleteDialogOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err.message || "فشل الحذف");
    }
  };

  // Compute coupon statuses
  const couponsWithStatus = useMemo(() => {
    return coupons.map((cp) => {
      const statusInfo = computePromoStatus({
        isActive: cp.isActive,
        startDate: cp.startDate,
        endDate: cp.endDate,
        usedCount: cp.usedCount,
        totalRedemptionLimit: cp.totalRedemptionLimit,
        spentAmount: cp.spentAmount,
        budgetAmount: cp.budgetAmount,
      });
      return {
        ...cp,
        statusInfo,
      };
    });
  }, [coupons]);

  // Filtered coupons
  const filteredCoupons = useMemo(() => {
    return couponsWithStatus.filter((cp) => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const codeMatch = cp.code.toLowerCase().includes(q);
        const titleMatch = (cp.title || "").toLowerCase().includes(q);
        const restMatch = cp.restaurantName.toLowerCase().includes(q);
        if (!codeMatch && !titleMatch && !restMatch) return false;
      }
      // Status
      if (statusFilter !== "all" && cp.statusInfo.status !== statusFilter) {
        return false;
      }
      // Restaurant
      if (restaurantFilter !== "all" && cp.restaurantId !== restaurantFilter) {
        return false;
      }
      // Type
      if (typeFilter !== "all" && cp.discountType !== typeFilter) {
        return false;
      }
      // Visibility
      if (visibilityFilter !== "all" && (cp.visibility || "PUBLIC") !== visibilityFilter) {
        return false;
      }
      return true;
    });
  }, [couponsWithStatus, searchQuery, statusFilter, restaurantFilter, typeFilter, visibilityFilter]);

  // Overall KPIs
  const kpis = useMemo(() => {
    const activeCount = couponsWithStatus.filter((c) => c.statusInfo.status === "ACTIVE").length;
    const totalRedemptions = coupons.reduce((sum, c) => sum + (c.usedCount || 0), 0);
    const totalSpent = coupons.reduce((sum, c) => sum + (c.spentAmount || 0), 0);
    const totalBudget = coupons.reduce((sum, c) => sum + (c.budgetAmount || 0), 0);
    const remainingBudget = Math.max(0, totalBudget - totalSpent);

    return {
      activeCount,
      totalRedemptions,
      totalSpent,
      remainingBudget,
    };
  }, [coupons, couponsWithStatus]);

  // Columns definition (05-admin-coupons.md §2.1)
  const columns: ColumnDef<any>[] = [
    // Column 1: الكوبون والعنوان
    {
      accessorKey: "code",
      header: "الكوبون والعنوان",
      cell: ({ row }) => {
        const cp = row.original;
        return (
          <div className="space-y-1 max-w-[220px]">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge
                variant="outline"
                className="font-mono text-xs font-bold px-2 py-0.5 text-primary border-primary/30 bg-primary/5 uppercase flex items-center gap-1"
              >
                <span>{cp.code}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCopyCode(cp.code);
                  }}
                  className="opacity-70 hover:opacity-100 transition-opacity"
                  title="نسخ الرمز"
                >
                  <Copy className="w-3 h-3" />
                </button>
              </Badge>
              <Badge
                variant="outline"
                className={`text-[10px] px-1.5 py-0 ${
                  cp.visibility === "PRIVATE"
                    ? "border-amber-500/30 text-amber-600 bg-amber-500/5"
                    : "border-sky-500/30 text-sky-600 bg-sky-500/5"
                }`}
              >
                {cp.visibility === "PRIVATE" ? "خاص" : "عام"}
              </Badge>
            </div>
            {cp.title && (
              <p className="font-semibold text-xs text-foreground truncate">{cp.title}</p>
            )}
            {cp.description && !cp.title && (
              <p className="text-[11px] text-muted-foreground truncate">{cp.description}</p>
            )}
          </div>
        );
      },
    },
    // Column 2: قيمة الخصم
    {
      accessorKey: "discountValue",
      header: "قيمة الخصم",
      cell: ({ row }) => {
        const cp = row.original;
        const isPct = cp.discountType === "percentage";
        return (
          <div className="space-y-0.5">
            <div className="flex items-center gap-1 font-bold text-xs text-foreground">
              {isPct ? (
                <Percent className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              ) : (
                <Coins className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              )}
              <span>{isPct ? `${cp.discountValue}%` : formatCurrency(cp.discountValue)}</span>
            </div>
            {cp.maxDiscountAmount ? (
              <span className="text-[10px] text-muted-foreground block">
                سقف: {formatCurrency(cp.maxDiscountAmount)}
              </span>
            ) : cp.minOrderValue > 0 ? (
              <span className="text-[10px] text-muted-foreground block">
                أدنى طلب: {formatCurrency(cp.minOrderValue)}
              </span>
            ) : (
              <span className="text-[10px] text-muted-foreground block">
                {isPct ? "خصم نسبي" : "خصم نقدي"}
              </span>
            )}
          </div>
        );
      },
    },
    // Column 3: المطعم / النطاق
    {
      accessorKey: "restaurantName",
      header: "المطعم / النطاق",
      cell: ({ row }) => {
        const cp = row.original;
        const isPlatform = !cp.restaurantId || cp.restaurantId === "all" || cp.restaurantName === "كافة مطاعم المنصة";
        return (
          <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
            {isPlatform ? (
              <Badge variant="outline" className="text-[10px] bg-primary/5 text-primary border-primary/20">
                كافة مطاعم المنصة
              </Badge>
            ) : (
              <>
                <Store className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="truncate max-w-[140px]">{cp.restaurantName}</span>
              </>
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
        const cp = row.original;
        const info = cp.statusInfo;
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
              <span>{cp.endDate ? formatDamascusDate(cp.endDate) : "دائم / مفتوح"}</span>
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
        const cp = row.original;
        return (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="iconSm"
              onClick={() => setViewModalCoupon(cp)}
              title="عرض التفاصيل الكاملة للكوبون"
              className="text-primary hover:text-primary hover:bg-primary/10"
            >
              <Eye className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="iconSm"
              onClick={() => handleOpenEdit(cp)}
              title="تعديل الكوبون"
              className="text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              <Pencil className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="iconSm"
              onClick={() => handleToggleActive(cp)}
              title={cp.isActive ? "إيقاف الكوبون مؤقتاً" : "تفعيل الكوبون"}
              className={cp.isActive ? "text-amber-500 hover:text-amber-600 hover:bg-amber-500/10" : "text-emerald-600 hover:bg-emerald-500/10"}
            >
              <Power className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="iconSm"
              onClick={() => {
                setDeleteTarget(cp);
                setIsDeleteDialogOpen(true);
              }}
              title="حذف الكوبون"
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
      {/* Page Header */}
      <PageHeader
        title="إدارة الكوبونات (Admin Coupons)"
        subtitle="إنشاء وإدارة كوبونات المطاعم، تحديد ميزانيات وسقوف الاستخدام، ومتابعة سجلات التوزيع المالي."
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
              <span>إنشاء كوبون لمطعم</span>
            </Button>
          </div>
        }
      />

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-3.5 border shadow-xs bg-card">
          <div className="flex items-center justify-between text-muted-foreground text-xs">
            <span>الكوبونات النشطة</span>
            <Tag className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-foreground">{kpis.activeCount}</span>
            <span className="text-xs text-muted-foreground">من أصل {coupons.length}</span>
          </div>
        </Card>

        <Card className="p-3.5 border shadow-xs bg-card">
          <div className="flex items-center justify-between text-muted-foreground text-xs">
            <span>إجمالي الاستخدامات</span>
            <CheckCircle2 className="w-4 h-4 text-sky-500" />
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

        <Card className="p-3.5 border shadow-xs bg-card">
          <div className="flex items-center justify-between text-muted-foreground text-xs">
            <span>الميزانية المتبقية</span>
            <Clock className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-sky-600 dark:text-sky-400">
            {formatCurrency(kpis.remainingBudget)}
          </div>
        </Card>
      </div>

      {/* Database Context Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-primary/20 bg-primary/5 text-xs">
        <div className="flex items-center gap-2 text-primary font-medium">
          <Database className="w-4 h-4 shrink-0" />
          <span>مرتبط مباشرة بـ Supabase (coupons + order_discounts) • العملة: ل.س (SYP) • التوقيت: دمشق</span>
        </div>
        <div className="flex items-center gap-2">
          {promoSettings && (
            <span className="text-[11px] text-muted-foreground bg-background/80 px-2 py-0.5 rounded border">
              سقف الخصم العام: {promoSettings.promoMaxDiscountPercent}%
            </span>
          )}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center gap-3 bg-card p-3 rounded-xl border">
        {/* Search Input */}
        <div className="flex-1 min-w-[200px]">
          <Input
            placeholder="بحث بالكود، العنوان، أو اسم المطعم..."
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
        <div className="w-[140px]">
          <Select value={typeFilter} onValueChange={(val: any) => setTypeFilter(val)}>
            <SelectTrigger className="text-xs h-9">
              <SelectValue placeholder="نوع الخصم" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كافة الأنواع</SelectItem>
              <SelectItem value="percentage">نسبة مئوية (%)</SelectItem>
              <SelectItem value="fixed">مبلغ ثابت (ل.س)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Visibility Filter */}
        <div className="w-[130px]">
          <Select value={visibilityFilter} onValueChange={(val: any) => setVisibilityFilter(val)}>
            <SelectTrigger className="text-xs h-9">
              <SelectValue placeholder="نطاق الظهور" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">الكل (ظهور)</SelectItem>
              <SelectItem value="PUBLIC">عام (بالتطبيق)</SelectItem>
              <SelectItem value="PRIVATE">خاص (برمز فقط)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Main Coupons Table */}
      <DataTable
        columns={columns}
        data={filteredCoupons}
        searchColumnKey="code"
        searchPlaceholder="بحث سريع في الرموز المعروضة..."
        emptyTitle="لا توجد كوبونات تطابق هذا الاستعلام"
        emptyDescription="يمكنك إضافة كوبون خصم جديد وربطه بأحد المطاعم المسجلة."
      />

      {/* Create / Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingCoupon ? `تعديل الكوبون: ${editingCoupon.code}` : "إنشاء كوبون خصم جديد لمطعم"}
            </DialogTitle>
            <DialogDescription>
              {editingCoupon
                ? "تعديل إعدادات وسقوف الكوبون في جدول public.coupons"
                : "حدد المطعم المستفيد والشروط والجدولة لنشر الكوبون فوراً"}
            </DialogDescription>
          </DialogHeader>

          {editingCoupon && editingCoupon.usedCount > 0 && (
            <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-700 dark:text-amber-400 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">تنبيه تشغيلي (00-shared-contract §16):</p>
                <p className="mt-0.5">
                  هذا الكوبون استُخدم سابقاً في {editingCoupon.usedCount} طلب. أي تعديل في الميزانية أو القيم يسري على الطلبات الجديدة فقط؛ والطلبات المنفذة تحتفظ بأرقامها في سجل التوزيع.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmitForm} className="space-y-4 py-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Restaurant */}
              <div className="space-y-1.5">
                <Label htmlFor="coupon-restaurant" className="text-xs font-semibold">
                  المطعم التابع له (إلزامي)
                </Label>
                {restaurants.length === 0 ? (
                  <p className="text-xs text-amber-600 bg-amber-500/10 p-2 rounded-lg">
                    لا توجد مطاعم مسجلة حتى الآن.
                  </p>
                ) : (
                  <Select
                    value={formRestaurantId}
                    onValueChange={setFormRestaurantId}
                    disabled={Boolean(editingCoupon)}
                  >
                    <SelectTrigger id="coupon-restaurant" className="text-xs">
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
                )}
              </div>

              {/* Code */}
              <div className="space-y-1.5">
                <Label htmlFor="coupon-code" className="text-xs font-semibold">
                  كود الكوبون (رمز إنجليزي كبير)
                </Label>
                <Input
                  id="coupon-code"
                  placeholder="مثال: DAMASCUS20"
                  value={formCode}
                  onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                  className="font-mono font-bold uppercase text-xs"
                  required
                />
              </div>

              {/* Title */}
              <div className="space-y-1.5">
                <Label htmlFor="coupon-title" className="text-xs font-semibold">
                  عنوان الكوبون الإعلاني
                </Label>
                <Input
                  id="coupon-title"
                  placeholder="مثال: خصم 20% على طلبات العشاء"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="text-xs"
                  required
                />
              </div>

              {/* Visibility */}
              <div className="space-y-1.5">
                <Label htmlFor="coupon-vis" className="text-xs font-semibold">
                  نطاق الظهور (Visibility)
                </Label>
                <Select
                  value={formVisibility}
                  onValueChange={(val: any) => setFormVisibility(val)}
                >
                  <SelectTrigger id="coupon-vis" className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PUBLIC">عام (PUBLIC - يظهر بقائمة الكوبونات بالتطبيق)</SelectItem>
                    <SelectItem value="PRIVATE">خاص (PRIVATE - يطبَّق بالرمز المباشر فقط)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <Label htmlFor="coupon-desc" className="text-xs">
                وصف الشروط والأحكام (اختياري)
              </Label>
              <Textarea
                id="coupon-desc"
                placeholder="تفاصيل العرض، الشروط الإضافية، أو القيود على الأصناف..."
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                rows={2}
                className="text-xs"
              />
            </div>

            {/* Discount rules */}
            <div className="p-3.5 bg-muted/20 rounded-xl border border-border/60 space-y-3">
              <span className="text-xs font-bold text-foreground block">
                قواعد الحساب والخصم المالي
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="discount-type" className="text-xs">
                    نوع الخصم
                  </Label>
                  <Select
                    value={formDiscountType}
                    onValueChange={(val: any) => setFormDiscountType(val)}
                  >
                    <SelectTrigger id="discount-type" className="text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percentage">نسبة مئوية (%)</SelectItem>
                      <SelectItem value="fixed">مبلغ ثابت (ل.س)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="discount-value" className="text-xs">
                    {formDiscountType === "percentage" ? "نسبة الخصم (%)" : "قيمة الخصم (ل.س)"}
                  </Label>
                  <Input
                    id="discount-value"
                    type="number"
                    min="1"
                    max={formDiscountType === "percentage" ? (promoSettings?.promoMaxDiscountPercent || 100) : undefined}
                    value={formDiscountValue}
                    onChange={(e) => setFormDiscountValue(Number(e.target.value))}
                    required
                    className="font-mono text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="min-order" className="text-xs">
                    الحد الأدنى للطلب (ل.س)
                  </Label>
                  <Input
                    id="min-order"
                    type="number"
                    min="0"
                    value={formMinOrderValue}
                    onChange={(e) => setFormMinOrderValue(Number(e.target.value))}
                    className="font-mono text-xs"
                  />
                </div>
              </div>

              {formDiscountType === "percentage" && (
                <div className="space-y-1.5 max-w-xs">
                  <Label htmlFor="max-discount" className="text-xs">
                    سقف الخصم الأقصى (ل.س) — اختياري
                  </Label>
                  <Input
                    id="max-discount"
                    type="number"
                    min="1"
                    placeholder="بدون سقف مطلق"
                    value={formMaxDiscountAmount}
                    onChange={(e) => setFormMaxDiscountAmount(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
              )}
            </div>

            {/* Schedule & Timing */}
            <div className="p-3.5 bg-muted/20 rounded-xl border border-border/60 space-y-3">
              <span className="text-xs font-bold text-foreground block">
                نافذة الصلاحية والجدولة (توقيت دمشق Asia/Damascus)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="start-date" className="text-xs">
                    تاريخ البدء
                  </Label>
                  <Input
                    id="start-date"
                    type="date"
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className="text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="end-date" className="text-xs">
                    تاريخ الانتهاء (اتركه فارغاً إن كان دائماً)
                  </Label>
                  <Input
                    id="end-date"
                    type="date"
                    value={formEndDate}
                    onChange={(e) => setFormEndDate(e.target.value)}
                    className="text-xs"
                  />
                </div>
              </div>

              {/* Days of week */}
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
                  <Label htmlFor="daily-start" className="text-xs">
                    ساعة البدء اليومية
                  </Label>
                  <Input
                    id="daily-start"
                    type="time"
                    value={formDailyStart}
                    onChange={(e) => setFormDailyStart(e.target.value)}
                    className="text-xs font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="daily-end" className="text-xs">
                    ساعة الانتهاء اليومية
                  </Label>
                  <Input
                    id="daily-end"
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
                سقف الاستخدام والميزانية المرصودة
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="total-limit" className="text-xs">
                    إجمالي مرات الاستخدام
                  </Label>
                  <Input
                    id="total-limit"
                    type="number"
                    min="1"
                    placeholder="بدون حد"
                    value={formTotalLimit}
                    onChange={(e) => setFormTotalLimit(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="customer-limit" className="text-xs">
                    مرات الاستخدام لكل عميل
                  </Label>
                  <Input
                    id="customer-limit"
                    type="number"
                    min="1"
                    placeholder="افتراضي: غير مقيد"
                    value={formPerCustomerLimit}
                    onChange={(e) => setFormPerCustomerLimit(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="budget-amt" className="text-xs">
                    الميزانية الإجمالية (ل.س)
                  </Label>
                  <Input
                    id="budget-amt"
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
              <Button type="submit" size="sm" disabled={isSubmitting || restaurants.length === 0}>
                {isSubmitting
                  ? "جارٍ الحفظ..."
                  : editingCoupon
                  ? "حفظ التعديلات"
                  : "نشر الكوبون في Supabase"}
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
        title="حذف كوبون الخصم"
        description={`هل أنت متأكد من حذف الكوبون "${deleteTarget?.code}" نهائياً من قاعدة بيانات Supabase؟ إذا كان له سجلات سابقة فسيتم الاحتفاظ بالقيود التاريخية.`}
        confirmLabel="تأكيد الحذف"
        cancelLabel="تراجع"
        variant="destructive"
      />

      {/* Coupon Raw Details Modal (View Icon Action) */}
      {viewModalCoupon && (
        <Dialog open={Boolean(viewModalCoupon)} onOpenChange={(open) => !open && setViewModalCoupon(null)}>
          <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-primary/10 text-primary">
                    <Tag className="w-5 h-5" />
                  </div>
                  <div>
                    <DialogTitle className="text-base font-bold flex items-center gap-2">
                      <span>تفاصيل الكوبون:</span>
                      <span className="font-mono text-primary">{viewModalCoupon.code}</span>
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                      {viewModalCoupon.title || "تفاصيل قسيمة الخصم والسجل الخام"}
                    </DialogDescription>
                  </div>
                </div>
                {(() => {
                  const statusInfo = computePromoStatus(viewModalCoupon);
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
                    {viewModalCoupon.discountType === "percentage"
                      ? `${viewModalCoupon.discountValue}%`
                      : formatCurrency(viewModalCoupon.discountValue)}
                  </span>
                  <span className="text-[10px] text-muted-foreground block">
                    {viewModalCoupon.discountType === "percentage" ? "خصم نسبي" : "خصم نقدي"}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl border bg-muted/30">
                  <span className="text-[10px] text-muted-foreground block">الحد الأدنى للطلب</span>
                  <span className="font-bold text-sm text-foreground">
                    {formatCurrency(viewModalCoupon.minOrderValue)}
                  </span>
                  <span className="text-[10px] text-muted-foreground block">
                    {viewModalCoupon.maxDiscountAmount ? `سقف: ${formatCurrency(viewModalCoupon.maxDiscountAmount)}` : "بدون سقف"}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl border bg-muted/30">
                  <span className="text-[10px] text-muted-foreground block">الاستخدامات</span>
                  <span className="font-bold text-sm text-foreground">
                    {viewModalCoupon.usedCount}
                  </span>
                  <span className="text-[10px] text-muted-foreground block">
                    {viewModalCoupon.totalRedemptionLimit ? `من أصل ${viewModalCoupon.totalRedemptionLimit}` : "غير محدود"}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl border bg-muted/30">
                  <span className="text-[10px] text-muted-foreground block">المصروف من الميزانية</span>
                  <span className="font-bold text-sm text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(viewModalCoupon.spentAmount)}
                  </span>
                  <span className="text-[10px] text-muted-foreground block">
                    {viewModalCoupon.budgetAmount ? `من ${formatCurrency(viewModalCoupon.budgetAmount)}` : "ميزانية مفتوحة"}
                  </span>
                </div>
              </div>

              {/* Description if any */}
              {viewModalCoupon.description && (
                <div className="p-3 rounded-xl border bg-card">
                  <span className="text-[10px] font-semibold text-muted-foreground block mb-1">الوصف الترويجي:</span>
                  <p className="text-foreground leading-relaxed">{viewModalCoupon.description}</p>
                </div>
              )}

              {/* Detailed Specs Grid */}
              <div className="p-3 rounded-xl border bg-card space-y-2.5">
                <h4 className="font-semibold text-xs text-foreground flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-primary" />
                  <span>المواصفات والشروط التشغيلية</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">نطاق المطعم:</span>
                    <span className="font-medium text-foreground">{viewModalCoupon.restaurantName}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">نوع الظهور:</span>
                    <span className="font-medium text-foreground">
                      {viewModalCoupon.visibility === "PRIVATE" ? "خاص (يتطلب إدخال الرمز)" : "عام (معلن بالتطبيق للجميع)"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">تاريخ البدء:</span>
                    <span className="font-medium text-foreground">
                      {viewModalCoupon.startDate ? formatDamascusDate(viewModalCoupon.startDate) : "غير محدد (مباشر)"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">تاريخ الانتهاء:</span>
                    <span className="font-medium text-foreground">
                      {viewModalCoupon.endDate ? formatDamascusDate(viewModalCoupon.endDate) : "دائم (مفتوح)"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">أيام الأسبوع النشطة:</span>
                    <span className="font-medium text-foreground">
                      {viewModalCoupon.weekdays && viewModalCoupon.weekdays.length > 0
                        ? formatWeekdays(viewModalCoupon.weekdays)
                        : "كافة أيام الأسبوع"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">الساعات اليومية:</span>
                    <span className="font-medium text-foreground">
                      {viewModalCoupon.dailyStart && viewModalCoupon.dailyEnd
                        ? `${viewModalCoupon.dailyStart} - ${viewModalCoupon.dailyEnd}`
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
                    <span>UUID ID:</span>
                    <span className="text-foreground select-all truncate max-w-[180px]">{viewModalCoupon.id}</span>
                  </div>
                  <div className="flex items-center justify-between bg-card p-1.5 rounded border">
                    <span>Restaurant ID:</span>
                    <span className="text-foreground select-all truncate max-w-[180px]">{viewModalCoupon.restaurantId || "NULL (Platform-wide)"}</span>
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
                  const cp = viewModalCoupon;
                  setViewModalCoupon(null);
                  setDetailsCoupon(cp);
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
                  onClick={() => setViewModalCoupon(null)}
                  className="text-xs"
                >
                  إغلاق
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    const cp = viewModalCoupon;
                    setViewModalCoupon(null);
                    handleOpenEdit(cp);
                  }}
                  className="text-xs gap-1.5"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>تعديل الكوبون</span>
                </Button>
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Details & Usage Log Modal */}
      {detailsCoupon && (
        <PromoUsageLogModal
          isOpen={Boolean(detailsCoupon)}
          onClose={() => setDetailsCoupon(null)}
          title={detailsCoupon.title || detailsCoupon.code}
          codeOrLabel={detailsCoupon.code}
          source="COUPON"
          targetId={detailsCoupon.id}
          usedCount={detailsCoupon.usedCount}
          spentAmount={detailsCoupon.spentAmount}
          budgetAmount={detailsCoupon.budgetAmount}
          totalRedemptionLimit={detailsCoupon.totalRedemptionLimit}
        />
      )}
    </div>
  );
};
