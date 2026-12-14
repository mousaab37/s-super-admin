import React, { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Tag,
  Plus,
  Pencil,
  Trash2,
  Store,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Badge } from "../../../components/ui/badge";
import { FilterBar } from "../../../components/shared/FilterBar";
import { Card, CardContent } from "../../../components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import { Label } from "../../../components/ui/label";
import { Input } from "../../../components/ui/input";
import { Textarea } from "../../../components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { Switch } from "../../../components/ui/switch";
import { ConfirmDialog } from "../../../components/shared/ConfirmDialog";
import { ImageUploadField } from "../../../components/shared/ImageUploadField";
import { uploadOfferImage } from "../../../lib/storage/imageUpload";
import { supabase } from "../../../lib/supabase/client";
import {
  TargetPicker,
  TARGET_KIND_LABELS,
  useTargetOptions,
  type TargetKind,
} from "../../promotions/components/TargetPicker";
import type { ClientOffer } from "../../../types";
import { useCan } from "../../../lib/roles";

type OfferTarget = ClientOffer["targetType"];

const NO_PERMISSION = "ليست لديك صلاحية لهذه العملية.";

function offerErrorMessage(error: { code?: string; message?: string } | null | undefined): string {
  if (!error) return "تعذّرت العملية";
  if (error.code === "23514") return "اختر وجهة البانر";
  if (error.code === "42501" || error.message?.includes("row-level security")) return NO_PERMISSION;
  return "تعذّرت العملية";
}

const mapOffer = (o: any): ClientOffer => ({
  id: String(o.id),
  title: o.title,
  description: o.description || "",
  imageUrl: o.image_url,
  badgeText: o.badge_text || "",
  restaurantId: o.restaurant_id ? String(o.restaurant_id) : undefined,
  categoryId: o.category_id ? String(o.category_id) : undefined,
  couponId: o.coupon_id ? String(o.coupon_id) : undefined,
  platformOfferId: o.platform_offer_id ? String(o.platform_offer_id) : undefined,
  targetType: (o.target_type || "general") as OfferTarget,
  isActive: o.is_active ?? true,
  startDate: o.start_date,
  endDate: o.end_date,
  displayOrder: o.display_order || 0,
  createdAt: o.created_at || new Date().toISOString(),
});

const OFFERS_KEY = ["offers-banners"] as const;

export const OffersDashboardTab: React.FC = () => {
  const qc = useQueryClient();
  const canCreate = useCan("banners.create");
  const canEdit = useCan("banners.edit");
  const canDelete = useCan("banners.delete");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<ClientOffer | null>(null);
  const [busy, setBusy] = useState(false);

  const {
    data: offersData,
    isLoading,
    isError,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: OFFERS_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("offers")
        .select("*")
        .order("display_order", { ascending: true });
      if (error) throw error;
      return (data ?? []).map(mapOffer);
    },
  });
  const offers = offersData ?? [];

  // أسماء الوجهات للبطاقات
  const restaurantsQ = useTargetOptions("restaurant");
  const categoriesQ = useTargetOptions("category");
  const couponsQ = useTargetOptions("coupon");
  const platformQ = useTargetOptions("platform_offer");

  const targetName = (offer: ClientOffer): { text: string; warn: boolean } | null => {
    const find = (
      list: { id: string; label: string; usable: boolean }[] | undefined,
      id?: string,
      needsUsable = false,
    ) => {
      const o = id ? list?.find((x) => x.id === id) : undefined;
      if (needsUsable && (!o || !o.usable)) return { text: "—", warn: true };
      return { text: id ? o?.label ?? "غير معروف" : "غير محدد", warn: false };
    };
    const wrap = (prefix: string, r: { text: string; warn: boolean }) => ({ text: `${prefix}: ${r.text}`, warn: r.warn });
    switch (offer.targetType) {
      case "restaurant":
        return wrap("مطعم", find(restaurantsQ.data, offer.restaurantId));
      case "category":
        return wrap("تصنيف", find(categoriesQ.data, offer.categoryId));
      case "coupon":
        return wrap("كوبون", find(couponsQ.data, offer.couponId, true));
      case "platform_offer":
        return wrap("عرض", find(platformQ.data, offer.platformOfferId, true));
      default:
        return null;
    }
  };

  const TARGET_HINTS: Record<OfferTarget, string> = {
    general: "",
    restaurant: "يفتح صفحة المطعم",
    category: "يفتح قائمة المطاعم مفلترة بهذا التصنيف",
    coupon: "يفتح نافذة بملخص الكوبون (القيمة، الشروط، الكود مع زر نسخ) والمطاعم المشاركة",
    platform_offer: "يفتح نافذة بملخص العرض (يُطبَّق تلقائياً بلا كود) والمطاعم المشاركة",
  };

  // Form states
  const [titleInput, setTitleInput] = useState("");
  const [descriptionInput, setDescriptionInput] = useState("");
  const [badgeInput, setBadgeInput] = useState("");
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [targetType, setTargetType] = useState<OfferTarget>("general");
  const [targetId, setTargetId] = useState<string>("");
  const [isActiveInput, setIsActiveInput] = useState(true);

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState<ClientOffer | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const refresh = () => qc.invalidateQueries({ queryKey: OFFERS_KEY });
  const loadData = () => {
    refetch();
  };

  const activeOffers = offers.filter((o) => o.isActive);

  // Status Filter for Reusable FilterBar
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  const filteredOffers = useMemo(() => {
    return offers.filter((o) => {
      if (statusFilter === "active") return o.isActive;
      if (statusFilter === "inactive") return !o.isActive;
      return true;
    });
  }, [offers, statusFilter]);

  const idOf = (offer: ClientOffer): string => {
    switch (offer.targetType) {
      case "restaurant":
        return offer.restaurantId || "";
      case "category":
        return offer.categoryId || "";
      case "coupon":
        return offer.couponId || "";
      case "platform_offer":
        return offer.platformOfferId || "";
      default:
        return "";
    }
  };

  // Open Create Modal
  const handleOpenCreate = () => {
    setEditingOffer(null);
    setTitleInput("");
    setDescriptionInput("");
    setBadgeInput("");
    setImageUrlInput("");
    setImageFile(null);
    setTargetType("general");
    setTargetId("");
    setIsActiveInput(true);
    setIsDialogOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (offer: ClientOffer) => {
    setEditingOffer(offer);
    setTitleInput(offer.title);
    setDescriptionInput(offer.description || "");
    setBadgeInput(offer.badgeText || "");
    setImageUrlInput(offer.imageUrl || "");
    setImageFile(null);
    setTargetType(offer.targetType);
    setTargetId(idOf(offer));
    setIsActiveInput(offer.isActive);
    setIsDialogOpen(true);
  };

  // Save (Create or Update)
  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!titleInput.trim()) {
      toast.error("يرجى إدخال عنوان العرض");
      return;
    }
    if (targetType !== "general" && !targetId) {
      toast.error("اختر وجهة البانر");
      return;
    }

    setBusy(true);
    try {
      let finalImageUrl = imageUrlInput.trim();
      if (imageFile) {
        try {
          const uploadRes = await uploadOfferImage(imageFile, editingOffer?.id || "new");
          finalImageUrl = uploadRes.url;
        } catch (uploadErr: any) {
          toast.error(uploadErr?.message || "فشل رفع صورة العرض");
          return;
        }
      }

      if (!finalImageUrl) {
        toast.error("يرجى اختيار صورة للعرض الإعلاني");
        return;
      }

      // معرّف الوجهة المختارة فقط، وnull للبقية
      const row = {
        title: titleInput.trim(),
        description: descriptionInput.trim() || null,
        image_url: finalImageUrl,
        badge_text: badgeInput.trim() || null,
        target_type: targetType,
        restaurant_id: targetType === "restaurant" ? targetId : null,
        category_id: targetType === "category" ? targetId : null,
        coupon_id: targetType === "coupon" ? targetId : null,
        platform_offer_id: targetType === "platform_offer" ? targetId : null,
        is_active: isActiveInput,
      };

      if (editingOffer) {
        const { data, error } = await supabase
          .from("offers")
          .update({ ...row, updated_at: new Date().toISOString() })
          .eq("id", editingOffer.id)
          .select("id");
        if (error) throw new Error(offerErrorMessage(error));
        if (!data || data.length === 0) throw new Error(NO_PERMISSION);
        toast.success(`تم تحديث العرض "${row.title}" بنجاح`);
      } else {
        const { error } = await supabase.from("offers").insert([row]);
        if (error) throw new Error(offerErrorMessage(error));
        toast.success(`تم إضافة العرض الجديد "${row.title}" إلى تطبيق الزبون`);
      }

      setIsDialogOpen(false);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّرت العملية");
    } finally {
      setBusy(false);
    }
  };

  // Toggle active status
  const handleToggleActive = async (offer: ClientOffer) => {
    if (busy) return;
    const updatedStatus = !offer.isActive;
    setBusy(true);
    try {
      const { data, error } = await supabase
        .from("offers")
        .update({ is_active: updatedStatus })
        .eq("id", offer.id)
        .select("id");
      if (error) throw new Error(offerErrorMessage(error));
      if (!data || data.length === 0) throw new Error(NO_PERMISSION);
      toast.success(
        updatedStatus
          ? `تم تفعيل العرض "${offer.title}" في تطبيق الزبون`
          : `تم تعطيل العرض "${offer.title}" وإخفاؤه من تطبيق الزبون`
      );
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّرت العملية");
    } finally {
      setBusy(false);
    }
  };

  // Delete Offer
  const handleConfirmDelete = async () => {
    if (!deleteTarget || busy) return;
    setBusy(true);
    try {
      const { data, error } = await supabase
        .from("offers")
        .delete()
        .eq("id", deleteTarget.id)
        .select("id");
      if (error) throw new Error(offerErrorMessage(error));
      if (!data || data.length === 0) throw new Error(NO_PERMISSION);
      toast.success(`تم حذف العرض "${deleteTarget.title}" بنجاح`);
      setIsDeleteDialogOpen(false);
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر الحذف");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Tag className="w-5 h-5 text-primary" />
            <h2 className="text-base font-bold text-foreground">
              عروض وبانرات تطبيق الزبون (Client App Offers & Banners)
            </h2>
            <Badge variant="default">
              {activeOffers.length} مفعل حالياً
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            أضف وخصص صور العروض والبانرات الترويجية المتحركة التي تظهر في الصفحة الرئيسية لتطبيق الزبون في سوريا.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={loadData}
            disabled={isFetching}
            className="text-xs gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </Button>
          {canCreate && (<Button
            onClick={handleOpenCreate}
            size="sm"
            className="text-xs gap-1.5 bg-primary hover:bg-primary/90 text-white font-medium"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة عرض جديد للزبون</span>
          </Button>)}
        </div>
      </div>

      {/* Offers Cards List */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-xs font-semibold text-muted-foreground">
            قائمة العروض والبانرات الحالية ({filteredOffers.length} من {offers.length})
          </h3>

          {/* Reusable FilterBar */}
          <FilterBar<"all" | "active" | "inactive">
            options={[
              { id: "all", label: "كافة العروض", count: offers.length },
              { id: "active", label: "النشطة", count: activeOffers.length, icon: Sparkles },
              { id: "inactive", label: "المعطلة", count: offers.length - activeOffers.length },
            ]}
            value={statusFilter}
            onChange={setStatusFilter}
            size="sm"
          />
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-xs text-muted-foreground animate-pulse motion-reduce:animate-none border rounded-lg bg-card">
            جارٍ تحميل العروض الترويجية...
          </div>
        ) : isError ? (
          <Card className="p-8 text-center border-dashed">
            <h4 className="text-sm font-semibold text-destructive">تعذّر تحميل البانرات</h4>
            <Button onClick={loadData} size="sm" variant="outline" className="mt-4 gap-1.5 text-xs">
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إعادة المحاولة</span>
            </Button>
          </Card>
        ) : offers.length === 0 ? (
          <Card className="p-8 text-center border-dashed">
            <Tag className="w-10 h-10 mx-auto text-muted-foreground/50 mb-3" />
            <h4 className="text-sm font-semibold">لا بانرات بعد</h4>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              قم بإضافة العرض الأول بصورة عالية الجودة ليظهر للزبائن أعلى واجهة التطبيق.
            </p>
            {canCreate && (<Button onClick={handleOpenCreate} size="sm" className="mt-4 gap-1.5 text-xs bg-primary text-white">
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة عرض جديد الآن</span>
            </Button>)}
          </Card>
        ) : filteredOffers.length === 0 ? (
          <Card className="p-8 text-center border-dashed">
            <Tag className="w-10 h-10 mx-auto text-muted-foreground/50 mb-3" />
            <h4 className="text-sm font-semibold">لا توجد عروض مطابقة لهذه التصفية</h4>
            <p className="text-xs text-muted-foreground mt-1">
              جرّب تغيير حالة التصفية لعرض العروض الأخرى.
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredOffers.map((offer) => (
                <Card
                  key={offer.id}
                  className={`overflow-hidden border flex flex-col ${
                    offer.isActive ? "border-border" : "border-border/50 opacity-70 bg-muted/20"
                  }`}
                >
                  {/* Image & Badges */}
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
                    <img
                      src={offer.imageUrl}
                      alt={offer.title}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.visibility = "hidden";
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

                    {/* Top Badges */}
                    <div className="absolute top-2.5 start-2.5 flex items-center gap-1.5">
                      {offer.badgeText && (
                        <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-primary text-white">
                          {offer.badgeText}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-md text-xs font-medium border ${
                          offer.isActive
                            ? "bg-success/90 text-white border-success/30"
                            : "bg-muted text-foreground border-border"
                        }`}
                      >
                        {offer.isActive ? "نشط في التطبيق" : "متوقف مؤقتاً"}
                      </span>
                    </div>

                    {/* Target info on bottom of image */}
                    <div className="absolute bottom-2.5 start-2.5 end-2.5 text-white">
                      <h4 className="text-sm font-bold leading-tight line-clamp-1">
                        {offer.title}
                      </h4>
                      {targetName(offer) && (
                        <p
                          className={`text-xs flex items-center gap-1 mt-0.5 ${targetName(offer)!.warn ? "text-amber-300" : "text-white/90"}`}
                        >
                          <Store className="w-3 h-3 text-primary" />
                          <span>{targetName(offer)!.text}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Body & Actions */}
                  <CardContent className="p-3.5 flex-1 flex flex-col justify-between gap-3 text-xs">
                    {offer.description && (
                      <p className="text-muted-foreground line-clamp-2 leading-relaxed">
                        {offer.description}
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t mt-auto">
                      {/* Active Switch */}
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={offer.isActive}
                          onCheckedChange={() => handleToggleActive(offer)}
                          disabled={!canEdit || busy}
                          id={`switch-${offer.id}`}
                        />
                        <Label
                          htmlFor={`switch-${offer.id}`}
                          className="text-xs cursor-pointer text-muted-foreground"
                        >
                          {offer.isActive ? "معروض" : "مخفي"}
                        </Label>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-1">
                        {canEdit && (<Button
                          variant="ghost"
                          size="iconSm"
                          onClick={() => handleOpenEdit(offer)}
                          title="تعديل العرض"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>)}
                        {canDelete && (<Button
                          variant="ghost"
                          size="iconSm"
                          onClick={() => {
                            setDeleteTarget(offer);
                            setIsDeleteDialogOpen(true);
                          }}
                          title="حذف العرض"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>)}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md rounded-lg max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleSaveOffer}>
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <Tag className="w-4 h-4 text-primary" />
                <span>{editingOffer ? "تعديل بيانات العرض" : "إضافة عرض إعلاني جديد للزبون"}</span>
              </DialogTitle>
              <DialogDescription className="text-xs">
                سيتم عرض هذا البانر الإعلاني بصورته المميزة في الصفحة الرئيسية لتطبيق الزبون.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4 text-xs">
              {/* Offer Title */}
              <div className="space-y-1.5">
                <Label htmlFor="offer-title" className="text-xs font-semibold">
                  عنوان العرض الرئيسي <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="offer-title"
                  placeholder="مثال: خصم 30% على كافة وجبات العشاء"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  required
                  className="text-xs"
                />
              </div>

              {/* Offer Description */}
              <div className="space-y-1.5">
                <Label htmlFor="offer-desc" className="text-xs font-semibold">
                  وصف مختصر للعرض
                </Label>
                <Textarea
                  id="offer-desc"
                  placeholder="مثال: اطلب الآن بقيمة 30 ل.س واحصل على توصيل مجاني فوري..."
                  value={descriptionInput}
                  onChange={(e) => setDescriptionInput(e.target.value)}
                  rows={2}
                  className="text-xs resize-none"
                />
              </div>

              {/* Badge Text */}
              <div className="space-y-1.5">
                <Label htmlFor="offer-badge" className="text-xs font-semibold">
                  نص شارة العرض المميزة
                </Label>
                <Input
                  id="offer-badge"
                  placeholder="مثال: خصم 25% ، توصيل مجاني ، عرض حصري"
                  value={badgeInput}
                  onChange={(e) => setBadgeInput(e.target.value)}
                  className="text-xs"
                />
              </div>

              {/* Target Type */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">وجهة البانر عند النقر في التطبيق</Label>
                <Select
                  value={targetType}
                  onValueChange={(val) => {
                    setTargetType(val as OfferTarget);
                    setTargetId("");
                  }}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue placeholder="اختر وجهة النقر" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="general" className="text-xs">
                      عام (بلا وجهة)
                    </SelectItem>
                    {(Object.keys(TARGET_KIND_LABELS) as TargetKind[]).map((k) => (
                      <SelectItem key={k} value={k} className="text-xs">
                        {TARGET_KIND_LABELS[k]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {targetType === "general" ? (
                  <p className="text-xs text-amber-600">
                    الضغط على البانر لا يفعل شيئاً — استعمله للإعلانات فقط، لا للعروض
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">{TARGET_HINTS[targetType]}</p>
                )}
              </div>

              {targetType !== "general" && (
                <TargetPicker kind={targetType} value={targetId} onChange={setTargetId} />
              )}

              {/* Image Upload Field - Enforcing < 2MB limit */}
              <ImageUploadField
                label="صورة بانر العرض (إلزامية)"
                description="اختر صورة العرض من جهازك (JPG, PNG, WebP) - الحد الأقصى 2 ميغابايت. اكتب العرض داخل التصميم نفسه إن أردت، التطبيق لا يضيف نصاً"
                currentImageUrl={imageUrlInput}
                onImageSelected={(file, previewUrl) => {
                  setImageFile(file);
                  setImageUrlInput(previewUrl);
                }}
                onImageRemoved={() => {
                  setImageFile(null);
                  setImageUrlInput("");
                }}
                maxSizeMb={2}
              />

              {/* Active Switch */}
              <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                <div>
                  <Label htmlFor="active-toggle" className="text-xs font-semibold cursor-pointer">
                    تفعيل العرض فوراً في تطبيق الزبون
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    عند التفعيل يظهر العرض مباشرة في شريط العروض بالصفحة الرئيسية.
                  </p>
                </div>
                <Switch
                  id="active-toggle"
                  checked={isActiveInput}
                  onCheckedChange={setIsActiveInput}
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsDialogOpen(false)}
                className="text-xs"
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={busy}
                className="text-xs bg-primary hover:bg-primary/90 text-white font-medium"
              >
                {editingOffer ? "حفظ التعديلات" : "إضافة العرض للتطبيق"}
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
        title="تأكيد حذف العرض الإعلاني"
        description={`هل أنت متأكد من حذف العرض "${deleteTarget?.title}" نهائياً من تطبيق الزبون؟`}
        confirmLabel="نعم، حذف العرض"
        cancelLabel="إلغاء"
        variant="destructive"
      />
    </div>
  );
};
