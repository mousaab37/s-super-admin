import React, { useState, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Store,
  Plus,
  Percent,
  Clock,
  UtensilsCrossed,
  Tag,
  Star,
  Search,
  MapPin,
  Phone,
  MoreVertical,
  Edit2,
  Trash2,
  Database,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Radio,
  Power,
  ScrollText,
  UserCog,
  KeyRound,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { PageHeader } from "../components/shared/PageHeader";
import { FilterBar } from "../components/shared/FilterBar";
import { StatusBadge } from "../components/shared/StatusBadge";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Switch } from "../components/ui/switch";
import { Card, CardContent } from "../components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import { RestaurantFormModal } from "../features/restaurants/components/RestaurantFormModal";
import { CommissionRateModal } from "../features/restaurants/components/CommissionRateModal";
import { OperatingHoursEditorModal } from "../features/restaurants/components/OperatingHoursEditorModal";
import { MenuManagementModal } from "../features/restaurants/components/MenuManagementModal";
import { restaurantsSupabaseApi, type VendorWithoutRestaurant } from "../features/restaurants/api/restaurantsSupabaseApi";
import { supabase } from "../lib/supabase/client";
import { EditMerchantAccountDialog } from "../features/restaurants/components/EditMerchantAccountDialog";
import { ResetPasswordModal } from "../components/shared/ResetPasswordModal";
import { ConfirmDialog } from "../components/shared/ConfirmDialog";
import { EmptyState } from "../components/shared/EmptyState";
import { useAuthStore } from "../store/authStore";
import { formatCurrency } from "../lib/utils";
import type { Restaurant } from "../types";
import { hasPermission } from "../lib/roles";
import { useZones } from "../features/zones/hooks/useZones";

export const RestaurantsPage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const [categories, setCategories] = useState<{ id: string; categoryName: string }[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<Restaurant | null>(null);

  // Live Supabase restaurants state
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Search & Filter state
  const [searchParams] = useSearchParams();
  const urlSearch = searchParams.get("search") ?? "";
  const [searchQuery, setSearchQuery] = useState(urlSearch);
  useEffect(() => {
    setSearchQuery(urlSearch);
  }, [urlSearch]);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [areaFilter, setAreaFilter] = useState<string>("all");
  const zonesQ = useZones();
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [homeFilter, setHomeFilter] = useState<"all" | "featured" | "familiar">("all");

  // Modals state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [restaurantToEdit, setRestaurantToEdit] = useState<Restaurant | null>(null);
  const [orphanVendors, setOrphanVendors] = useState<VendorWithoutRestaurant[]>([]);
  const [pendingVendor, setPendingVendor] = useState<{ id: string; fullName: string } | null>(null);

  const [isCommissionModalOpen, setIsCommissionModalOpen] = useState(false);
  const [commissionRestaurant, setCommissionRestaurant] = useState<Restaurant | null>(null);

  const [isHoursModalOpen, setIsHoursModalOpen] = useState(false);
  const [hoursRestaurant, setHoursRestaurant] = useState<Restaurant | null>(null);

  const [isMenuModalOpen, setIsMenuModalOpen] = useState(false);
  const [menuRestaurant, setMenuRestaurant] = useState<Restaurant | null>(null);

  const [merchantEditId, setMerchantEditId] = useState<string | null>(null);
  const [merchantReset, setMerchantReset] = useState<{ id: string; name: string; username: string | null } | null>(null);

  // Permission gates (the server enforces the same rules)
  const canCreate = hasPermission(user, "restaurants.create");
  const canEdit = hasPermission(user, "restaurants.edit");
  const canEditCommission = hasPermission(user, "commissions.edit");
  const canDelete = hasPermission(user, "restaurants.delete");
  const canViewLog = hasPermission(user, "audit.view");
  const navigate = useNavigate();

  // Fetch real restaurants from Supabase with smooth fallback
  const loadRestaurants = useCallback(async (showLoadingSpinner = true) => {
    if (showLoadingSpinner) {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setFetchError(null);

    const { data, error } = await restaurantsSupabaseApi.getRestaurants();

    if (error) {
      console.warn("Supabase load error:", error);
      setFetchError(error?.message || "تعذّر تحميل المطاعم");
      setRestaurants([]);
    } else {
      setRestaurants(data || []);
      try {
        const owners = new Set((data || []).map((r) => r.ownerId).filter((x): x is string => !!x));
        setOrphanVendors(await restaurantsSupabaseApi.getVendorsWithoutRestaurant(owners));
      } catch (e) {
        console.warn("Failed to load vendors without restaurant:", e);
        setOrphanVendors([]);
      }
    }

    const { data: cats, error: catsError } = await supabase
      .from("categories")
      .select("id, category_name")
      .order("category_name");
    if (catsError) {
      console.warn("Failed to load categories:", catsError);
    } else {
      setCategories(
        (cats || []).map((c: any) => ({ id: String(c.id), categoryName: c.category_name }))
      );
    }

    setIsLoading(false);
    setIsRefreshing(false);
  }, []);

  // Initialize and subscribe to Supabase Realtime
  useEffect(() => {
    loadRestaurants(true);

    const unsubscribe = restaurantsSupabaseApi.subscribeToChanges(() => {
      loadRestaurants(false);
    });

    return () => {
      unsubscribe();
    };
  }, [loadRestaurants]);

  // Handle toggling open/closed directly in Supabase
  const handleToggleOpen = async (rst: Restaurant) => {
    const newStatus = !rst.isOpen;
    // Optimistic UI update
    setRestaurants((prev) =>
      prev.map((r) => (r.id === rst.id ? { ...r, isOpen: newStatus } : r))
    );

    const { success, error } = await restaurantsSupabaseApi.toggleOpen(rst.id, rst.isOpen);
    if (!success) {
      // Revert if error
      setRestaurants((prev) =>
        prev.map((r) => (r.id === rst.id ? { ...r, isOpen: rst.isOpen } : r))
      );
      if (error?.code === "42501") {
        toast.error("ليست لديك صلاحية لهذه العملية.");
        return;
      }
      toast.error(`تعذر تحديث حالة استقبال الطلبات: ${error?.message || "خطأ غير متوقع"}`);
    } else {
      toast.success(
        `المطعم الآن ${newStatus ? "مفتوح ويستقبل الطلبات" : "مغلق حالياً"}.`
      );
    }
  };

  // Handle toggling active/inactive directly in Supabase
  const handleToggleActive = async (rst: Restaurant) => {
    const newStatus = !rst.isActive;
    // Optimistic UI update
    setRestaurants((prev) =>
      prev.map((r) => (r.id === rst.id ? { ...r, isActive: newStatus } : r))
    );

    const { success, error } = await restaurantsSupabaseApi.toggleActive(rst.id, rst.isActive);
    if (!success) {
      // Revert if error
      setRestaurants((prev) =>
        prev.map((r) => (r.id === rst.id ? { ...r, isActive: rst.isActive } : r))
      );
      if (error?.code === "42501") {
        toast.error("ليست لديك صلاحية لهذه العملية.");
        return;
      }
      toast.error(`تعذر تحديث نشاط المطعم: ${error?.message || "خطأ غير متوقع"}`);
    } else {
      toast.success(
        `تم ${newStatus ? "تفعيل" : "تعطيل"} حساب المطعم بنجاح.`
      );
    }
  };

  // Handle deleting restaurant directly from Supabase (after confirmation)
  const handleDeleteRestaurant = async () => {
    if (!deleteTarget) return;
    const rst = deleteTarget;

    const { success, error } = await restaurantsSupabaseApi.deleteRestaurant(rst.id);
    if (!success) {
      if (error?.code === "42501") {
        toast.error("ليست لديك صلاحية لهذه العملية.");
      } else {
        toast.error(`تعذر حذف المطعم: ${error?.message || "خطأ غير متوقع"}`);
      }
    } else {
      toast.success(`تم حذف مطعم "${rst.restaurantName}" بنجاح.`);
      loadRestaurants(false);
    }
    setDeleteTarget(null);
  };

  const handleOpenCommission = (restaurant: Restaurant) => {
    if (!canEditCommission) {
      toast.error(
        "لا تملك صلاحية تعديل نسب العمولات."
      );
      return;
    }
    setCommissionRestaurant(restaurant);
    setIsCommissionModalOpen(true);
  };

  // Filtered restaurants
  const filteredRestaurants = restaurants.filter((r) => {
    if (
      categoryFilter !== "all" &&
      r.categoryId !== categoryFilter &&
      !r.categoryIds?.includes(categoryFilter)
    ) {
      return false;
    }
    if (areaFilter === "outside") {
      if (!(r.areaKnown && !r.areaId)) return false;
    } else if (areaFilter !== "all" && r.areaId !== areaFilter) {
      return false;
    }
    if (statusFilter === "active" && !r.isActive) return false;
    if (statusFilter === "inactive" && r.isActive) return false;
    if (homeFilter === "featured" && !r.isFeatured) return false;
    if (homeFilter === "familiar" && !r.isFamiliarBrand) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchName = r.restaurantName.toLowerCase().includes(q);
      const matchAddress = r.address.toLowerCase().includes(q);
      const matchPhone = r.phone.includes(q);
      return matchName || matchAddress || matchPhone;
    }

    return true;
  });

  // Calculate live stats
  const totalCount = restaurants.length;
  const activeCount = restaurants.filter((r) => r.isActive).length;
  const openCount = restaurants.filter((r) => r.isOpen).length;
  const avgCommission =
    totalCount > 0
      ? (
          restaurants.reduce((acc, r) => acc + (r.commissionRate || 15), 0) /
          totalCount
        ).toFixed(1)
      : "15.0";

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="إدارة المطاعم والشركاء التجاريين"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => loadRestaurants(false)}
              disabled={isRefreshing}
              className="gap-1.5 text-xs h-9 bg-card"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-primary" : ""}`} />
              <span>تحديث</span>
            </Button>
            {canCreate && (
              <Button
                size="sm"
                onClick={() => {
                  setRestaurantToEdit(null);
                  setPendingVendor(null);
                  setIsFormModalOpen(true);
                }}
                className="gap-1.5 h-9 bg-primary hover:bg-primary/90 text-white font-medium"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة مطعم جديد</span>
              </Button>
            )}
          </div>
        }
      />

      {orphanVendors.length > 0 && (
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="p-3 space-y-2">
            <p className="text-sm font-semibold">حسابات تجار بلا مطعم (لم تكتمل الخطوة 2)</p>
            {orphanVendors.map((v) => (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-medium">{v.fullName}</span>
                  <span dir="ltr" className="text-muted-foreground">{v.username ?? "—"}</span>
                  <span dir="ltr" className="text-muted-foreground">{v.phone ?? "—"}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                {canEdit && (
                  <>
                    <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setMerchantEditId(v.id)}>
                      <UserCog className="size-3.5" />
                      تعديل حساب التاجر
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      onClick={() => setMerchantReset({ id: v.id, name: v.fullName, username: v.username })}
                    >
                      <KeyRound className="size-3.5" />
                      تغيير كلمة السر
                    </Button>
                  </>
                )}
                {canCreate && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setRestaurantToEdit(null);
                      setPendingVendor({ id: v.id, fullName: v.fullName });
                      setIsFormModalOpen(true);
                    }}
                  >
                    إكمال إعداد المطعم
                  </Button>
                )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Filters and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-muted-foreground absolute start-3 top-2.5 pointer-events-none" />
          <Input
            placeholder="بحث باسم المطعم، العنوان، أو رقم الهاتف..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="ps-9 text-xs border-border"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Categories filter */}
          <FilterBar
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={[
              { id: "all", label: "كافة التصنيفات" },
              ...categories.map((cat) => ({
                id: cat.id,
                label: cat.categoryName,
              })),
            ]}
          />

          {/* Service area filter */}
          <FilterBar
            value={areaFilter}
            onChange={setAreaFilter}
            options={[
              { id: "all", label: "كل المناطق" },
              { id: "outside", label: "خارج المناطق" },
              ...(zonesQ.data ?? []).map((z) => ({ id: z.id, label: z.name })),
            ]}
          />

          {/* Status filter (Active filter bar in orange background in light mode) */}
          <FilterBar
            value={statusFilter}
            onChange={(val) => setStatusFilter(val as "all" | "active" | "inactive")}
            options={[
              { id: "all", label: "الكل", count: totalCount },
              { id: "active", label: "النشطة", count: activeCount },
              { id: "inactive", label: "المعطلة", count: totalCount - activeCount },
            ]}
          />

          {/* Featured / familiar brand filter */}
          <FilterBar
            value={homeFilter}
            onChange={(val) => setHomeFilter(val as "all" | "featured" | "familiar")}
            options={[
              { id: "all", label: "كل المطاعم" },
              { id: "featured", label: "مميزة" },
              { id: "familiar", label: "علامات مألوفة" },
            ]}
          />
        </div>
      </div>

      {/* Loading state skeleton */}
      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <Card key={n} className="border p-4 space-y-3 bg-card animate-pulse motion-reduce:animate-none">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-lg bg-muted shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-3 bg-muted rounded w-1/2" />
                </div>
              </div>
              <div className="h-10 bg-muted/50 rounded" />
              <div className="h-8 bg-muted/40 rounded" />
            </Card>
          ))}
        </div>
      )}

      {/* Error state */}
      {!isLoading && fetchError && (
        <Card className="p-8 flex flex-col items-center gap-3 text-xs text-muted-foreground">
          <AlertCircle className="w-6 h-6 text-destructive" />
          <span>تعذّر تحميل المطاعم: {fetchError}</span>
          <Button variant="outline" size="sm" onClick={() => loadRestaurants(true)} className="gap-1.5 text-xs">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>إعادة المحاولة</span>
          </Button>
        </Card>
      )}

      {/* Empty State when no real restaurants exist */}
      {!isLoading && !fetchError && restaurants.length === 0 && (
        <EmptyState icon={Store} title="لا توجد مطاعم بعد" description="أضف أول مطعم ليظهر هنا." />
      )}

      {/* No results for current filters */}
      {!isLoading && !fetchError && restaurants.length > 0 && filteredRestaurants.length === 0 && (
        <Card className="border border-dashed border-border/80 bg-card/60 p-10 text-center rounded-lg">
          <div className="max-w-md mx-auto space-y-4">
            <div className="w-14 h-14 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center mx-auto">
              <Store className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-bold text-base text-foreground">
                {searchQuery || categoryFilter !== "all" || areaFilter !== "all" || statusFilter !== "all" || homeFilter !== "all"
                  ? "لا توجد نتائج مطابقة لخيارات البحث أو التصفية"
                  : "لا توجد مطاعم بعد"}
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {searchQuery || categoryFilter !== "all" || areaFilter !== "all" || statusFilter !== "all" || homeFilter !== "all"
                  ? "جرّب تغيير كلمات البحث أو إعادة ضبط فلاتر الحالة والتصنيفات."
                  : "يمكنك الآن إنشاء وإدارة مطاعمك الحقيقية الأولى."}
              </p>
            </div>
            <div className="pt-2 flex items-center justify-center gap-2">
              {canCreate && (
              <Button
                size="sm"
                onClick={() => {
                  setRestaurantToEdit(null);
                  setIsFormModalOpen(true);
                }}
                className="gap-1.5 bg-primary hover:bg-primary/90 text-white font-medium"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة أول مطعم حقيقي</span>
              </Button>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* Restaurants Grid */}
      {!isLoading && !fetchError && filteredRestaurants.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredRestaurants.map((rst) => (
            <Card
              key={rst.id}
              className={`border transition-colors ${
                !rst.isActive ? "opacity-65 bg-muted/20" : "bg-card"
              }`}
            >
              <CardContent className="p-4 space-y-3.5">
                {/* Header with image & name */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={
                        rst.logoUrl ||
                        "https://images.unsplash.com/photo-1550547660-d9450f859349?w=150&auto=format&fit=crop&q=80"
                      }
                      alt={rst.restaurantName}
                      className="w-12 h-12 rounded-md object-cover border border-border shrink-0 bg-muted"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-bold text-sm text-foreground truncate">
                          {rst.restaurantName}
                        </h3>
                        {rst.isFeatured && (
                          <span className="text-xs px-1.5 py-0.2 rounded bg-warning/15 text-warning font-semibold shrink-0">
                            مميز
                          </span>
                        )}
                        {rst.isFamiliarBrand && (
                          <span className="text-xs px-1.5 py-0.2 rounded bg-info/15 text-info font-semibold shrink-0">
                            علامة مألوفة
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5 flex-wrap">
                        {rst.categoryNames && rst.categoryNames.length > 0 ? (
                          <div className="flex items-center gap-1 flex-wrap">
                            {rst.categoryNames.slice(0, 2).map((name, i) => (
                              <span
                                key={i}
                                className="text-xs bg-primary/10 text-primary px-1.5 py-0.2 rounded font-medium"
                              >
                                {name}
                              </span>
                            ))}
                            {rst.categoryNames.length > 2 && (
                              <span className="text-xs text-muted-foreground font-mono">
                                +{rst.categoryNames.length - 2}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span>{rst.categoryName || "تصنيف عام"}</span>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="flex items-center gap-0.5 text-warning font-mono">
                          <Star className="w-3 h-3 fill-warning text-warning" />
                          {rst.rating != null && rst.totalReviews ? rst.rating.toFixed(1) : "—"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Dropdown Menu */}
                  {(canEdit || canEditCommission || canViewLog) && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-1 focus-visible:ring-primary"
                        aria-label="خيارات إضافية"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      sideOffset={6}
                      className="w-56 text-xs bg-popover border border-border rounded-lg p-1.5"
                    >
                      <DropdownMenuLabel className="px-2.5 py-1.5 text-xs font-semibold text-muted-foreground">
                        إجراءات المطعم
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator className="my-1 bg-border/60" />
                      {canEdit && (
                        <DropdownMenuItem
                          onClick={() => {
                            setRestaurantToEdit(rst);
                            setIsFormModalOpen(true);
                          }}
                          className="gap-2.5 px-2.5 py-2 cursor-pointer font-medium rounded-lg hover:bg-muted transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-muted-foreground" />
                          <span>تعديل البيانات العامة</span>
                        </DropdownMenuItem>
                      )}
                      {canEdit && rst.ownerId && (
                        <>
                          <DropdownMenuItem
                            onClick={() => setMerchantEditId(rst.ownerId!)}
                            className="gap-2.5 px-2.5 py-2 cursor-pointer font-medium rounded-lg hover:bg-muted transition-colors"
                          >
                            <UserCog className="w-3.5 h-3.5 text-muted-foreground" />
                            <span>تعديل حساب التاجر</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setMerchantReset({ id: rst.ownerId!, name: rst.restaurantName, username: null })}
                            className="gap-2.5 px-2.5 py-2 cursor-pointer font-medium rounded-lg hover:bg-muted transition-colors"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-muted-foreground" />
                            <span>تغيير كلمة سر التاجر</span>
                          </DropdownMenuItem>
                        </>
                      )}
                      {canEditCommission && (
                        <DropdownMenuItem
                          onClick={() => handleOpenCommission(rst)}
                          className="gap-2.5 px-2.5 py-2 cursor-pointer font-medium rounded-lg text-primary hover:bg-primary/10 transition-colors"
                        >
                          <Percent className="w-3.5 h-3.5" />
                          <span>تعديل نسبة العمولة (إداري)</span>
                        </DropdownMenuItem>
                      )}
                      {canEdit && (
                        <DropdownMenuItem
                          onClick={() => handleToggleActive(rst)}
                          className="gap-2.5 px-2.5 py-2 cursor-pointer font-medium rounded-lg hover:bg-muted transition-colors"
                        >
                          <Power className="w-3.5 h-3.5 text-muted-foreground" />
                          <span>{rst.isActive ? "إيقاف المطعم" : "تفعيل المطعم"}</span>
                        </DropdownMenuItem>
                      )}
                      {canViewLog && (
                        <DropdownMenuItem
                          onClick={() => navigate(`/logs/restaurants?restaurant=${encodeURIComponent(rst.id)}`)}
                          className="gap-2.5 px-2.5 py-2 cursor-pointer font-medium rounded-lg hover:bg-muted transition-colors"
                        >
                          <ScrollText className="w-3.5 h-3.5 text-muted-foreground" />
                          <span>السجل</span>
                        </DropdownMenuItem>
                      )}
                      {canDelete && (
                        <>
                          <DropdownMenuSeparator className="my-1 bg-border/60" />
                          <DropdownMenuItem
                            onClick={() => setDeleteTarget(rst)}
                            className="gap-2.5 px-2.5 py-2 cursor-pointer font-medium rounded-lg text-destructive hover:bg-destructive/10 focus:text-destructive transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف المطعم</span>
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  )}
                </div>

                {/* Address and Phone */}
                <div className="space-y-1 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <span className="shrink-0">المنطقة:</span>
                    {!rst.areaKnown ? (
                      <span>—</span>
                    ) : rst.areaName ? (
                      <span className="font-medium text-foreground">{rst.areaName}</span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded bg-warning/15 text-warning font-semibold">
                        خارج المناطق
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 truncate">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-muted-foreground/70" />
                    <span className="truncate">{rst.address}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 shrink-0 text-muted-foreground/70" />
                    <span className="font-mono" dir="ltr">
                      {rst.phone}
                    </span>
                  </div>
                </div>

                {/* Stats Strip: Commission, Preparation Time, Min Order */}
                <div className="grid grid-cols-3 gap-2 p-2 rounded-lg bg-muted/30 border text-xs text-center">
                  <div>
                    <span className="text-muted-foreground block text-xs">العمولة</span>
                    <button
                      type="button"
                      onClick={() => handleOpenCommission(rst)}
                      className="font-mono font-bold text-primary hover:underline"
                      title={canEditCommission ? "انقر لتعديل النسبة" : "لا تملك صلاحية تعديل النسبة"}
                    >
                      {rst.commissionRate}%
                    </button>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-xs">وقت التجهيز</span>
                    <span className="font-mono font-semibold text-foreground">
                      {rst.preparationTimeMinutes} د
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-xs">الحد الأدنى</span>
                    <span className="font-mono font-semibold text-foreground">
                      {formatCurrency(rst.minimumOrder)}
                    </span>
                  </div>
                </div>

                {/* Action Buttons & Toggles */}
                <div className="pt-2 border-t flex items-center justify-between gap-2 text-xs">
                  {/* Is Open Toggle */}
                  <div className="flex items-center gap-1.5">
                    <Switch
                      checked={rst.isOpen}
                      onCheckedChange={() => handleToggleOpen(rst)}
                    />
                    <span
                      className={`text-xs font-medium ${
                        rst.isOpen
                          ? "text-success"
                          : "text-muted-foreground"
                      }`}
                    >
                      {rst.isOpen ? "مفتوح للطلب" : "مغلق"}
                    </span>
                  </div>

                  {/* Quick Shortcuts */}
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setMenuRestaurant(rst);
                        setIsMenuModalOpen(true);
                      }}
                      className="h-7 px-2 text-xs gap-1"
                    >
                      <UtensilsCrossed className="w-3 h-3" />
                      <span>القائمة</span>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setHoursRestaurant(rst);
                        setIsHoursModalOpen(true);
                      }}
                      className="h-7 px-2 text-xs gap-1"
                    >
                      <Clock className="w-3 h-3" />
                      <span>المواعيد</span>
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Modals Container */}
      <RestaurantFormModal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        restaurantToEdit={restaurantToEdit}
        pendingVendor={pendingVendor}
        onSuccess={() => loadRestaurants(false)}
      />

      <CommissionRateModal
        isOpen={isCommissionModalOpen}
        onClose={() => {
          setIsCommissionModalOpen(false);
          loadRestaurants(false);
        }}
        restaurant={commissionRestaurant}
      />

      <OperatingHoursEditorModal
        isOpen={isHoursModalOpen}
        onClose={() => setIsHoursModalOpen(false)}
        restaurant={hoursRestaurant}
      />

      <MenuManagementModal
        isOpen={isMenuModalOpen}
        onClose={() => setIsMenuModalOpen(false)}
        restaurant={menuRestaurant}
      />

      <EditMerchantAccountDialog
        userId={merchantEditId}
        onClose={() => setMerchantEditId(null)}
        onSaved={() => loadRestaurants(false)}
      />

      {merchantReset && (
        <ResetPasswordModal
          isOpen
          onClose={() => setMerchantReset(null)}
          userId={merchantReset.id}
          displayName={merchantReset.name}
          username={merchantReset.username}
        />
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteRestaurant}
        title="حذف المطعم"
        description={`سيُحذف مطعم ${deleteTarget?.restaurantName ?? ""} نهائياً. متابعة؟`}
        confirmLabel="حذف"
        cancelLabel="إلغاء"
        variant="destructive"
      />
    </div>
  );
};
