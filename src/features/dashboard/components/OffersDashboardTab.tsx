import React, { useState, useEffect, useCallback, useMemo } from "react";
import { toast } from "sonner";
import {
  Tag,
  Plus,
  Pencil,
  Trash2,
  Eye,
  Store,
  Calendar,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Layers,
  Power,
  RefreshCw,
  Database,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Badge } from "../../../components/ui/badge";
import { FilterBar } from "../../../components/shared/FilterBar";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../../../components/ui/card";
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
import { restaurantsSupabaseApi } from "../../restaurants/api/restaurantsSupabaseApi";
import type { ClientOffer, Restaurant } from "../../../types";

const LOCAL_STORAGE_OFFERS_KEY = "sombs_client_offers";

// Default realistic sample offers for the client app
const INITIAL_SAMPLE_OFFERS: ClientOffer[] = [
  {
    id: "offer-1",
    title: "خصم 30% على وجبات المشاوي والبرجر",
    description: "استمتع بأقوى وجبات العشاء مع توصيل سريع لجميع مناطق المدينة.",
    imageUrl: "https://images.unsplash.com/photo-1550547660-d9450f859349?w=800&auto=format&fit=crop&q=80",
    badgeText: "خصم 30%",
    targetType: "general",
    isActive: true,
    startDate: new Date().toISOString(),
    displayOrder: 1,
    createdAt: new Date().toISOString(),
  },
  {
    id: "offer-2",
    title: "توصيل مجاني لجميع طلبات البيتزا والفطائر",
    description: "اطلب الآن بقيمة تفوق 30 ل.س واحصل على توصيل فوري مجاني حتى باب منزلك.",
    imageUrl: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&auto=format&fit=crop&q=80",
    badgeText: "توصيل مجاني",
    targetType: "general",
    isActive: true,
    startDate: new Date().toISOString(),
    displayOrder: 2,
    createdAt: new Date().toISOString(),
  },
  {
    id: "offer-3",
    title: "عروض نهاية الأسبوع من سومبز",
    description: "وجبة مزدوجة + مقبلات مجانية مع كل طلب عائلي.",
    imageUrl: "https://images.unsplash.com/photo-1544025162-d76694265947?w=800&auto=format&fit=crop&q=80",
    badgeText: "عرض خاص",
    targetType: "general",
    isActive: true,
    startDate: new Date().toISOString(),
    displayOrder: 3,
    createdAt: new Date().toISOString(),
  },
];

export const OffersDashboardTab: React.FC = () => {
  const [offers, setOffers] = useState<ClientOffer[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<ClientOffer | null>(null);

  // Form states
  const [titleInput, setTitleInput] = useState("");
  const [descriptionInput, setDescriptionInput] = useState("");
  const [badgeInput, setBadgeInput] = useState("");
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [targetType, setTargetType] = useState<"general" | "restaurant">("general");
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string>("");
  const [isActiveInput, setIsActiveInput] = useState(true);

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState<ClientOffer | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  // Load data
  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      // 1. Load restaurants
      const restRes = await restaurantsSupabaseApi.getRestaurants();
      if (restRes.data) {
        setRestaurants(restRes.data);
      }

      // 2. Try loading offers from Supabase
      const { data: sbOffers, error: sbError } = await supabase
        .from("offers")
        .select("*")
        .order("display_order", { ascending: true });

      if (!sbError && sbOffers && sbOffers.length > 0) {
        const mapped: ClientOffer[] = sbOffers.map((o: any) => ({
          id: String(o.id),
          title: o.title,
          description: o.description || "",
          imageUrl: o.image_url,
          badgeText: o.badge_text || "",
          restaurantId: o.restaurant_id ? String(o.restaurant_id) : undefined,
          restaurantName: restRes.data?.find((r) => r.id === String(o.restaurant_id))?.restaurantName,
          targetType: o.target_type || "general",
          isActive: o.is_active ?? true,
          startDate: o.start_date,
          endDate: o.end_date,
          displayOrder: o.display_order || 0,
          createdAt: o.created_at || new Date().toISOString(),
        }));
        setOffers(mapped);
      } else {
        // Fallback to localStorage or defaults
        const cached = localStorage.getItem(LOCAL_STORAGE_OFFERS_KEY);
        if (cached) {
          try {
            setOffers(JSON.parse(cached));
          } catch {
            setOffers(INITIAL_SAMPLE_OFFERS);
          }
        } else {
          setOffers(INITIAL_SAMPLE_OFFERS);
          localStorage.setItem(LOCAL_STORAGE_OFFERS_KEY, JSON.stringify(INITIAL_SAMPLE_OFFERS));
        }
      }
    } catch (err) {
      console.warn("Failed to load offers:", err);
      const cached = localStorage.getItem(LOCAL_STORAGE_OFFERS_KEY);
      if (cached) {
        setOffers(JSON.parse(cached));
      } else {
        setOffers(INITIAL_SAMPLE_OFFERS);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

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

  // Open Create Modal
  const handleOpenCreate = () => {
    setEditingOffer(null);
    setTitleInput("");
    setDescriptionInput("");
    setBadgeInput("خصم 20%");
    setImageUrlInput("https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800&auto=format&fit=crop&q=80");
    setImageFile(null);
    setTargetType("general");
    setSelectedRestaurantId(restaurants[0]?.id || "");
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
    setTargetType(offer.targetType === "restaurant" ? "restaurant" : "general");
    setSelectedRestaurantId(offer.restaurantId || restaurants[0]?.id || "");
    setIsActiveInput(offer.isActive);
    setIsDialogOpen(true);
  };

  // Save (Create or Update)
  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleInput.trim()) {
      toast.error("يرجى إدخال عنوان العرض");
      return;
    }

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

      const selectedRest = restaurants.find((r) => r.id === selectedRestaurantId);

      const offerData: ClientOffer = {
        id: editingOffer ? editingOffer.id : `offer-${Date.now()}`,
        title: titleInput.trim(),
        description: descriptionInput.trim(),
        imageUrl: finalImageUrl,
        badgeText: badgeInput.trim() || undefined,
        targetType: targetType,
        restaurantId: targetType === "restaurant" ? selectedRestaurantId : undefined,
        restaurantName: targetType === "restaurant" ? selectedRest?.restaurantName : undefined,
        isActive: isActiveInput,
        displayOrder: editingOffer ? editingOffer.displayOrder : offers.length + 1,
        createdAt: editingOffer ? editingOffer.createdAt : new Date().toISOString(),
      };

      // Try updating / inserting into Supabase
      let savedToSupabase = false;
      try {
        if (editingOffer) {
          const { error } = await supabase
            .from("offers")
            .update({
              title: offerData.title,
              description: offerData.description,
              image_url: offerData.imageUrl,
              badge_text: offerData.badgeText,
              target_type: offerData.targetType,
              restaurant_id: offerData.restaurantId || null,
              is_active: offerData.isActive,
              updated_at: new Date().toISOString(),
            })
            .eq("id", editingOffer.id);
          if (!error) savedToSupabase = true;
        } else {
          const { error } = await supabase.from("offers").insert([
            {
              title: offerData.title,
              description: offerData.description,
              image_url: offerData.imageUrl,
              badge_text: offerData.badgeText,
              target_type: offerData.targetType,
              restaurant_id: offerData.restaurantId || null,
              is_active: offerData.isActive,
            },
          ]);
          if (!error) savedToSupabase = true;
        }
      } catch (sbErr) {
        console.warn("Supabase offers table sync skipped:", sbErr);
      }

      // Update local state and localStorage
      let updatedOffers: ClientOffer[];
      if (editingOffer) {
        updatedOffers = offers.map((o) => (o.id === editingOffer.id ? offerData : o));
        toast.success(`تم تحديث العرض "${offerData.title}" بنجاح${savedToSupabase ? " في Supabase" : ""}`);
      } else {
        updatedOffers = [offerData, ...offers];
        toast.success(`تم إضافة العرض الجديد "${offerData.title}" إلى تطبيق الزبون${savedToSupabase ? " في Supabase" : ""}`);
      }

      setOffers(updatedOffers);
      localStorage.setItem(LOCAL_STORAGE_OFFERS_KEY, JSON.stringify(updatedOffers));
      setIsDialogOpen(false);
    } catch (err: any) {
      toast.error(err.message || "حدث خطأ غير متوقع");
    }
  };

  // Toggle active status
  const handleToggleActive = async (offer: ClientOffer) => {
    const updatedStatus = !offer.isActive;
    const updatedOffers = offers.map((o) => (o.id === offer.id ? { ...o, isActive: updatedStatus } : o));
    setOffers(updatedOffers);
    localStorage.setItem(LOCAL_STORAGE_OFFERS_KEY, JSON.stringify(updatedOffers));

    try {
      await supabase.from("offers").update({ is_active: updatedStatus }).eq("id", offer.id);
    } catch (e) {
      // ignore if table not present
    }

    toast.success(
      updatedStatus
        ? `تم تفعيل العرض "${offer.title}" في تطبيق الزبون`
        : `تم تعطيل العرض "${offer.title}" وإخفاؤه من تطبيق الزبون`
    );
  };

  // Delete Offer
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const updated = offers.filter((o) => o.id !== deleteTarget.id);
    setOffers(updated);
    localStorage.setItem(LOCAL_STORAGE_OFFERS_KEY, JSON.stringify(updated));

    try {
      await supabase.from("offers").delete().eq("id", deleteTarget.id);
    } catch (e) {
      // ignore
    }

    toast.success(`تم حذف العرض "${deleteTarget.title}" بنجاح`);
    setIsDeleteDialogOpen(false);
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl bg-gradient-to-r from-orange-500/10 via-amber-500/5 to-transparent border border-orange-500/20">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Tag className="w-5 h-5 text-orange-500" />
            <h2 className="text-base font-bold text-foreground">
              عروض وبانرات تطبيق الزبون (Client App Offers & Banners)
            </h2>
            <Badge variant="outline" className="text-xs bg-orange-500/10 text-orange-600 border-orange-500/30">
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
            disabled={isLoading}
            className="text-xs gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </Button>
          <Button
            onClick={handleOpenCreate}
            size="sm"
            className="text-xs gap-1.5 bg-orange-500 hover:bg-orange-600 text-white font-medium shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة عرض جديد للزبون</span>
          </Button>
        </div>
      </div>

      {/* Offers Cards List */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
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
          <div className="py-16 text-center text-xs text-muted-foreground animate-pulse border rounded-2xl bg-card">
            جارٍ تحميل العروض الترويجية...
          </div>
        ) : offers.length === 0 ? (
          <Card className="p-8 text-center border-dashed">
            <Tag className="w-10 h-10 mx-auto text-muted-foreground/50 mb-3" />
            <h4 className="text-sm font-semibold">لا توجد عروض مضافة بعد</h4>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              قم بإضافة العرض الأول بصورة عالية الجودة ليظهر للزبائن أعلى واجهة التطبيق.
            </p>
            <Button onClick={handleOpenCreate} size="sm" className="mt-4 gap-1.5 text-xs bg-orange-500 text-white">
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة عرض جديد الآن</span>
            </Button>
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
                  className={`overflow-hidden border transition-all hover:shadow-md flex flex-col ${
                    offer.isActive ? "border-border" : "border-border/50 opacity-70 bg-muted/20"
                  }`}
                >
                  {/* Image & Badges */}
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
                    <img
                      src={offer.imageUrl}
                      alt={offer.title}
                      className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src =
                          "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&auto=format&fit=crop&q=80";
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

                    {/* Top Badges */}
                    <div className="absolute top-2.5 start-2.5 flex items-center gap-1.5">
                      {offer.badgeText && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-500 text-white shadow-sm">
                          {offer.badgeText}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium border shadow-xs ${
                          offer.isActive
                            ? "bg-emerald-500/90 text-white border-emerald-400"
                            : "bg-slate-700/90 text-white border-slate-600"
                        }`}
                      >
                        {offer.isActive ? "نشط في التطبيق" : "متوقف مؤقتاً"}
                      </span>
                    </div>

                    {/* Target info on bottom of image */}
                    <div className="absolute bottom-2.5 start-2.5 end-2.5 text-white">
                      <h4 className="text-sm font-bold leading-tight drop-shadow-sm line-clamp-1">
                        {offer.title}
                      </h4>
                      {offer.targetType === "restaurant" && offer.restaurantName && (
                        <p className="text-[11px] text-white/90 drop-shadow-sm flex items-center gap-1 mt-0.5">
                          <Store className="w-3 h-3 text-orange-400" />
                          <span>خاص بمطعم: {offer.restaurantName}</span>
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
                          id={`switch-${offer.id}`}
                        />
                        <Label
                          htmlFor={`switch-${offer.id}`}
                          className="text-[11px] cursor-pointer text-muted-foreground"
                        >
                          {offer.isActive ? "معروض" : "مخفي"}
                        </Label>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="iconSm"
                          onClick={() => handleOpenEdit(offer)}
                          title="تعديل العرض"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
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
                        </Button>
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
        <DialogContent className="max-w-md rounded-2xl max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleSaveOffer}>
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <Tag className="w-4 h-4 text-orange-500" />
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
                  نص شارة العرض المميزة (Badge)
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
                <Label className="text-xs font-semibold">وجهة العرض عند النقر في التطبيق</Label>
                <Select
                  value={targetType}
                  onValueChange={(val: any) => setTargetType(val)}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue placeholder="اختر وجهة النقر" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="general" className="text-xs">
                      عام (عرض ترويجي على الصفحة الرئيسية)
                    </SelectItem>
                    <SelectItem value="restaurant" className="text-xs">
                      ربط بمطعم محدد (يفتح صفحة المطعم مباشرة)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Target Restaurant if selected */}
              {targetType === "restaurant" && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">اختر المطعم المستهدف</Label>
                  <Select
                    value={selectedRestaurantId}
                    onValueChange={setSelectedRestaurantId}
                  >
                    <SelectTrigger className="text-xs">
                      <SelectValue placeholder="اختر مطعماً" />
                    </SelectTrigger>
                    <SelectContent>
                      {restaurants.map((r) => (
                        <SelectItem key={r.id} value={r.id} className="text-xs">
                          {r.restaurantName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Image Upload Field - Enforcing < 2MB limit */}
              <ImageUploadField
                label="صورة بانر العرض (إلزامية)"
                description="اختر صورة العرض من جهازك (JPG, PNG, WebP) - الحد الأقصى 2 ميغابايت"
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
              <div className="flex items-center justify-between p-3 rounded-xl border bg-muted/30">
                <div>
                  <Label htmlFor="active-toggle" className="text-xs font-semibold cursor-pointer">
                    تفعيل العرض فوراً في تطبيق الزبون
                  </Label>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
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
                className="text-xs bg-orange-500 hover:bg-orange-600 text-white font-medium"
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
