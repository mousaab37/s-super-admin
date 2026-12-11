import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, RefreshCw, Save, Share2, Ticket, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import {
  EMAIL_PATTERN,
  HTTPS_PATTERN,
  PHONE_PATTERN,
  SOCIAL_PLATFORMS,
  SOCIAL_PLATFORM_LABELS,
  URL_PATTERN,
  contactErrorMessage,
  getContactSettings,
  updateContactSettings,
  type ContactChanges,
  type ContactSettings,
  type SocialLink,
} from "../api/contactSettingsApi";
import {
  APP_SECTIONS,
  ContactInfoFields,
  INFO_FIELDS,
  JOIN_FIELDS,
  SUPPORT_FIELDS,
  SectionTitle,
  SupportContactFields,
  UrlField,
} from "./ContactFields";
import { describeChanges, toForm, toValues, type FormState, type Values } from "./contactForm";

interface Props {
  canEdit: boolean;
  userId: string | null;
  onDirtyChange?: (dirty: boolean) => void;
}

const linkLabel = (l: SocialLink) =>
  `${l.platform ? SOCIAL_PLATFORM_LABELS[l.platform] : "—"}: ${l.url}`;

export const ContactSettingsTab: React.FC<Props> = ({ canEdit, userId, onDirtyChange }) => {
  const [saved, setSaved] = useState<ContactSettings | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    const { data, error } = await getContactSettings();
    if (error) {
      setLoadError(true);
    } else {
      setSaved(data);
      setForm(toForm(data));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const getChanges = (): ContactChanges => {
    const changes: ContactChanges = {};
    if (!saved || !form) return changes;
    const values = toValues(form);
    for (const key of Object.keys(values) as (keyof Values)[]) {
      if (JSON.stringify(values[key]) !== JSON.stringify(saved[key])) {
        (changes as Record<string, unknown>)[key] = values[key];
      }
    }
    return changes;
  };

  const changes = getChanges();
  const dirty = Object.keys(changes).length > 0;
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const disabled = !canEdit || loading || isSaving;

  const validate = (): string | null => {
    if (!form) return "لا بيانات";
    const v = toValues(form);
    for (const { field, label } of INFO_FIELDS) {
      const { phone, email } = v[field];
      if (phone && !PHONE_PATTERN.test(phone)) {
        return `رقم ${label} يجب أن يكون بصيغة +963 ثم 8 إلى 9 أرقام`;
      }
      if (email && !EMAIL_PATTERN.test(email)) return `صيغة بريد ${label} غير صحيحة`;
    }
    for (const { field, label } of SUPPORT_FIELDS) {
      const sc = v[field];
      if (!sc) continue;
      if (sc.type === "form") {
        if (!HTTPS_PATTERN.test(sc.value)) return `رابط زر الدعم (${label}) يجب أن يبدأ بـ https://`;
      } else if (!PHONE_PATTERN.test(sc.value)) {
        return `رقم زر الدعم (${label}) يجب أن يكون بصيغة +963 ثم 8 إلى 9 أرقام`;
      }
    }
    for (const { field, label } of JOIN_FIELDS) {
      const url = v[field];
      if (url && !HTTPS_PATTERN.test(url)) return `رابط «${label}» يجب أن يبدأ بـ https://`;
    }
    for (const l of form.links) {
      if (!l.platform) return "اختر المنصة لكل رابط";
      if (!URL_PATTERN.test(l.url.trim())) return "كل رابط يجب أن يبدأ بـ http:// أو https://";
    }
    return null;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) {
      toast.error("ليست لديك صلاحية لهذه العملية.");
      return;
    }
    const err = validate();
    if (err) {
      toast.error(err);
      return;
    }
    if (!dirty) {
      toast.info("لا توجد تغييرات");
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    setIsSaving(true);
    try {
      const failed = await updateContactSettings(changes, userId);
      if (failed.length === 0) {
        toast.success("تم حفظ بيانات التواصل");
      } else {
        toast.error(contactErrorMessage(failed[0].error));
      }
      setConfirmOpen(false);
      await load();
    } finally {
      setIsSaving(false);
    }
  };

  const setGroup = <K extends "info" | "support" | "join">(group: K, field: keyof FormState[K], v: unknown) =>
    setForm((f) => (f ? { ...f, [group]: { ...f[group], [field]: v } } : f));
  const setLink = (i: number, patch: Partial<SocialLink>) =>
    setForm((f) =>
      f ? { ...f, links: f.links.map((l, j) => (j === i ? { ...l, ...patch } : l)) } : f
    );

  if (loadError) {
    return (
      <Card className="border border-destructive/30 bg-destructive/5">
        <CardContent className="py-6 flex items-center justify-between gap-3 text-sm text-destructive">
          <span>تعذّر تحميل بيانات التواصل.</span>
          <Button type="button" variant="outline" size="sm" onClick={load} className="gap-1.5">
            <RefreshCw className="w-4 h-4" />
            <span>إعادة المحاولة</span>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!form) {
    return (
      <div className="py-12 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>جارٍ التحميل...</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {APP_SECTIONS.map((app) => {
        const Icon = app.icon;
        return (
          <Card key={app.id} className="border">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <CardTitle className="text-base font-semibold">{app.title}</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <SectionTitle title="رقم وبريد التواصل" description="يظهران في شاشة «تواصل معنا» داخل التطبيق." />
                <ContactInfoFields
                  value={form.info[app.info]}
                  disabled={disabled}
                  onChange={(v) => setGroup("info", app.info, v)}
                />
              </div>

              {!app.support && (
                <div className="border-t pt-5">
                  <p className="flex items-start gap-2 rounded-lg bg-muted/40 p-3 text-sm text-muted-foreground">
                    <Ticket className="w-4 h-4 mt-0.5 shrink-0 text-primary" />
                    <span>
                      الزبون يتواصل مع الدعم عبر نموذج داخل التطبيق، ويصل كتذكرة إلى{" "}
                      <Link to="/support" className="font-medium text-primary hover:underline">
                        الدعم والتذاكر
                      </Link>
                      .
                    </span>
                  </p>
                </div>
              )}

              {app.support && (
                <div className="space-y-3 border-t pt-5">
                  <SectionTitle
                    title="زر «تواصل مع الدعم»"
                    description="اختر ما يحدث عندما يضغط المستخدم على الزر."
                  />
                  <SupportContactFields
                    value={form.support[app.support]}
                    disabled={disabled}
                    onChange={(v) => setGroup("support", app.support!, v)}
                  />
                </div>
              )}

              {app.join && (
                <div className="space-y-3 border-t pt-5">
                  <SectionTitle
                    title="روابط الانضمام"
                    description="أزرار في تطبيق الزبون تفتح نموذج التسجيل. اترك الرابط فارغاً لإخفاء الزر."
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    {JOIN_FIELDS.map(({ field, label }) => (
                      <UrlField
                        key={field}
                        label={label}
                        value={form.join[field]}
                        disabled={disabled}
                        onChange={(v) => setGroup("join", field, v)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      <Card className="border">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">روابط السوشيال</CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                تظهر في التطبيقات الثلاثة.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {form.links.length === 0 && <p className="text-sm text-muted-foreground">لا توجد روابط بعد.</p>}
          {form.links.map((l, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[12rem_1fr_auto] sm:items-center">
              <Select
                value={l.platform || undefined}
                onValueChange={(v) => setLink(i, { platform: v as SocialLink["platform"] })}
                disabled={disabled}
              >
                <SelectTrigger className="h-10 text-sm" aria-label="المنصة">
                  <SelectValue placeholder="اختر المنصة" />
                </SelectTrigger>
                <SelectContent>
                  {SOCIAL_PLATFORMS.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                dir="ltr"
                aria-label="الرابط"
                disabled={disabled}
                value={l.url}
                placeholder="https://"
                onChange={(e) => setLink(i, { url: e.target.value })}
                className="font-mono text-sm text-right h-10"
              />
              {canEdit && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={disabled}
                  aria-label="حذف الرابط"
                  onClick={() => setForm({ ...form, links: form.links.filter((_, j) => j !== i) })}
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              )}
            </div>
          ))}
          {canEdit && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              className="gap-1.5"
              onClick={() => setForm({ ...form, links: [...form.links, { platform: "", url: "https://" }] })}
            >
              <Plus className="w-4 h-4" />
              <span>إضافة رابط</span>
            </Button>
          )}
        </CardContent>
      </Card>

      {canEdit && (
        <div className="sticky bottom-0 z-10 -mx-1 px-1 py-3 bg-background/95 backdrop-blur border-t flex items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground">
            {dirty ? "لديك تغييرات غير محفوظة" : "لا توجد تغييرات"}
          </span>
          <Button type="submit" className="gap-1.5" disabled={disabled || !dirty}>
            <Save className="w-4 h-4" />
            <span>حفظ التغييرات</span>
          </Button>
        </div>
      )}

      <Dialog open={confirmOpen} onOpenChange={(o) => !isSaving && setConfirmOpen(o)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">تأكيد تعديل «التواصل والروابط»</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              ستظهر هذه التغييرات في تطبيقات الزبون والمطعم والسائق.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 pt-2 text-xs">
            {saved &&
              describeChanges(saved, changes).map((line) => (
                <p key={line} className="p-2 rounded-lg border bg-muted/20 break-all">
                  {line}
                </p>
              ))}
            {"socialLinks" in changes && saved && (
              <div className="p-2 rounded-lg border bg-muted/20 space-y-1">
                <p className="text-muted-foreground">روابط التواصل</p>
                <p className="font-semibold">قبل:</p>
                {saved.socialLinks.length === 0 ? (
                  <p>—</p>
                ) : (
                  saved.socialLinks.map((l, i) => (
                    <p key={i} className="font-mono break-all" dir="ltr">
                      {linkLabel(l)}
                    </p>
                  ))
                )}
                <p className="font-semibold pt-1">بعد:</p>
                {(changes.socialLinks ?? []).length === 0 ? (
                  <p>—</p>
                ) : (
                  (changes.socialLinks ?? []).map((l, i) => (
                    <p key={i} className="font-mono break-all" dir="ltr">
                      {linkLabel(l)}
                    </p>
                  ))
                )}
              </div>
            )}
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirmOpen(false)}
                disabled={isSaving}
              >
                إلغاء
              </Button>
              <Button type="button" size="sm" onClick={handleConfirm} disabled={isSaving}>
                {isSaving ? "جارٍ الحفظ..." : "حفظ"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </form>
  );
};
