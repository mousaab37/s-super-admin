import React, { useState, useEffect, useCallback } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Layers,
  Plus,
  Pencil,
  Trash2,
  Store,
  AlertTriangle,
  Image as ImageIcon,
  Database,
  Radio,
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
import { Label } from "../components/ui/label";
import { Input } from "../components/ui/input";
import { supabase } from "../lib/supabase/client";
import { restaurantsSupabaseApi } from "../features/restaurants/api/restaurantsSupabaseApi";
import { useAuthStore } from "../store/authStore";
import { formatDate, cn } from "../lib/utils";
import { ImageUploadField } from "../components/shared/ImageUploadField";
import { uploadCategoryImage } from "../lib/storage/imageUpload";
import type { Category, Restaurant } from "../types";
import { isSuperAdmin as checkSuperAdmin } from "../lib/roles";

export const CategoriesPage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuthStore();

  const [categories, setCategories] = useState<Category[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [imageInput, setImageInput] = useState("");
  const [categoryImageFile, setCategoryImageFile] = useState<File | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const isSuperAdmin = checkSuperAdmin(user);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [catRes, restRes] = await Promise.all([
        supabase.from("categories").select("*").order("created_at", { ascending: false }),
        restaurantsSupabaseApi.getRestaurants(),
      ]);

      if (restRes.data) setRestaurants(restRes.data);

      if (!catRes.error && catRes.data) {
        const mapped: Category[] = catRes.data.map((c: any) => ({
          id: String(c.id),
          categoryName: c.category_name,
          imageUrl: c.image_url || "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&auto=format&fit=crop&q=80",
          restaurantCount: (restRes.data || []).filter((r) => r.categoryId === String(c.id)).length,
          createdAt: c.created_at || new Date().toISOString(),
        }));
        setCategories(mapped);
      }
    } catch (err) {
      console.warn("Failed to load categories:", err);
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
        const updatePayload: any = {
          category_name: nameInput.trim(),
          image_url: finalImageUrl || null,
          updated_at: new Date().toISOString(),
        };

        const { error } = await supabase
          .from("categories")
          .update(updatePayload)
          .eq("id", editingCategory.id);

        if (error) {
          toast.error(`خطأ في تحديث التصنيف: ${error.message}`);
          return;
        }
        toast.success(`تم تحديث تصنيف "${nameInput.trim()}" بنجاح في Supabase`);
      } else {
        const insertPayload: any = {
          category_name: nameInput.trim(),
          image_url: finalImageUrl || null,
        };

        const { error } = await supabase
          .from("categories")
          .insert([insertPayload]);

        if (error) {
          toast.error(`خطأ في إنشاء التصنيف: ${error.message}`);
          return;
        }
        toast.success(`تم إنشاء التصنيف الجديد "${nameInput.trim()}" في Supabase`);
      }

      setIsDialogOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err.message || "حدث خطأ غير متوقع");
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
      const { error } = await supabase
        .from("categories")
        .delete()
        .eq("id", deleteTarget.id);

      if (error) {
        toast.error(`تعذر حذف التصنيف: ${error.message}`);
      } else {
        toast.success(`تم حذف التصنيف "${deleteTarget.categoryName}" من Supabase بنجاح`);
        loadData();
      }
    } catch (err: any) {
      toast.error(err.message || "حدث خطأ أثناء الحذف");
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
            <Button
              variant="ghost"
              size="sm"
              title="تعديل التصنيف"
              onClick={() => handleOpenEdit(cat)}
              className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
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
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="التصنيفات العامة للمنصة (Categories)"
        subtitle="إدارة تصنيفات تصفح المأكولات والمطاعم مباشرة عبر قاعدة بيانات Supabase الحية."
        badge={
          <Badge variant="secondary" className="gap-1.5">
            <Radio className="h-3 w-3 text-emerald-500 animate-pulse" />
            <span>{categories.length} تصنيف في Supabase</span>
          </Badge>
        }
        actions={
          <Button onClick={handleOpenCreate} size="sm" className="gap-2 bg-orange-500 hover:bg-orange-600 text-white">
            <Plus className="h-4 w-4" />
            <span>إضافة تصنيف جديد</span>
          </Button>
        }
      />

      {/* Supabase status banner */}
      <div className="flex items-center gap-2 p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 text-xs text-emerald-700 dark:text-emerald-300">
        <Database className="w-3.5 h-3.5" />
        <span>متصل مباشرة بجدول <strong>public.categories</strong> في Supabase</span>
      </div>

      {/* DataTable */}
      <Card className="p-4 sm:p-6 shadow-sm">
        {isLoading ? (
          <div className="py-12 text-center text-xs text-muted-foreground animate-pulse">
            جارٍ تحميل التصنيفات من Supabase...
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={categories}
            searchPlaceholder="ابحث باسم التصنيف..."
            emptyTitle="لا توجد تصنيفات مسجلة في Supabase بعد"
            emptyDescription="تم حذف البيانات التجريبية. يمكنك إضافة تصنيفات حقيقية جديدة الآن."
          />
        )}
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <form onSubmit={handleSaveCategory}>
            <DialogHeader>
              <DialogTitle className="text-base font-bold">
                {editingCategory ? "تعديل بيانات التصنيف" : "إضافة تصنيف جديد إلى Supabase"}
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
              <Button type="submit" size="sm" className="text-xs bg-orange-500 hover:bg-orange-600 text-white">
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
        description={`هل أنت متأكد من حذف تصنيف "${deleteTarget?.categoryName}" نهائياً من قاعدة بيانات Supabase؟`}
        confirmLabel="حذف نهائي"
        cancelLabel="تراجع"
        variant="destructive"
      />
    </div>
  );
};
