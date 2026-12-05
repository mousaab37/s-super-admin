import React, { useState } from "react";
import { Loader2, Save, Smartphone, Store, Bike } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "../components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Badge } from "../components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { formatDate } from "../lib/utils";
import { useAuthStore } from "../store/authStore";
import { hasPermission } from "../lib/roles";
import { usePolicies, POLICIES_KEY } from "../features/appContent/hooks/useAppContent";
import { updatePolicy, type AppPolicy, type PolicyApp } from "../features/appContent/api/policiesApi";

const POLICY_TABS: { app: PolicyApp; label: string; icon: React.ReactNode }[] = [
  { app: "customer", label: "تطبيق الزبون", icon: <Smartphone className="w-4 h-4" /> },
  { app: "restaurant", label: "تطبيق المطعم", icon: <Store className="w-4 h-4" /> },
  { app: "driver", label: "تطبيق الكابتن", icon: <Bike className="w-4 h-4" /> },
];

type Draft = { title: string; content: string };

const PolicyEditor: React.FC<{
  policy: AppPolicy;
  canEdit: boolean;
}> = ({ policy, canEdit }) => {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Draft>({ title: policy.title, content: policy.content });
  const [saving, setSaving] = useState(false);

  const dirty = draft.title !== policy.title || draft.content !== policy.content;
  const isEmpty = !policy.content.trim();

  const handleSave = async () => {
    setSaving(true);
    try {
      await updatePolicy(policy.app, draft);
      await queryClient.invalidateQueries({ queryKey: POLICIES_KEY });
      toast.success("تم حفظ سياسة الخصوصية.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر حفظ السياسة");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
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
              placeholder="سياسة الخصوصية"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">النص (افصل الفقرات بسطر فارغ)</Label>
            <Textarea
              value={draft.content}
              disabled={!canEdit}
              onChange={(e) => setDraft((d) => ({ ...d, content: e.target.value }))}
              rows={18}
              className="text-sm leading-relaxed"
            />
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

      <Card className="border">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">معاينة</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border bg-muted/30 p-4 min-h-[200px]">
            <h3 className="text-base font-bold text-foreground mb-3">{draft.title || "—"}</h3>
            {draft.content.trim() ? (
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                {draft.content}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">لا يوجد نص بعد.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export const ClientPolicyPage: React.FC = () => {
  const { user } = useAuthStore();
  const canEdit = hasPermission(user, "settings.edit");
  const { data, isLoading, isError, refetch } = usePolicies();
  const [tab, setTab] = useState<PolicyApp>("customer");

  return (
    <div className="space-y-6">
      <PageHeader title="سياسات الخصوصية" />

      {isLoading && (
        <div className="py-12 text-center text-xs text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin inline-block me-2" />
          جارٍ التحميل...
        </div>
      )}

      {isError && (
        <div className="py-12 text-center text-xs">
          <p className="text-destructive mb-2">تعذّر تحميل السياسات.</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            إعادة المحاولة
          </Button>
        </div>
      )}

      {data && (
        <Tabs value={tab} onValueChange={(v) => setTab(v as PolicyApp)}>
          <TabsList>
            {POLICY_TABS.map((t) => (
              <TabsTrigger key={t.app} value={t.app} className="gap-1.5 text-xs">
                {t.icon}
                <span>{t.label}</span>
              </TabsTrigger>
            ))}
          </TabsList>
          {POLICY_TABS.map((t) => {
            const policy = data.find((p) => p.app === t.app);
            return (
              <TabsContent
                key={t.app}
                value={t.app}
                forceMount
                className="mt-4 data-[state=inactive]:hidden"
              >
                {policy ? (
                  <PolicyEditor
                    key={`${policy.app}-${policy.updatedAt ?? ""}`}
                    policy={policy}
                    canEdit={canEdit}
                  />
                ) : (
                  <p className="text-xs text-muted-foreground py-8 text-center">
                    لا توجد سياسة لهذا التطبيق.
                  </p>
                )}
              </TabsContent>
            );
          })}
        </Tabs>
      )}
    </div>
  );
};
