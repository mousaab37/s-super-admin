import React, { useState, useMemo } from "react";
import {
  HelpCircle,
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  Smartphone,
  CheckCircle2,
  EyeOff,
  Layers,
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
import { toast } from "sonner";

export type FaqCategory = "orders" | "payment" | "coupons" | "account";

export interface ClientFaqItem {
  id: string;
  question: string;
  answer: string;
  category: FaqCategory;
  displayOrder: number;
  isPublished: boolean;
  updatedAt: string;
}

const LOCAL_STORAGE_FAQ_KEY = "sombs_client_app_faq_v1";

const FAQ_CATEGORY_LABELS: Record<FaqCategory, string> = {
  orders: "الطلبات والتوصيل",
  payment: "الدفع والمحفظة",
  coupons: "الكوبونات والعروض",
  account: "الحساب والدعم الفني",
};

const INITIAL_FAQS: ClientFaqItem[] = [
  {
    id: "faq_1",
    question: "كم يستغرق توصيل الطلب عادةً؟",
    answer:
      "يستغرق توصيل الطلبات غالباً ما بين 25 إلى 45 دقيقة حسب بُعد المطعم وحالة الازدحام المروري، ويمكنك تتبع موقع الكابتن لحظة بلحظة عبر الخريطة داخل التطبيق.",
    category: "orders",
    displayOrder: 1,
    isPublished: true,
    updatedAt: "2026-11-16T10:00:00.000Z",
  },
  {
    id: "faq_2",
    question: "ما هي طرق الدفع المتاحة في تطبيق سمبس؟",
    answer:
      "نوفر لك الدفع نقداً عند الاستلام (كاش)، أو الدفع الإلكتروني السريع عبر خدمة سداد ورصيد المحفظة داخل التطبيق.",
    category: "payment",
    displayOrder: 2,
    isPublished: true,
    updatedAt: "2026-11-16T10:05:00.000Z",
  },
  {
    id: "faq_3",
    question: "كيف يمكنني استخدام كوبون الخصم على طلبي؟",
    answer:
      "بعد إضافة الوجبات إلى سلة المشتريات والانتقال إلى صفحة إتمام الطلب، أدخل رمز الكوبون في خانة (كود الخصم) ثم اضغط تطبيق ليتم خصم النسبة فوراً.",
    category: "coupons",
    displayOrder: 3,
    isPublished: true,
    updatedAt: "2026-11-15T14:30:00.000Z",
  },
  {
    id: "faq_4",
    question: "هل يمكنني إلغاء الطلب بعد تأكيده؟",
    answer:
      "يمكنك إلغاء الطلب مجاناً قبل أن يبدأ المطعم في تحضيره. في حال بدأ التحضير، يرجى التواصل مع الدعم الفني المباشر عبر التطبيق للمساعدة.",
    category: "orders",
    displayOrder: 4,
    isPublished: true,
    updatedAt: "2026-11-15T12:15:00.000Z",
  },
  {
    id: "faq_5",
    question: "كيف أغير رقم هاتفي أو عنوان التوصيل المحفوظ؟",
    answer:
      "انتقل إلى تبويب (حسابي) ثم اختر (العناوين المحفوظة) لإضافة أو تعديل موقعك على الخريطة، أو اختر (تعديل الملف الشخصي) لتحديث بياناتك.",
    category: "account",
    displayOrder: 5,
    isPublished: false,
    updatedAt: "2026-11-14T09:20:00.000Z",
  },
];

export const ClientFaqPage: React.FC = () => {
  const [faqs, setFaqs] = useState<ClientFaqItem[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_FAQ_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return INITIAL_FAQS;
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  // Modal states
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingFaq, setEditingFaq] = useState<ClientFaqItem | null>(null);
  const [formQuestion, setFormQuestion] = useState("");
  const [formAnswer, setFormAnswer] = useState("");
  const [formCategory, setFormCategory] = useState<FaqCategory>("orders");
  const [formOrder, setFormOrder] = useState<number>(1);
  const [formPublished, setFormPublished] = useState<boolean>(true);

  const [viewingFaq, setViewingFaq] = useState<ClientFaqItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClientFaqItem | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [expandedPreviewId, setExpandedPreviewId] = useState<string | null>(null);

  const saveFaqs = (next: ClientFaqItem[]) => {
    const sorted = [...next].sort((a, b) => a.displayOrder - b.displayOrder);
    setFaqs(sorted);
    localStorage.setItem(LOCAL_STORAGE_FAQ_KEY, JSON.stringify(sorted));
  };

  const publishedFaqs = useMemo(
    () => faqs.filter((f) => f.isPublished).sort((a, b) => a.displayOrder - b.displayOrder),
    [faqs]
  );

  const filteredFaqs = useMemo(() => {
    return faqs.filter((item) => {
      if (categoryFilter === "published" && !item.isPublished) return false;
      if (categoryFilter === "draft" && item.isPublished) return false;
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
    setFormOrder(faqs.length + 1);
    setFormPublished(true);
    setIsEditorOpen(true);
  };

  const handleOpenEdit = (item: ClientFaqItem) => {
    setEditingFaq(item);
    setFormQuestion(item.question);
    setFormAnswer(item.answer);
    setFormCategory(item.category);
    setFormOrder(item.displayOrder);
    setFormPublished(item.isPublished);
    setIsEditorOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formQuestion.trim() || !formAnswer.trim()) {
      toast.error("يرجى كتابة نص السؤال والإجابة.");
      return;
    }

    const now = new Date().toISOString();
    if (editingFaq) {
      const next = faqs.map((f) =>
        f.id === editingFaq.id
          ? {
              ...f,
              question: formQuestion.trim(),
              answer: formAnswer.trim(),
              category: formCategory,
              displayOrder: Number(formOrder) || 1,
              isPublished: formPublished,
              updatedAt: now,
            }
          : f
      );
      saveFaqs(next);
      toast.success("تم تحديث السؤال الشائع وحفظه لتطبيق العملاء.");
    } else {
      const newFaq: ClientFaqItem = {
        id: `faq_${Date.now()}`,
        question: formQuestion.trim(),
        answer: formAnswer.trim(),
        category: formCategory,
        displayOrder: Number(formOrder) || faqs.length + 1,
        isPublished: formPublished,
        updatedAt: now,
      };
      saveFaqs([...faqs, newFaq]);
      toast.success("تمت إضافة السؤال الشائع الجديد بنجاح.");
    }
    setIsEditorOpen(false);
  };

  const handleTogglePublished = (item: ClientFaqItem) => {
    const next = faqs.map((f) =>
      f.id === item.id
        ? { ...f, isPublished: !f.isPublished, updatedAt: new Date().toISOString() }
        : f
    );
    saveFaqs(next);
    toast.info(
      item.isPublished
        ? "تم إخفاء السؤال مؤقتاً من تطبيق العملاء."
        : "تم نشر السؤال ليظهر للعملاء في التطبيق."
    );
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    saveFaqs(faqs.filter((f) => f.id !== deleteTarget.id));
    toast.success("تم حذف السؤال بنجاح.");
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="الأسئلة الشائعة لتطبيق العملاء (Client App FAQ)"
        subtitle="إضافة وتعديل وترتيب الأسئلة والأجوبة التي تظهر للزبائن داخل شاشة المساعدة والأسئلة الشائعة في تطبيق العملاء."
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
            <Button onClick={handleOpenAdd} size="sm" className="gap-1.5 shadow-xs text-xs">
              <Plus className="w-4 h-4" />
              <span>إضافة سؤال جديد</span>
            </Button>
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
            className="ps-9 text-xs bg-white dark:bg-card border-border shadow-2xs"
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
      <Card className="border shadow-xs overflow-hidden bg-white dark:bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-muted/40 border-b text-muted-foreground">
              <tr>
                <th className="py-3 px-4 text-center font-medium w-16">الترتيب</th>
                <th className="py-3 px-4 text-start font-medium">السؤال والإجابة</th>
                <th className="py-3 px-4 text-start font-medium">التصنيف</th>
                <th className="py-3 px-4 text-center font-medium">حالة النشر بالتطبيق</th>
                <th className="py-3 px-4 text-start font-medium">آخر تحديث</th>
                <th className="py-3 px-4 text-end font-medium">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filteredFaqs.map((item) => (
                <tr key={item.id} className="hover:bg-muted/20 transition-colors">
                  <td className="py-3.5 px-4 text-center font-mono font-bold text-muted-foreground">
                    #{item.displayOrder}
                  </td>
                  <td className="py-3.5 px-4 max-w-md">
                    <p className="font-semibold text-foreground">{item.question}</p>
                    <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                      {item.answer}
                    </p>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-muted text-foreground border border-border">
                      {FAQ_CATEGORY_LABELS[item.category]}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <div className="inline-flex items-center gap-2 justify-center">
                      <Switch
                        checked={item.isPublished}
                        onCheckedChange={() => handleTogglePublished(item)}
                      />
                      <span
                        className={`text-[11px] font-medium ${
                          item.isPublished
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-muted-foreground"
                        }`}
                      >
                        {item.isPublished ? "منشور" : "مخفي"}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-muted-foreground font-mono text-[11px] whitespace-nowrap">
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
                        className="h-8 w-8 text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredFaqs.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-muted-foreground text-xs">
                    لا توجد أسئلة شائعة مطابقة للبحث الحالي.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add / Edit FAQ Dialog */}
      <Dialog open={isEditorOpen} onOpenChange={setIsEditorOpen}>
        <DialogContent className="max-w-lg bg-white dark:bg-[#0f172a]">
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
                  min={1}
                  value={formOrder}
                  onChange={(e) => setFormOrder(parseInt(e.target.value, 10) || 1)}
                  className="font-mono text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/20">
              <div>
                <p className="font-semibold text-foreground">نشر في تطبيق العملاء</p>
                <p className="text-[11px] text-muted-foreground">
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
              <Button type="submit" size="sm">
                {editingFaq ? "حفظ التغييرات" : "إضافة السؤال"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Single FAQ View Dialog */}
      <Dialog open={Boolean(viewingFaq)} onOpenChange={(o) => !o && setViewingFaq(null)}>
        <DialogContent className="max-w-md bg-white dark:bg-[#0f172a]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">{viewingFaq?.question}</DialogTitle>
            <DialogDescription className="text-xs">
              {viewingFaq ? FAQ_CATEGORY_LABELS[viewingFaq.category] : ""}
            </DialogDescription>
          </DialogHeader>
          {viewingFaq && (
            <div className="space-y-3 text-xs">
              <div className="p-4 rounded-xl bg-muted/40 border border-border leading-relaxed text-foreground">
                {viewingFaq.answer}
              </div>
              <div className="flex items-center justify-between text-muted-foreground text-[11px]">
                <span>الترتيب: #{viewingFaq.displayOrder}</span>
                <span>{viewingFaq.isPublished ? "منشور بالتطبيق" : "مسودة مخفية"}</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Mobile Client App Live Preview Dialog */}
      <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
        <DialogContent className="max-w-md bg-white dark:bg-[#0f172a]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-primary" />
              <span>معاينة شاشة الأسئلة الشائعة في تطبيق العملاء</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              هكذا تظهر الأسئلة المنشورة ({publishedFaqs.length}) للعملاء على هواتفهم.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-2xl border border-border bg-slate-50 dark:bg-slate-900/50 p-4 space-y-2.5 max-h-[55vh] overflow-y-auto">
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
                    className="rounded-xl bg-white dark:bg-card border border-border overflow-hidden shadow-2xs"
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
                      <div className="px-3.5 pb-3.5 pt-1 text-[11px] text-muted-foreground leading-relaxed border-t border-border/50">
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
      />
    </div>
  );
};
