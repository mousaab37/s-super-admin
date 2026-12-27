import React, { useState, useEffect, useCallback } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Plus,
  Pencil,
  Trash2,
  Store,
  Image as ImageIcon,
} from "lucide-react";
import { LoadError } from "../components/shared/LoadError";
import { RLS_MESSAGE, isRlsError } from "../features/promotions/utils/promoErrors";
import { PageHeader } from "../components/shared/PageHeader";
import { DataTable } from "../components/shared/DataTable";
import { ConfirmDialog } from "../components/shared/ConfirmDialog";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { Label } from "../components/ui/label";
import { Input } from "../components/ui/input";
import { supabase } from "../lib/supabase/client";
import { restaurantsSupabaseApi } from "../features/restaurants/api/restaurantsSupabaseApi";
import { useAuthStore } from "../store/authStore";
import { formatDate, cn } from "../lib/utils";
import { ImageUploadField } from "../components/shared/ImageUploadField";
import { uploadCategoryImage } from "../lib/storage/imageUpload";
import type { Category, Restaurant } from "../types";
import { hasPermission } from "../lib/roles";

export const CategoriesPage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuthStore();

  const [categories, setCategories] = useState<Category[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [imageInput, setImageInput] = useState("");
  const [categoryImageFile, setCategoryImageFile] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const canCreate = hasPermission(user, "categories.create");
  const canEdit = hasPermission(user, "categories.edit");
  const canDelete = hasPermission(user, "categories.delete");

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(false);
    try {
      const [catRes, restRes] = await Promise.all([
        supabase.from("categories").select("*").order("created_at", { ascending: false }),
        restaurantsSupabaseApi.getRestaurants(),
      ]);

      if (catRes.error || restRes.error) throw catRes.error || restRes.error;
      if (restRes.data) setRestaurants(restRes.data);

      if (catRes.data) {
        const mapped: Category[] = catRes.data.map((c: any) => ({
          id: String(c.id),
          categoryName: c.category_name,
          imageUrl: c.image_url || "",
          restaurantCount: (restRes.data || []).filter((r) => r.categoryId === String(c.id)).length,
          createdAt: c.created_at || new Date().toISOString(),
        }));
        setCategories(mapped);
      }
    } catch (err) {
      console.warn("Failed to load categories:", err);
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();

    const channel = supabase
      .channel("public:categories")
      .on("postgres_changes", { event: "*", schema: "public", table: "categories" }, () => {
        loadData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadData]);

  const handleOpenCreate = () => {
    setEditingCategory(null);
    setNameInput("");
    setCategoryImageFile(null);
    setImageInput("");
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (cat: Category) => {
    setEditingCategory(cat);
    setNameInput(cat.categoryName);
    setCategoryImageFile(null);
    setImageInput(cat.imageUrl || "");
    setIsDialogOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) {
      toast.error("يرجى إدخال اسم التصنيف");
      return;
    }

    setIsSaving(true);
    try {
      let finalImageUrl = imageInput.trim();
      if (categoryImageFile) {
        try {
          const uploadRes = await uploadCategoryImage(categoryImageFile, editingCategory?.id);
          finalImageUrl = uploadRes.url;
        } catch (uploadErr: any) {
          toast.error(uploadErr?.message || "فشل رفع صورة التصنيف");
          return;
        }
      }

      if (editingCategory) {
        const updatePayload: any = {};
        if (nameInput.trim() !== editingCategory.categoryName) updatePayload.category_name = nameInput.trim();
        if (finalImageUrl !== editingCategory.imageUrl) updatePayload.image_url = finalImageUrl || null;
        if (Object.keys(updatePayload).length === 0) {
          toast.info("لا توجد تغييرات");
          return;
        }
        updatePayload.updated_at = new Date().toISOString();

        const { data, error } = await supabase
          .from("categories")
          .update(updatePayload)
          .eq("id", editingCategory.id)
          .select("id");

        if (error) {
          console.warn("Update category failed:", error);
          toast.error(isRlsError(error) ? RLS_MESSAGE : "تعذر تحديث التصنيف. حاول مرة أخرى.");
          return;
        }
        if (!data?.length) {
          toast.error(RLS_MESSAGE);
          return;
        }
        toast.success(`تم تحديث تصنيف "${nameInput.trim()}" بنجاح`);
      } else {
        const insertPayload: any = {
          category_name: nameInput.trim(),
          image_url: finalImageUrl || null,
        };

        const { error } = await supabase
          .from("categories")
          .insert([insertPayload]);

        if (error) {
          console.warn("Create category failed:", error);
          toast.error(isRlsError(error) ? RLS_MESSAGE : "تعذر إنشاء التصنيف. حاول مرة أخرى.");
          return;
        }
        toast.success(`تم إنشاء التصنيف الجديد "${nameInput.trim()}"`);
      }

      setIsDialogOpen(false);
      loadData();
    } catch (err: any) {
      console.warn("Save category failed:", err);
      toast.error("حدث خطأ غير متوقع");
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    // Check linked restaurants
    const linkedCount = restaurants.filter((r) => r.categoryId === deleteTarget.id).length;
    if (linkedCount > 0) {
      toast.error(
        `لا يمكن حذف هذا التصنيف لوجود (${linkedCount}) مطاعم مرتبطة به. يرجى نقل المطاعم لتصنيف آخر أولاً.`
      );
      setIsDeleteDialogOpen(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("categories")
        .delete()
        .eq("id", deleteTarget.id)
        .select("id");

      if (error) {
        console.warn("Delete category failed:", error);
        toast.error(isRlsError(error) ? RLS_MESSAGE : "تعذر حذف التصنيف. حاول مرة أخرى.");
      } else if (!data?.length) {
        toast.error(RLS_MESSAGE);
        loadData();
      } else {
        toast.success(`تم حذف التصنيف "${deleteTarget.categoryName}" بنجاح`);
        loadData();
      }
    } catch (err: any) {
      console.warn("Delete category failed:", err);
      toast.error("حدث خطأ أثناء الحذف");
    } finally {
      setIsDeleteDialogOpen(false);
      setDeleteTarget(null);
    }
  };

  const columns: ColumnDef<Category>[] = [
    {
      accessorKey: "imageUrl",
      header: "الصورة",
      cell: ({ row }) => {
        const imgUrl = row.original.imageUrl;
        const isSvg =
          imgUrl?.toLowerCase().includes(".svg") ||
          imgUrl?.startsWith("data:image/svg");
        return (
          <div className="h-10 w-10 overflow-hidden rounded-lg border bg-muted/60 shrink-0 flex items-center justify-center p-0.5">
            {imgUrl ? (
              <img
                src={imgUrl}
                alt={row.original.categoryName}
                className={cn(
                  "h-full w-full",
                  isSvg ? "object-contain p-1" : "object-cover rounded-md"
                )}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                <ImageIcon className="h-4 w-4" />
              </div>
            )}
          </div>
        );
      },
      enableSorting: false,
    },
    {
      accessorKey: "categoryName",
      header: "اسم التصنيف",
      cell: ({ row }) => (
        <div className="font-semibold text-foreground text-sm">
          {row.original.categoryName}
        </div>
      ),
    },
    {
      accessorKey: "restaurantCount",
      header: "المطاعم المرتبطة",
      cell: ({ row }) => {
        const count = row.original.restaurantCount;
        return (
          <div className="flex items-center gap-1.5 font-mono text-xs">
            <Store className="h-3.5 w-3.5 text-muted-foreground" />
            <span className={count > 0 ? "font-bold text-foreground" : "text-muted-foreground"}>
              {count}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: "createdAt",
      header: "تاريخ الإنشاء",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground font-mono">
          {formatDate(row.original.createdAt)}
        </span>
      ),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => {
        const cat = row.original;
        return (
          <div className="flex items-center justify-end gap-1">
            {canEdit && (
            <Button
              variant="ghost"
              size="sm"
              title="تعديل التصنيف"
              onClick={() => handleOpenEdit(cat)}
              className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            )}
            {canDelete && (
            <Button
              variant="ghost"
              size="sm"
              title="حذف التصنيف"
              onClick={() => {
                setDeleteTarget(cat);
                setIsDeleteDialogOpen(true);
              }}
              className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="التصنيفات"
        actions={
          canCreate ? (
            <Button onClick={handleOpenCreate} size="sm" className="gap-2">
              <Plus className="h-4 w-4" />
              <span>إضافة تصنيف</span>
            </Button>
          ) : null
        }
      />

      {/* DataTable */}
      <Card className="p-4 sm:p-6">
        {loadError && <LoadError onRetry={loadData} />}
        {isLoading && categories.length === 0 ? (
          <div className="py-12 text-center text-xs text-muted-foreground animate-pulse motion-reduce:animate-none">
            جارٍ تحميل التصنيفات...
          </div>
        ) : loadError && categories.length === 0 ? null : (
          <DataTable
            columns={columns}
            data={categories}
            searchPlaceholder="ابحث باسم التصنيف..."
            emptyTitle="لا توجد تصنيفات مسجلة بعد"
            emptyDescription="تم حذف البيانات التجريبية. يمكنك إضافة تصنيفات حقيقية جديدة الآن."
          />
        )}
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md rounded-lg">
          <form onSubmit={handleSaveCategory}>
            <DialogHeader>
              <DialogTitle className="text-base font-bold">
                {editingCategory ? "تعديل بيانات التصنيف" : "إضافة تصنيف جديد"}
              </DialogTitle>
              <DialogDescription className="text-xs">
                يظهر اسم وصورة التصنيف في الواجهة الرئيسية لتطبيق الزبون وقوائم المطاعم.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="category-name" className="text-xs">
                  اسم التصنيف <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="category-name"
                  placeholder="مثال: مأكولات بحرية، بيتزا وفطائر، برجر"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  required
                  className="text-xs"
                />
              </div>

              <ImageUploadField
                label="صورة أو أيقونة التصنيف"
                description="يدعم صور وأيقونات بصيغ (SVG, PNG, JPG, WebP) - الحد الأقصى 2 ميغابايت"
                currentImageUrl={imageInput}
                currentImageLabel="أيقونة / صورة التصنيف الحالية"
                onImageSelected={(file, previewUrl) => {
                  setCategoryImageFile(file);
                  setImageInput(previewUrl);
                }}
                onImageRemoved={() => {
                  setCategoryImageFile(null);
                  setImageInput("");
                }}
                maxSizeMb={2}
                accept="image/svg+xml,image/png,image/jpeg,image/webp,.svg"
              />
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
              <Button type="submit" size="sm" disabled={isSaving} className="text-xs bg-primary hover:bg-primary/90 text-white">
                {editingCategory ? "حفظ التعديلات" : "إضافة التصنيف"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => {
          setIsDeleteDialogOpen(false);
          setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
        title="تأكيد حذف التصنيف"
        description={`هل أنت متأكد من حذف تصنيف "${deleteTarget?.categoryName}" نهائياً؟`}
        confirmLabel="حذف نهائي"
        cancelLabel="تراجع"
        variant="destructive"
      />
    </div>
  );
};
