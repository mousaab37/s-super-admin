import React, { useState, useEffect, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "../../../components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../../../components/ui/tabs";
import { Button } from "../../../components/ui/button";
import { Badge } from "../../../components/ui/badge";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Textarea } from "../../../components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import {
  Plus,
  Trash2,
  Pencil,
  Power,
  UtensilsCrossed,
  Layers,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../../../lib/supabase/client";
import { LoadError } from "../../../components/shared/LoadError";
import { RLS_MESSAGE, isRlsError } from "../../promotions/utils/promoErrors";
import { ImageUploadField } from "../../../components/shared/ImageUploadField";
import { uploadMenuItemImage } from "../../../lib/storage/imageUpload";
import { formatCurrency, matchesSearch } from "../../../lib/utils";
import { SearchInput } from "../../../components/shared/SearchInput";
import { ConfirmDialog } from "../../../components/shared/ConfirmDialog";
import { useCan } from "../../../lib/roles";
import type { Restaurant, MenuItem, MenuCategory } from "../../../types";

interface MenuManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  restaurant: Restaurant | null;
}

const isUuid = (val?: string | null): boolean =>
  !!val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

export const MenuManagementModal: React.FC<MenuManagementModalProps> = ({
  isOpen,
  onClose,
  restaurant,
}) => {
  const canCreate = useCan("menu.create");
  const canEdit = useCan("menu.edit");
  const canDelete = useCan("menu.delete");
  const [menuCategories, setMenuCategories] = useState<MenuCategory[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const [activeTab, setActiveTab] = useState<"items" | "categories">("items");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>("all");
  const [itemSearch, setItemSearch] = useState("");

  // New category state
  const [newCategoryName, setNewCategoryName] = useState("");
  const [isAddingCat, setIsAddingCat] = useState(false);

  // New/Edit Item state
  const [isItemFormOpen, setIsItemFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [itemName, setItemName] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [itemPrice, setItemPrice] = useState<number>(20);
  const [itemCategoryId, setItemCategoryId] = useState("");
  const [itemImageFile, setItemImageFile] = useState<File | null>(null);
  const [itemImagePreview, setItemImagePreview] = useState<string>("");
  const [itemIsAvailable, setItemIsAvailable] = useState(true);
  const [isSavingItem, setIsSavingItem] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<{
    title: string;
    description: string;
    run: () => Promise<void>;
  } | null>(null);

  const loadMenuData = useCallback(async () => {
    if (!restaurant) return;
    setIsLoading(true);
    setLoadError(false);
    try {
      const [catsRes, itemsRes] = await Promise.all([
        supabase
          .from("menu_categories")
          .select("*")
          .eq("restaurant_id", restaurant.id)
          .order("display_order", { ascending: true }),
        supabase
          .from("menu_items")
          .select("*")
          .eq("restaurant_id", restaurant.id)
          .order("created_at", { ascending: false }),
      ]);

      if (catsRes.error || itemsRes.error) {
        console.warn("Failed to load menu data:", catsRes.error || itemsRes.error);
        setLoadError(true);
      }

      if (catsRes.data) {
        setMenuCategories(
          catsRes.data.map((c: any) => ({
            id: String(c.id),
            restaurantId: String(c.restaurant_id),
            name: c.name,
            displayOrder: c.display_order || 0,
            itemCount: 0,
            createdAt: c.created_at,
          }))
        );
      }

      if (itemsRes.data) {
        setMenuItems(
          itemsRes.data.map((i: any) => ({
            id: String(i.id),
            restaurantId: String(i.restaurant_id),
            menuCategoryId: i.menu_category_id ? String(i.menu_category_id) : undefined,
            name: i.name,
            description: i.description || "",
            price: Number(i.price || 0),
            imageUrl: i.image_url || null,
            isAvailable: Boolean(i.is_available),
            createdAt: i.created_at,
            updatedAt: i.updated_at,
          }))
        );
      }
    } catch (err) {
      console.warn("Failed to load menu data:", err);
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, [restaurant]);

  useEffect(() => {
    if (isOpen && restaurant) {
      setItemSearch("");
      loadMenuData();
    }
  }, [isOpen, restaurant, loadMenuData]);

  if (!restaurant) return null;

  const filteredItems = menuItems.filter((item) => {
    if (selectedCategoryFilter !== "all" && item.menuCategoryId !== selectedCategoryFilter) return false;
    return matchesSearch(itemSearch, item.name, item.description);
  });

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;

    setIsAddingCat(true);
    try {
      const { error } = await supabase.from("menu_categories").insert({
        restaurant_id: restaurant.id,
        name: newCategoryName.trim(),
        display_order: menuCategories.length,
      });

      if (error) {
        console.warn("فشل إضافة القسم:", error);
        toast.error(isRlsError(error) ? RLS_MESSAGE : "فشل إضافة القسم. حاول مرة أخرى.");
        return;
      }

      toast.success(`تمت إضافة قسم "${newCategoryName}" لقائمة الطعام.`);
      setNewCategoryName("");
      loadMenuData();
    } catch (err: any) {
      console.warn(err);
      toast.error("حدث خطأ غير متوقع");
    } finally {
      setIsAddingCat(false);
    }
  };

  const handleDeleteCategory = async (catId: string, catName: string) => {
    try {
      const { data, error } = await supabase.from("menu_categories").delete().eq("id", catId).select("id");
      if (error) {
        console.warn("Delete menu category failed:", error);
        toast.error(isRlsError(error) ? RLS_MESSAGE : "فشل الحذف. حاول مرة أخرى.");
        return;
      }
      if (!data?.length) {
        toast.error(RLS_MESSAGE);
        loadMenuData();
        return;
      }
      toast.success(`تم حذف قسم "${catName}"`);
      loadMenuData();
    } catch (err: any) {
      console.warn(err);
      toast.error("فشل الحذف");
    }
  };

  const handleOpenAddItem = () => {
    setEditingItem(null);
    setItemName("");
    setItemDescription("");
    setItemPrice(25);
    setItemCategoryId(menuCategories[0]?.id || "");
    setItemImageFile(null);
    setItemImagePreview("");
    setItemIsAvailable(true);
    setIsItemFormOpen(true);
  };

  const handleOpenEditItem = (item: MenuItem) => {
    setEditingItem(item);
    setItemName(item.name);
    setItemDescription(item.description || "");
    setItemPrice(item.price);
    setItemCategoryId(item.menuCategoryId || "");
    setItemImageFile(null);
    setItemImagePreview(item.imageUrl || "");
    setItemIsAvailable(item.isAvailable);
    setIsItemFormOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || itemPrice <= 0) {
      toast.error("يرجى إدخال اسم الصنف وسعر صالح.");
      return;
    }

    setIsSavingItem(true);
    try {
      let finalImageUrl = itemImagePreview;

      // If user selected a new image from device, upload it with strict 2MB validation
      if (itemImageFile) {
        try {
          const uploadRes = await uploadMenuItemImage(itemImageFile, restaurant.id);
          finalImageUrl = uploadRes.url;
        } catch (uploadErr: any) {
          toast.error(uploadErr?.message || "فشل رفع صورة الوجبة.");
          setIsSavingItem(false);
          return;
        }
      }

      const payload = {
        name: itemName.trim(),
        description: itemDescription.trim(),
        price: Number(itemPrice),
        menu_category_id: isUuid(itemCategoryId) ? itemCategoryId : null,
        image_url: finalImageUrl || null,
        is_available: itemIsAvailable,
        updated_at: new Date().toISOString(),
      };

      if (editingItem) {
        const { data, error } = await supabase
          .from("menu_items")
          .update(payload)
          .eq("id", editingItem.id)
          .select("id");

        if (error) {
          console.warn("فشل تحديث الصنف:", error);
          toast.error(isRlsError(error) ? RLS_MESSAGE : "فشل تحديث الصنف. حاول مرة أخرى.");
          return;
        }
        if (!data?.length) {
          toast.error(RLS_MESSAGE);
          return;
        }
        toast.success(`تم تحديث الصنف "${itemName}" بنجاح.`);
      } else {
        const { error } = await supabase.from("menu_items").insert({
          restaurant_id: restaurant.id,
          ...payload,
        });

        if (error) {
          console.warn("فشل إضافة الصنف:", error);
          toast.error(isRlsError(error) ? RLS_MESSAGE : "فشل إضافة الصنف. حاول مرة أخرى.");
          return;
        }
        toast.success(`تمت إضافة الصنف "${itemName}" لقائمة المطعم.`);
      }

      setIsItemFormOpen(false);
      loadMenuData();
    } catch (err: any) {
      console.warn(err);
      toast.error("حدث خطأ");
    } finally {
      setIsSavingItem(false);
    }
  };

  const handleToggleAvailable = async (item: MenuItem) => {
    try {
      const { data, error } = await supabase
        .from("menu_items")
        .update({ is_available: !item.isAvailable })
        .eq("id", item.id)
        .select("id");

      if (error) {
        console.warn("فشل تغيير التوفر:", error);
        toast.error(isRlsError(error) ? RLS_MESSAGE : "فشل تغيير التوفر. حاول مرة أخرى.");
        return;
      }
      if (!data?.length) {
        toast.error(RLS_MESSAGE);
        return;
      }
      toast.info(
        item.isAvailable
          ? `تم تحويل "${item.name}" إلى غير متوفر`
          : `تم تفعيل توفر "${item.name}" للطلب`
      );
      loadMenuData();
    } catch (err: any) {
      console.warn(err);
      toast.error("فشل التحديث");
    }
  };

  const handleDeleteItem = async (item: MenuItem) => {
    try {
      const { data, error } = await supabase.from("menu_items").delete().eq("id", item.id).select("id");
      if (error) {
        console.warn("Delete menu item failed:", error);
        toast.error(isRlsError(error) ? RLS_MESSAGE : "فشل الحذف. حاول مرة أخرى.");
        return;
      }
      if (!data?.length) {
        toast.error(RLS_MESSAGE);
        loadMenuData();
        return;
      }
      toast.success(`تم حذف الصنف "${item.name}"`);
      loadMenuData();
    } catch (err: any) {
      console.warn(err);
      toast.error("فشل الحذف");
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="pb-3 border-b">
          <div className="flex items-center justify-between gap-4">
            <div>
              <DialogTitle className="text-lg font-bold flex items-center gap-2">
                <UtensilsCrossed className="w-5 h-5 text-primary" />
                <span>إدارة قائمة طعام: {restaurant.restaurantName}</span>
              </DialogTitle>
              <DialogDescription className="text-xs mt-1">
                التحكم المباشر في أصناف وأقسام المنيو
              </DialogDescription>
            </div>
            <Button
              variant="outline"
              size="iconSm"
              onClick={loadMenuData}
              disabled={isLoading}
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </DialogHeader>

        {loadError && <LoadError onRetry={loadMenuData} />}

        <Tabs
          value={activeTab}
          onValueChange={(val: any) => setActiveTab(val)}
          className="w-full mt-2"
        >
          <TabsList className="grid w-full sm:w-[320px] grid-cols-2">
            <TabsTrigger value="items" className="gap-2">
              <UtensilsCrossed className="w-4 h-4" />
              <span>الأصناف ({menuItems.length})</span>
            </TabsTrigger>
            <TabsTrigger value="categories" className="gap-2">
              <Layers className="w-4 h-4" />
              <span>الأقسام ({menuCategories.length})</span>
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: MENU ITEMS */}
          <TabsContent value="items" className="space-y-4 pt-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <SearchInput value={itemSearch} onChange={setItemSearch} placeholder="بحث باسم الصنف..." className="sm:w-56" />
              {/* Category Filter */}
              <div className="flex items-center gap-2">
                <Label htmlFor="cat-filter" className="text-xs shrink-0">
                  تصفية بالقسم:
                </Label>
                <Select
                  value={selectedCategoryFilter}
                  onValueChange={setSelectedCategoryFilter}
                >
                  <SelectTrigger id="cat-filter" className="w-[180px] h-8 text-xs">
                    <SelectValue placeholder="كافة الأقسام" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">كافة الأقسام ({menuItems.length})</SelectItem>
                    {menuCategories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} (
                        {menuItems.filter((i) => i.menuCategoryId === c.id).length})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {canCreate && (<Button size="sm" onClick={handleOpenAddItem} className="gap-1.5 h-8 text-xs">
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة صنف جديد</span>
              </Button>)}
            </div>

            {menuItems.length === 0 && (isLoading || loadError) ? (
              isLoading && <p className="py-12 text-center text-xs text-muted-foreground">جارٍ التحميل...</p>
            ) : filteredItems.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground border border-dashed rounded-lg space-y-2">
                <UtensilsCrossed className="w-8 h-8 text-muted-foreground/40 mx-auto" />
                <p>{itemSearch.trim() ? "لا نتائج" : "لا توجد أصناف مسجلة في هذا القسم حتى الآن."}</p>
                {canCreate && !itemSearch.trim() && (<Button size="sm" variant="outline" onClick={handleOpenAddItem} className="text-xs">
                  + إضافة أول صنف
                </Button>)}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredItems.map((item) => {
                  const cat = menuCategories.find((c) => c.id === item.menuCategoryId);
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg border border-border bg-card hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={
                            item.imageUrl ||
                            "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=150&auto=format&fit=crop&q=80"
                          }
                          alt={item.name}
                          className="w-14 h-14 rounded-lg object-cover border shrink-0 bg-muted"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-xs text-foreground truncate">
                            {item.name}
                          </p>
                          {cat && (
                            <Badge variant="outline" className="text-xs py-0 px-1.5 mt-0.5">
                              {cat.name}
                            </Badge>
                          )}
                          <p className="font-mono font-bold text-xs text-primary mt-1">
                            {formatCurrency(item.price)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {canEdit && (<Button
                          variant="ghost"
                          size="iconSm"
                          onClick={() => handleToggleAvailable(item)}
                          title={item.isAvailable ? "تعطيل الصنف" : "إتاحة الصنف"}
                          className={item.isAvailable ? "text-success-strong" : "text-muted-foreground"}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </Button>)}
                        {canEdit && (<Button
                          variant="ghost"
                          size="iconSm"
                          onClick={() => handleOpenEditItem(item)}
                          title="تعديل"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>)}
                        {canDelete && (<Button
                          variant="ghost"
                          size="iconSm"
                          onClick={() =>
                            setPendingDelete({
                              title: "حذف الصنف",
                              description: `سيُحذف "${item.name}" نهائيًا مع خصوماته، ويُزال من سلال الزبائن. الطلبات السابقة لا تتأثر.`,
                              run: () => handleDeleteItem(item),
                            })
                          }
                          title="حذف"
                          className="text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* TAB 2: MENU CATEGORIES */}
          <TabsContent value="categories" className="space-y-4 pt-3">
            {canCreate && (<form onSubmit={handleAddCategory} className="flex items-center gap-2">
              <Input
                placeholder="اسم القسم الجديد (مثال: وجبات سريعة، مشروبات، مقبلات)..."
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                className="text-xs h-9"
              />
              <Button type="submit" size="sm" disabled={isAddingCat} className="gap-1.5 h-9 shrink-0">
                <Plus className="w-4 h-4" />
                <span>إضافة قسم</span>
              </Button>
            </form>)}

            <div className="divide-y border rounded-lg overflow-hidden">
              {menuCategories.length === 0 && (isLoading || loadError) ? (
                isLoading && <p className="py-8 text-center text-xs text-muted-foreground">جارٍ التحميل...</p>
              ) : menuCategories.length === 0 ? (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  لا توجد أقسام مسجلة لهذا المطعم حتى الآن.
                </div>
              ) : (
                menuCategories.map((c) => {
                  const count = menuItems.filter((i) => i.menuCategoryId === c.id).length;
                  return (
                    <div
                      key={c.id}
                      className="flex items-center justify-between p-3 text-xs bg-card hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <Layers className="w-4 h-4 text-muted-foreground" />
                        <span className="font-semibold text-foreground">{c.name}</span>
                        <Badge variant="secondary" className="text-xs py-0 px-1.5">
                          {count} أصناف
                        </Badge>
                      </div>

                      {canDelete && (<Button
                        variant="ghost"
                        size="iconSm"
                        onClick={() =>
                          setPendingDelete({
                            title: "حذف القسم",
                            description: `سيُحذف قسم "${c.name}". أصنافه لا تُحذف، لكنها تبقى بلا قسم.`,
                            run: () => handleDeleteCategory(c.id, c.name),
                          })
                        }
                        className="text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>)}
                    </div>
                  );
                })
              )}
            </div>
          </TabsContent>
        </Tabs>

        {/* Modal for Add / Edit Item */}
        <Dialog open={isItemFormOpen} onOpenChange={setIsItemFormOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base font-bold">
                {editingItem ? "تعديل الصنف" : "إضافة صنف جديد لقائمة الطعام"}
              </DialogTitle>
              <DialogDescription className="text-xs">
                سيتم حفظ هذا الصنف مباشرة في جدول menu_items.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSaveItem} className="space-y-3.5 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="item-name" className="text-xs">اسم الصنف / الوجبة</Label>
                <Input
                  id="item-name"
                  placeholder="مثال: برجر دبل تشيز مع بطاطا"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  className="text-xs"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="item-price" className="text-xs">السعر (ل.س)</Label>
                  <Input
                    id="item-price"
                    type="number"
                    step="0.5"
                    min="1"
                    value={itemPrice}
                    onChange={(e) => setItemPrice(Number(e.target.value))}
                    className="text-xs font-mono"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="item-cat" className="text-xs">القسم التابع له</Label>
                  <Select value={itemCategoryId} onValueChange={setItemCategoryId}>
                    <SelectTrigger id="item-cat" className="text-xs h-9">
                      <SelectValue placeholder="اختر القسم" />
                    </SelectTrigger>
                    <SelectContent>
                      {menuCategories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="item-desc" className="text-xs">الوصف والمكونات</Label>
                <Textarea
                  id="item-desc"
                  placeholder="مكونات الوجبة أو ملاحظات التقديم..."
                  value={itemDescription}
                  onChange={(e) => setItemDescription(e.target.value)}
                  className="text-xs resize-none"
                  rows={2}
                />
              </div>

              <ImageUploadField
                label="صورة الوجبة"
                description="اختر صورة الوجبة من جهازك (JPG, PNG, WebP) - الحد الأقصى 2 ميغابايت"
                currentImageUrl={itemImagePreview}
                onImageSelected={(file, previewUrl) => {
                  setItemImageFile(file);
                  setItemImagePreview(previewUrl);
                }}
                onImageRemoved={() => {
                  setItemImageFile(null);
                  setItemImagePreview("");
                }}
                maxSizeMb={2}
              />

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="item-avail"
                  checked={itemIsAvailable}
                  onChange={(e) => setItemIsAvailable(e.target.checked)}
                  className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                />
                <Label htmlFor="item-avail" className="text-xs cursor-pointer">
                  الصنف متاح للطلب الآن
                </Label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsItemFormOpen(false)}
                  disabled={isSavingItem}
                  className="text-xs"
                >
                  إلغاء
                </Button>
                <Button type="submit" size="sm" disabled={isSavingItem} className="text-xs">
                  {isSavingItem ? "جارٍ الحفظ..." : editingItem ? "حفظ التعديلات" : "إضافة الصنف"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        <ConfirmDialog
          open={pendingDelete !== null}
          onClose={() => setPendingDelete(null)}
          title={pendingDelete?.title ?? ""}
          description={pendingDelete?.description ?? ""}
          confirmLabel="حذف"
          onConfirm={async () => {
            await pendingDelete?.run();
            setPendingDelete(null);
          }}
        />
      </DialogContent>
    </Dialog>
  );
};
