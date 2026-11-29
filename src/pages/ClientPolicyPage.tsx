import React, { useState } from "react";
import {
  FileText,
  Save,
  Plus,
  Trash2,
  Smartphone,
  ShieldCheck,
  Pencil,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { ConfirmDialog } from "../components/shared/ConfirmDialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Switch } from "../components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { formatDate } from "../lib/utils";
import { useAuthStore } from "../store/authStore";
import { toast } from "sonner";

export type PolicyDocType = "privacy" | "terms" | "refund";

export interface PolicySection {
  id: string;
  heading: string;
  content: string;
  isActive: boolean;
}

export interface PolicyDocument {
  type: PolicyDocType;
  title: string;
  subtitle: string;
  version: string;
  updatedAt: string;
  updatedBy: string;
  sections: PolicySection[];
}

const LOCAL_STORAGE_POLICIES_KEY = "sombs_client_app_policies_v1";

const INITIAL_POLICIES: Record<PolicyDocType, PolicyDocument> = {
  privacy: {
    type: "privacy",
    title: "سياسة الخصوصية وحماية البيانات",
    subtitle:
      "توضح هذه السياسة كيفية جمع واستخدام وحماية بيانات العملاء عند استخدام تطبيق سمبس لطلب وتوصيل الطعام.",
    version: "v2.4",
    updatedAt: "2026-11-16T12:00:00.000Z",
    updatedBy: "إدارة منصة سمبس",
    sections: [
      {
        id: "priv_1",
        heading: "1. البيانات التي نقوم بجمعها",
        content:
          "نقوم بجمع البيانات الضرورية لإتمام طلباتك بنجاح مثل: الاسم الكامل، رقم الهاتف للتحقق والتواصل مع كابتن التوصيل، وعناوين التوصيل المحفوظة.",
        isActive: true,
      },
      {
        id: "priv_2",
        heading: "2. استخدام الموقع الجغرافي (GPS)",
        content:
          "نستخدم موقعك الجغرافي أثناء فتح التطبيق لعرض المطاعم القريبة منك وتحديد نقطة التوصيل بدقة للكابتن، ولا يتم تتبع موقعك في الخلفية بعد إتمام التوصيل.",
        isActive: true,
      },
      {
        id: "priv_3",
        heading: "3. أمان بيانات الدفع والمحفظة",
        content:
          "تتم معالجة كافة المعاملات الإلكترونية عبر بوابات دفع مشفرة ومعتمدة، ولا تقوم المنصة بتخزين بيانات البطاقات البنكية الحساسة على خوادمها.",
        isActive: true,
      },
      {
        id: "priv_4",
        heading: "4. حقوق العميل وتعديل أو حذف الحساب",
        content:
          "يحق لك في أي وقت تعديل بياناتك الشخصية أو طلب حذف حسابك نهائياً عبر التواصل مع فريق الدعم الفني أو من خلال إعدادات الحساب في التطبيق.",
        isActive: true,
      },
    ],
  },
  terms: {
    type: "terms",
    title: "شروط وأحكام استخدام تطبيق العملاء",
    subtitle:
      "باستخدامك لتطبيق سمبس وإجراء أي طلب، فإنك توافق على الشروط المنظمة لعملية الطلب والتوصيل.",
    version: "v2.1",
    updatedAt: "2026-11-15T15:30:00.000Z",
    updatedBy: "إدارة منصة سمبس",
    sections: [
      {
        id: "term_1",
        heading: "1. تأكيد الطلبات والأسعار",
        content:
          "تُعرض كافة الأسعار بالليرة السورية شاملةً الضرائب المطبقة، ويُعد الطلب مؤكداً فور موافقة المطعم عليه وبدء التجهيز.",
        isActive: true,
      },
      {
        id: "term_2",
        heading: "2. مسؤولية التوصيل والاستلام",
        content:
          "يلتزم العميل بتوفير عنوان واضح ورقم هاتف متاح للرد عند وصول كابتن التوصيل لضمان تسليم الوجبة ساخنة وفي الموعد المحدد.",
        isActive: true,
      },
    ],
  },
  refund: {
    type: "refund",
    title: "سياسة الإلغاء واسترجاع المبالغ",
    subtitle:
      "ضوابط إلغاء الطلبات وإعادة المبالغ المدفوعة إلكترونياً أو عبر المحفظة.",
    version: "v1.8",
    updatedAt: "2026-11-14T11:00:00.000Z",
    updatedBy: "إدارة منصة سمبس",
    sections: [
      {
        id: "ref_1",
        heading: "1. الإلغاء قبل بدء التحضير",
        content:
          "يمكن إلغاء الطلب مجاناً بالكامل قبل قبول المطعم للطلب أو بدء الطهي، ويُعاد المبلغ المدفوع إلكترونياً إلى محفظتك فوراً.",
        isActive: true,
      },
      {
        id: "ref_2",
        heading: "2. الطلبات الناقصة أو غير المطابقة",
        content:
          "في حال وصول طلب ناقص أو مختلف عن الفاتورة، يعوض فريق الدعم الفني العميل بقيمة الصنف المتأثر في المحفظة بعد التحقق من الفاتورة.",
        isActive: true,
      },
    ],
  },
};

const POLICY_TAB_LABELS: Record<PolicyDocType, string> = {
  privacy: "سياسة الخصوصية",
  terms: "الشروط والأحكام",
  refund: "الإلغاء والاسترجاع",
};

export const ClientPolicyPage: React.FC = () => {
  const { user: currentAdmin } = useAuthStore();
  const [policies, setPolicies] = useState<Record<PolicyDocType, PolicyDocument>>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_POLICIES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.privacy && parsed.terms && parsed.refund) {
          return parsed;
        }
      }
    } catch {
      // fallback
    }
    return INITIAL_POLICIES;
  });

  const [selectedDocType, setSelectedDocType] = useState<PolicyDocType>("privacy");
  const [draftDoc, setDraftDoc] = useState<PolicyDocument>(policies.privacy);
  const [viewMode, setViewMode] = useState<"editor" | "preview">("editor");
  const [deleteSectionId, setDeleteSectionId] = useState<string | null>(null);

  const handleSelectPolicyType = (type: PolicyDocType) => {
    setSelectedDocType(type);
    setDraftDoc(policies[type]);
  };

  const handleAddSection = () => {
    const nextIndex = draftDoc.sections.length + 1;
    const newSec: PolicySection = {
      id: `sec_${Date.now()}`,
      heading: `${nextIndex}. بند جديد`,
      content: "",
      isActive: true,
    };
    setDraftDoc({
      ...draftDoc,
      sections: [...draftDoc.sections, newSec],
    });
  };

  const handleUpdateSection = (
    sectionId: string,
    updates: Partial<PolicySection>
  ) => {
    setDraftDoc({
      ...draftDoc,
      sections: draftDoc.sections.map((s) =>
        s.id === sectionId ? { ...s, ...updates } : s
      ),
    });
  };

  const handleMoveSection = (index: number, direction: "up" | "down") => {
    const next = [...draftDoc.sections];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= next.length) return;
    [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
    setDraftDoc({ ...draftDoc, sections: next });
  };

  const handleConfirmDeleteSection = () => {
    if (!deleteSectionId) return;
    setDraftDoc({
      ...draftDoc,
      sections: draftDoc.sections.filter((s) => s.id !== deleteSectionId),
    });
    setDeleteSectionId(null);
    toast.info("تم حذف البند من المسودة. لا تنسَ الضغط على حفظ ونشر لتحديث التطبيق.");
  };

  const handleSaveAndPublish = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!draftDoc.title.trim()) {
      toast.error("يرجى إدخال عنوان صفحة السياسة.");
      return;
    }

    const emptySections = draftDoc.sections.filter(
      (s) => !s.heading.trim() || !s.content.trim()
    );
    if (emptySections.length > 0) {
      toast.error("يرجى تعبئة العنوان والنص لجميع البنود المضافة أو حذف البنود الفارغة.");
      return;
    }

    const updatedDoc: PolicyDocument = {
      ...draftDoc,
      updatedAt: new Date().toISOString(),
      updatedBy: currentAdmin?.fullName || "إدارة النظام",
    };

    const nextPolicies = {
      ...policies,
      [selectedDocType]: updatedDoc,
    };

    setPolicies(nextPolicies);
    setDraftDoc(updatedDoc);
    localStorage.setItem(LOCAL_STORAGE_POLICIES_KEY, JSON.stringify(nextPolicies));
    toast.success(`تم حفظ ونشر "${updatedDoc.title}" على تطبيق العملاء بنجاح.`);
  };

  const activeSectionsCount = draftDoc.sections.filter((s) => s.isActive).length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="إدارة سياسة تطبيق العملاء (Client App Policy)"
        subtitle="تعديل وتحديث صفحات سياسة الخصوصية، الشروط والأحكام، وسياسة الاسترجاع التي تظهر للعملاء داخل التطبيق."
        actions={
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground font-mono hidden sm:inline">
              آخر نشر: {formatDate(policies[selectedDocType].updatedAt)}
            </span>
            <Button
              onClick={() => handleSaveAndPublish()}
              size="sm"
              className="gap-1.5 shadow-xs text-xs"
            >
              <Save className="w-4 h-4" />
              <span>حفظ ونشر على التطبيق</span>
            </Button>
          </div>
        }
      />

      {/* Document Selector + Editor/Preview Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Document Selector */}
        <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-border bg-muted/30 w-fit">
          {(Object.keys(POLICY_TAB_LABELS) as PolicyDocType[]).map((docType) => {
            const isSelected = selectedDocType === docType;
            return (
              <button
                key={docType}
                type="button"
                onClick={() => handleSelectPolicyType(docType)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  isSelected
                    ? "bg-orange-500 text-white font-semibold shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                }`}
              >
                {POLICY_TAB_LABELS[docType]}
              </button>
            );
          })}
        </div>

        {/* Editor vs Mobile Preview Tabs */}
        <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as "editor" | "preview")}>
          <TabsList className="bg-muted/60 border border-border">
            <TabsTrigger value="editor" className="text-xs gap-1.5 cursor-pointer">
              <Pencil className="w-3.5 h-3.5" />
              <span>تحرير البنود</span>
            </TabsTrigger>
            <TabsTrigger value="preview" className="text-xs gap-1.5 cursor-pointer">
              <Smartphone className="w-3.5 h-3.5" />
              <span>معاينة شاشة التطبيق ({activeSectionsCount})</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {viewMode === "editor" ? (
        <form onSubmit={handleSaveAndPublish} className="space-y-6">
          {/* Document Header Card */}
          <Card className="border shadow-xs bg-white dark:bg-card">
            <CardHeader className="pb-3 border-b border-border/60">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary" />
                  <div>
                    <CardTitle className="text-sm font-bold">
                      ترويسة الصفحة وإصدار الوثيقة
                    </CardTitle>
                    <CardDescription className="text-xs">
                      العنوان والنبذة التوضيحية الظاهرة في أعلى صفحة السياسة بالهاتف
                    </CardDescription>
                  </div>
                </div>
                <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800">
                  {draftDoc.version} · {activeSectionsCount} بنود منشورة
                </span>
              </div>
            </CardHeader>

            <CardContent className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="sm:col-span-3 space-y-1.5">
                  <Label className="text-xs">عنوان صفحة السياسة *</Label>
                  <Input
                    value={draftDoc.title}
                    onChange={(e) =>
                      setDraftDoc({ ...draftDoc, title: e.target.value })
                    }
                    className="text-xs"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">رقم الإصدار</Label>
                  <Input
                    value={draftDoc.version}
                    onChange={(e) =>
                      setDraftDoc({ ...draftDoc, version: e.target.value })
                    }
                    className="font-mono text-xs"
                    placeholder="v2.4"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">المقدمة التوضيحية</Label>
                <Textarea
                  value={draftDoc.subtitle}
                  onChange={(e) =>
                    setDraftDoc({ ...draftDoc, subtitle: e.target.value })
                  }
                  rows={2}
                  className="text-xs"
                />
              </div>
            </CardContent>
          </Card>

          {/* Policy Sections List */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  بنود وفقرات السياسة ({draftDoc.sections.length})
                </h3>
                <p className="text-xs text-muted-foreground">
                  يمكنك تعديل نص كل بند أو إعادة ترتيبه أو إخفائه مؤقتاً من التطبيق
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddSection}
                className="gap-1.5 text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة بند جديد</span>
              </Button>
            </div>

            {draftDoc.sections.map((section, idx) => (
              <Card
                key={section.id}
                className={`border shadow-xs transition-opacity bg-white dark:bg-card ${
                  section.isActive ? "" : "opacity-65"
                }`}
              >
                <CardContent className="p-4 sm:p-5 space-y-3 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-border/50">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[11px] px-2 py-0.5 rounded bg-muted text-muted-foreground">
                        بند #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="iconSm"
                          disabled={idx === 0}
                          onClick={() => handleMoveSection(idx, "up")}
                          title="تحريك للأعلى"
                          className="h-7 w-7 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="iconSm"
                          disabled={idx === draftDoc.sections.length - 1}
                          onClick={() => handleMoveSection(idx, "down")}
                          title="تحريك للأسفل"
                          className="h-7 w-7 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1.5">
                        <Switch
                          checked={section.isActive}
                          onCheckedChange={(checked) =>
                            handleUpdateSection(section.id, { isActive: checked })
                          }
                        />
                        <span className="text-[11px] font-medium text-muted-foreground">
                          {section.isActive ? "ظاهر بالتطبيق" : "مخفي"}
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="iconSm"
                        onClick={() => setDeleteSectionId(section.id)}
                        title="حذف البند"
                        className="h-7 w-7 text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">عنوان البند *</Label>
                    <Input
                      value={section.heading}
                      onChange={(e) =>
                        handleUpdateSection(section.id, { heading: e.target.value })
                      }
                      className="font-semibold text-xs"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">المحتوى التفصيلي *</Label>
                    <Textarea
                      value={section.content}
                      onChange={(e) =>
                        handleUpdateSection(section.id, { content: e.target.value })
                      }
                      rows={3}
                      className="text-xs leading-relaxed"
                      required
                    />
                  </div>
                </CardContent>
              </Card>
            ))}

            {draftDoc.sections.length === 0 && (
              <Card className="border border-dashed p-10 text-center text-xs text-muted-foreground">
                لا توجد بنود في هذه الوثيقة حالياً. اضغط على "إضافة بند جديد" للبدء.
              </Card>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDraftDoc(policies[selectedDocType])}
              className="text-xs"
            >
              تراجع عن التغييرات غير المحفوظة
            </Button>
            <Button type="submit" size="sm" className="gap-1.5 text-xs">
              <CheckCircle2 className="w-4 h-4" />
              <span>حفظ ونشر على تطبيق العملاء</span>
            </Button>
          </div>
        </form>
      ) : (
        /* Live Client App Preview */
        <div className="flex justify-center py-2">
          <Card className="w-full max-w-md border-2 border-border shadow-xl rounded-3xl overflow-hidden bg-white dark:bg-card">
            <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-orange-400" />
                <span className="text-xs font-bold">معاينة تطبيق العملاء - سمبس</span>
              </div>
              <span className="text-[10px] font-mono bg-white/10 px-2 py-0.5 rounded-full">
                {draftDoc.version}
              </span>
            </div>

            <CardContent className="p-5 space-y-5 max-h-[65vh] overflow-y-auto text-xs">
              <div className="space-y-1.5 border-b border-border pb-4">
                <h2 className="text-base font-bold text-foreground">
                  {draftDoc.title}
                </h2>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {draftDoc.subtitle}
                </p>
                <p className="text-[10px] text-muted-foreground font-mono pt-1">
                  آخر تحديث: {formatDate(draftDoc.updatedAt)}
                </p>
              </div>

              <div className="space-y-4">
                {draftDoc.sections
                  .filter((s) => s.isActive)
                  .map((sec) => (
                    <div key={sec.id} className="space-y-1">
                      <h4 className="font-bold text-foreground text-xs">
                        {sec.heading}
                      </h4>
                      <p className="text-[11px] text-muted-foreground leading-relaxed">
                        {sec.content}
                      </p>
                    </div>
                  ))}

                {activeSectionsCount === 0 && (
                  <p className="text-center text-muted-foreground py-8">
                    لا توجد بنود نشطة لعرضها في المعاينة.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Delete Section Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteSectionId)}
        onClose={() => setDeleteSectionId(null)}
        onConfirm={handleConfirmDeleteSection}
        title="حذف بند السياسة"
        description="هل أنت متأكد من إزالة هذا البند من الوثيقة؟"
        confirmLabel="نعم، حذف"
        variant="destructive"
      />
    </div>
  );
};
