import React, { Suspense, lazy, useState } from "react";
import { Loader2, Save, Smartphone, Store, Bike } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "../components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Badge } from "../components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { cn, formatDate } from "../lib/utils";
import { useAuthStore } from "../store/authStore";
import { hasPermission } from "../lib/roles";
import { usePolicies, POLICIES_KEY } from "../features/appContent/hooks/useAppContent";
import { updatePolicy, type AppPolicy, type PolicyApp, type PolicyKind } from "../features/appContent/api/policiesApi";

const MarkdownEditor = lazy(() => import("../features/appContent/components/MarkdownEditor"));
const MarkdownPreview = lazy(() => import("../features/appContent/components/MarkdownPreview"));

const APP_TABS: { app: PolicyApp; label: string; icon: React.ReactNode }[] = [
  { app: "customer", label: "تطبيق الزبون", icon: <Smartphone className="w-4 h-4" /> },
  { app: "restaurant", label: "تطبيق المطعم", icon: <Store className="w-4 h-4" /> },
  { app: "driver", label: "تطبيق الكابتن", icon: <Bike className="w-4 h-4" /> },
];

const KIND_META: Record<PolicyKind, { pageTitle: string; saved: string }> = {
  privacy: { pageTitle: "سياسة الخصوصية", saved: "تم حفظ سياسة الخصوصية." },
  terms: { pageTitle: "شروط الاستخدام", saved: "تم حفظ شروط الاستخدام." },
  about: { pageTitle: "عن التطبيق", saved: "تم حفظ صفحة عن التطبيق." },
};

const EditorFallback = () => (
  <div className="py-10 text-center text-xs text-muted-foreground">
    <Loader2 className="w-4 h-4 animate-spin inline-block me-2" />
    جارٍ تحميل المحرّر...
  </div>
);

type Draft = { title: string; content: string };

const DocumentEditor: React.FC<{ policy: AppPolicy; kind: PolicyKind; canEdit: boolean }> = ({
  policy,
  kind,
  canEdit,
}) => {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Draft>({ title: policy.title, content: policy.content });
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<"edit" | "preview">("edit");

  const dirty = draft.title !== policy.title || draft.content !== policy.content;
  const isEmpty = !policy.content.trim();

  const handleSave = async () => {
    setSaving(true);
    try {
      await updatePolicy(policy.app, kind, draft);
      await queryClient.invalidateQueries({ queryKey: POLICIES_KEY });
      toast.success(KIND_META[kind].saved);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر حفظ الوثيقة");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="border">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-sm">المحتوى</CardTitle>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {isEmpty && <Badge variant="outline">لم تُكتب بعد</Badge>}
            {policy.updatedAt && (
              <span>
                آخر تعديل: {formatDate(policy.updatedAt)}
                {policy.updatedByName ? ` · ${policy.updatedByName}` : ""}
              </span>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label className="text-xs">العنوان</Label>
          <Input
            value={draft.title}
            disabled={!canEdit}
            onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
            placeholder={KIND_META[kind].pageTitle}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs">النص</Label>
            <div className="inline-flex rounded-md border border-border p-0.5 text-xs">
              {(["edit", "preview"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={cn(
                    "px-3 py-1 rounded",
                    mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                  )}
                >
                  {m === "edit" ? (canEdit ? "تحرير" : "النص") : "معاينة"}
                </button>
              ))}
            </div>
          </div>
          <Suspense fallback={<EditorFallback />}>
            <div className={cn(mode !== "edit" && "hidden")}>
              <MarkdownEditor
                value={draft.content}
                editable={canEdit}
                onChange={(content) => setDraft((d) => ({ ...d, content }))}
              />
            </div>
            {mode === "preview" && (
              <div className="rounded-lg border border-border bg-muted/30 p-4 min-h-[200px]" dir="rtl">
                <h3 className="text-base font-bold text-foreground mb-3">{draft.title || "—"}</h3>
                {draft.content.trim() ? (
                  <MarkdownPreview value={draft.content} />
                ) : (
                  <p className="text-xs text-muted-foreground">لا يوجد نص بعد.</p>
                )}
              </div>
            )}
          </Suspense>
        </div>

        {canEdit ? (
          <div className="flex justify-end">
            <Button size="sm" onClick={handleSave} disabled={!dirty || saving} className="gap-1.5">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>حفظ</span>
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">للقراءة فقط.</p>
        )}
      </CardContent>
    </Card>
  );
};

export const AppDocumentPage: React.FC<{ kind: PolicyKind }> = ({ kind }) => {
  const { user } = useAuthStore();
  const canEdit = hasPermission(user, "settings.edit");
  const { data, isLoading, isError, refetch } = usePolicies(kind);
  const [tab, setTab] = useState<PolicyApp>("customer");

  return (
    <div className="space-y-6">
      <PageHeader title={KIND_META[kind].pageTitle} />

      {isLoading && (
        <div className="py-12 text-center text-xs text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin inline-block me-2" />
          جارٍ التحميل...
        </div>
      )}

      {isError && (
        <div className="py-12 text-center text-xs">
          <p className="text-destructive mb-2">تعذّر تحميل الوثائق.</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            إعادة المحاولة
          </Button>
        </div>
      )}

      {data && (
        <Tabs value={tab} onValueChange={(v) => setTab(v as PolicyApp)}>
          <TabsList>
            {APP_TABS.map((t) => (
              <TabsTrigger key={t.app} value={t.app} className="gap-1.5 text-xs">
                {t.icon}
                <span>{t.label}</span>
              </TabsTrigger>
            ))}
          </TabsList>
          {APP_TABS.map((t) => {
            const policy = data.find((p) => p.app === t.app);
            return (
              <TabsContent key={t.app} value={t.app} forceMount className="mt-4 data-[state=inactive]:hidden">
                {policy ? (
                  <DocumentEditor
                    key={`${kind}-${policy.app}-${policy.updatedAt ?? ""}`}
                    policy={policy}
                    kind={kind}
                    canEdit={canEdit}
                  />
                ) : (
                  <p className="text-xs text-muted-foreground py-8 text-center">لا توجد وثيقة لهذا التطبيق.</p>
                )}
              </TabsContent>
            );
          })}
        </Tabs>
      )}
    </div>
  );
};
