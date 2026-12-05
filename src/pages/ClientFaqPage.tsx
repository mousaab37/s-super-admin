import React, { useState, useMemo } from "react";
import {
  HelpCircle,
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  Smartphone,
  ArrowUp,
  ArrowDown,
  Loader2,
  ChevronDown,
} from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { FilterBar } from "../components/shared/FilterBar";
import { ConfirmDialog } from "../components/shared/ConfirmDialog";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Switch } from "../components/ui/switch";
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
import { formatDate } from "../lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "../store/authStore";
import { hasPermission } from "../lib/roles";
import { useFaqs, FAQS_KEY } from "../features/appContent/hooks/useAppContent";
import {
  createFaq,
  deleteFaq,
  updateFaq,
  type Faq,
  type FaqCategory,
} from "../features/appContent/api/faqsApi";
import { toast } from "sonner";
import { Badge } from "../components/ui/badge";

const FAQ_CATEGORY_LABELS: Record<FaqCategory, string> = {
  orders: "الطلبات والتوصيل",
  payment: "الدفع والمحفظة",
  coupons: "الكوبونات والعروض",
  account: "الحساب والدعم الفني",
};

export const ClientFaqPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const canEdit = hasPermission(user, "settings.edit");
  const { data: faqList, isLoading, isError, refetch } = useFaqs();
  const faqs = useMemo(() => faqList ?? [], [faqList]);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  // Modal states
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingFaq, setEditingFaq] = useState<Faq | null>(null);
  const [formQuestion, setFormQuestion] = useState("");
  const [formAnswer, setFormAnswer] = useState("");
  const [formCategory, setFormCategory] = useState<FaqCategory>("orders");
  const [formOrder, setFormOrder] = useState<number>(1);
  const [formPublished, setFormPublished] = useState<boolean>(true);
  const [saving, setSaving] = useState(false);

  const [viewingFaq, setViewingFaq] = useState<Faq | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Faq | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [expandedPreviewId, setExpandedPreviewId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: FAQS_KEY });

  const publishedFaqs = useMemo(() => faqs.filter((f) => f.isActive), [faqs]);

  const filteredFaqs = useMemo(() => {
    return faqs.filter((item) => {
      if (categoryFilter === "published" && !item.isActive) return false;
      if (categoryFilter === "draft" && item.isActive) return false;
      if (
        categoryFilter !== "all" &&
        categoryFilter !== "published" &&
        categoryFilter !== "draft" &&
        item.category !== categoryFilter
      ) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          item.question.toLowerCase().includes(q) ||
          item.answer.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [faqs, categoryFilter, searchQuery]);

  const handleOpenAdd = () => {
    setEditingFaq(null);
    setFormQuestion("");
    setFormAnswer("");
    setFormCategory("orders");
    setFormOrder(faqs.length > 0 ? Math.max(...faqs.map((f) => f.sortOrder)) + 1 : 1);
    setFormPublished(true);
    setIsEditorOpen(true);
  };

  const handleOpenEdit = (item: Faq) => {
    setEditingFaq(item);
    setFormQuestion(item.question);
    setFormAnswer(item.answer);
    setFormCategory(item.category);
    setFormOrder(item.sortOrder);
    setFormPublished(item.isActive);
    setIsEditorOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formQuestion.trim() || !formAnswer.trim()) {
      toast.error("اكتب السؤال والجواب");
      return;
    }
    const input = {
      question: formQuestion,
      answer: formAnswer,
      category: formCategory,
      sortOrder: Number.isFinite(formOrder) ? formOrder : 0,
      isActive: formPublished,
    };
    setSaving(true);
    try {
      if (editingFaq) {
        await updateFaq(editingFaq.id, input);
        toast.success("تم تحديث السؤال الشائع.");
      } else {
        await createFaq(input);
        toast.success("تمت إضافة السؤال الشائع.");
      }
      await refresh();
      setIsEditorOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّرت العملية");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: Faq) => {
    setBusyId(item.id);
    try {
      await updateFaq(item.id, { isActive: !item.isActive });
      await refresh();
      toast.info(item.isActive ? "تم إخفاء السؤال من التطبيق." : "تم نشر السؤال في التطبيق.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّرت العملية");
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (item: Faq, dir: -1 | 1) => {
    const idx = faqs.findIndex((f) => f.id === item.id);
    const other = faqs[idx + dir];
    if (!other) return;
    setBusyId(item.id);
    try {
      // Equal sort_order values: renumber by position so the swap is well defined.
      const a = item.sortOrder === other.sortOrder ? (dir === -1 ? other.sortOrder - 1 : other.sortOrder + 1) : other.sortOrder;
      const b = item.sortOrder;
      await updateFaq(item.id, { sortOrder: a });
      await updateFaq(other.id, { sortOrder: b });
      await refresh();
    } catch (err) {
      await refresh();
      toast.error(err instanceof Error ? err.message : "تعذّرت العملية");
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteFaq(deleteTarget.id);
      await refresh();
      toast.success("تم حذف السؤال بنجاح.");
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّرت العملية");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="الأسئلة الشائعة · تطبيق الزبون"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setExpandedPreviewId(publishedFaqs[0]?.id || null);
                setIsPreviewOpen(true);
              }}
              className="gap-1.5 text-xs"
            >
              <Smartphone className="w-4 h-4 text-primary" />
              <span>معاينة التطبيق</span>
            </Button>
            {canEdit && (
              <Button onClick={handleOpenAdd} size="sm" className="gap-1.5 text-xs">
                <Plus className="w-4 h-4" />
                <span>إضافة سؤال جديد</span>
              </Button>
            )}
          </div>
        }
      />


      {/* Search & Filters */}
      <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-muted-foreground absolute start-3 top-2.5 pointer-events-none" />
          <Input
            placeholder="بحث في نص السؤال أو الإجابة..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="ps-9 text-xs border-border"
          />
        </div>

        <FilterBar
          value={categoryFilter}
          onChange={setCategoryFilter}
          options={[
            { id: "all", label: "الكل", count: faqs.length },
            { id: "published", label: "منشور", count: publishedFaqs.length },
            { id: "orders", label: "الطلبات", count: faqs.filter((f) => f.category === "orders").length },
            { id: "payment", label: "الدفع", count: faqs.filter((f) => f.category === "payment").length },
            { id: "coupons", label: "الكوبونات", count: faqs.filter((f) => f.category === "coupons").length },
          ]}
        />
      </div>

      {/* FAQ Table */}
      <Card className="border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="text-xs bg-muted/40 border-b text-muted-foreground">
              <tr>
                <th className="py-3 px-4 text-center font-medium w-16">الترتيب</th>
                <th className="py-3 px-4 text-start font-medium">السؤال والإجابة</th>
                <th className="py-3 px-4 text-start font-medium">التصنيف</th>
                <th className="py-3 px-4 text-center font-medium">النشر</th>
                <th className="py-3 px-4 text-start font-medium">آخر تحديث</th>
                <th className="py-3 px-4 text-end font-medium">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filteredFaqs.map((item) => (
                <tr key={item.id} className="hover:bg-muted/20 transition-colors">
                  <td className="py-3.5 px-4 text-center font-mono font-bold text-muted-foreground">
                    #{item.sortOrder}
                  </td>
                  <td className="py-3.5 px-4 max-w-md">
                    <p className="font-semibold text-foreground">{item.question}</p>
                    <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                      {item.answer}
                    </p>
                  </td>
                  <td className="py-3.5 px-4">
                    <Badge variant="outline">{FAQ_CATEGORY_LABELS[item.category]}</Badge>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <div className="inline-flex items-center gap-2 justify-center">
                      <Switch
                        checked={item.isActive}
                        disabled={!canEdit || busyId === item.id}
                        onCheckedChange={() => handleToggleActive(item)}
                      />
                      <span
                        className={`text-xs font-medium ${
                          item.isActive
                            ? "text-success"
                            : "text-muted-foreground"
                        }`}
                      >
                        {item.isActive ? "منشور" : "مخفي"}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-muted-foreground font-mono text-xs whitespace-nowrap">
                    {formatDate(item.updatedAt)}
                  </td>
                  <td className="py-3.5 px-4 text-end">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="iconSm"
                        onClick={() => setViewingFaq(item)}
                        title="عرض كامل السؤال والإجابة"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                      {canEdit && (
                        <>
                      <Button
                        variant="ghost"
                        size="iconSm"
                        disabled={busyId === item.id || faqs[0]?.id === item.id}
                        onClick={() => handleMove(item, -1)}
                        title="تقديم"
                        className="h-8 w-8 text-muted-foreground rounded-lg cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="iconSm"
                        disabled={busyId === item.id || faqs[faqs.length - 1]?.id === item.id}
                        onClick={() => handleMove(item, 1)}
                        title="تأخير"
                        className="h-8 w-8 text-muted-foreground rounded-lg cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="iconSm"
                        onClick={() => handleOpenEdit(item)}
                        title="تعديل السؤال"
                        className="h-8 w-8 text-primary hover:bg-primary/10 rounded-lg cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="iconSm"
                        onClick={() => setDeleteTarget(item)}
                        title="حذف السؤال"
                        className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}

              {isLoading && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-muted-foreground text-xs">
                    <Loader2 className="w-4 h-4 animate-spin inline-block me-2" />
                    جارٍ التحميل...
                  </td>
                </tr>
              )}
              {isError && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-xs">
                    <p className="text-destructive mb-2">تعذّر تحميل الأسئلة الشائعة.</p>
                    <Button variant="outline" size="sm" onClick={() => refetch()}>
                      إعادة المحاولة
                    </Button>
                  </td>
                </tr>
              )}
              {!isLoading && !isError && filteredFaqs.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-muted-foreground text-xs">
                    {faqs.length === 0
                      ? "لا أسئلة بعد."
                      : "لا توجد أسئلة شائعة مطابقة للبحث الحالي."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add / Edit FAQ Dialog */}
      <Dialog open={isEditorOpen} onOpenChange={setIsEditorOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              {editingFaq ? "تعديل السؤال الشائع" : "إضافة سؤال شائع جديد"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              سيظهر هذا المحتوى مباشرة في صفحة الأسئلة الشائعة بتطبيق العملاء عند تفعيل النشر.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <Label className="text-xs">نص السؤال *</Label>
              <Input
                value={formQuestion}
                onChange={(e) => setFormQuestion(e.target.value)}
                placeholder="مثال: كيف يمكنني تتبع طلبي على الخريطة؟"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">نص الإجابة *</Label>
              <Textarea
                value={formAnswer}
                onChange={(e) => setFormAnswer(e.target.value)}
                placeholder="اكتب إجابة واضحة ومختصرة لمساعدة الزبون..."
                rows={4}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">التصنيف</Label>
                <Select
                  value={formCategory}
                  onValueChange={(val) => setFormCategory(val as FaqCategory)}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(FAQ_CATEGORY_LABELS).map(([key, label]) => (
                      <SelectItem key={key} value={key} className="text-xs">
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">ترتيب العرض</Label>
                <Input
                  type="number"
                  min={0}
                  value={formOrder}
                  onChange={(e) => setFormOrder(parseInt(e.target.value, 10) || 0)}
                  className="font-mono text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/20">
              <div>
                <p className="font-semibold text-foreground">نشر في تطبيق العملاء</p>
                <p className="text-xs text-muted-foreground">
                  إتاحة السؤال للزبائن فوراً في شاشة المساعدة
                </p>
              </div>
              <Switch checked={formPublished} onCheckedChange={setFormPublished} />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditorOpen(false)}
              >
                إلغاء
              </Button>
              <Button type="submit" size="sm" disabled={saving}>
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingFaq ? "حفظ التغييرات" : "إضافة السؤال"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Single FAQ View Dialog */}
      <Dialog open={Boolean(viewingFaq)} onOpenChange={(o) => !o && setViewingFaq(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">{viewingFaq?.question}</DialogTitle>
            <DialogDescription className="text-xs">
              {viewingFaq ? FAQ_CATEGORY_LABELS[viewingFaq.category] : ""}
            </DialogDescription>
          </DialogHeader>
          {viewingFaq && (
            <div className="space-y-3 text-xs">
              <div className="p-4 rounded-lg bg-muted/40 border border-border leading-relaxed text-foreground">
                {viewingFaq.answer}
              </div>
              <div className="flex items-center justify-between text-muted-foreground text-xs">
                <span>الترتيب: #{viewingFaq.sortOrder}</span>
                <span>{viewingFaq.isActive ? "منشور بالتطبيق" : "مسودة مخفية"}</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Mobile Client App Live Preview Dialog */}
      <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-primary" />
              <span>معاينة شاشة الأسئلة الشائعة في تطبيق العملاء</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              هكذا تظهر الأسئلة المنشورة ({publishedFaqs.length}) للعملاء على هواتفهم.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-lg border border-border bg-muted p-4 space-y-2.5 max-h-[55vh] overflow-y-auto">
            {publishedFaqs.length === 0 ? (
              <p className="text-center text-xs text-muted-foreground py-8">
                لا توجد أسئلة منشورة حالياً.
              </p>
            ) : (
              publishedFaqs.map((faq) => {
                const isOpen = expandedPreviewId === faq.id;
                return (
                  <div
                    key={faq.id}
                    className="rounded-lg border border-border overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedPreviewId(isOpen ? null : faq.id)
                      }
                      className="w-full p-3.5 text-start flex items-center justify-between gap-2 text-xs font-semibold text-foreground cursor-pointer"
                    >
                      <span>{faq.question}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-muted-foreground transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-3.5 pb-3.5 pt-1 text-xs text-muted-foreground leading-relaxed border-t border-border/50">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="تأكيد حذف السؤال"
        description={`هل أنت متأكد من حذف السؤال "${deleteTarget?.question || ""}"؟`}
        confirmLabel="نعم، حذف"
        variant="destructive"
        isLoading={deleting}
      />
    </div>
  );
};
