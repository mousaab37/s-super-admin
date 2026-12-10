import React, { useCallback, useEffect, useState } from "react";
import { Contact, Loader2, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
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
  ContactInfoRow,
  INFO_FIELDS,
  JOIN_FIELDS,
  SUPPORT_FIELDS,
  SupportContactRow,
} from "./ContactFields";
import { describeChanges, toForm, toValues, type FormState, type Values } from "./contactForm";

interface Props {
  canEdit: boolean;
  userId: string | null;
  onDirtyChange: (dirty: boolean) => void;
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
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  const disabled = !canEdit || loading || loadError || !form;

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

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <Card className="border">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <div className="text-primary flex items-center justify-center">
              <Contact className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">التواصل والروابط</CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                رقم وبريد كل تطبيق، وزر «تواصل مع الدعم» للزبون والسائق، وروابط الانضمام في تطبيق
                الزبون، وروابط السوشيال
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6 pt-1 text-xs">
          {loadError && (
            <div className="p-3 rounded-lg border border-destructive/30 bg-destructive/5 text-destructive flex items-center justify-between gap-2">
              <span>تعذّر تحميل بيانات التواصل</span>
              <Button type="button" variant="outline" size="sm" onClick={load} className="gap-1.5 text-xs h-7">
                <RefreshCw className="w-3.5 h-3.5" />
                <span>إعادة المحاولة</span>
              </Button>
            </div>
          )}
          {loading && !form ? (
            <div className="py-8 flex items-center justify-center gap-2 text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جارٍ التحميل...</span>
            </div>
          ) : (
            form && (
              <>
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">رقم وبريد التواصل</Label>
                  {INFO_FIELDS.map(({ field, label }) => (
                    <ContactInfoRow
                      key={field}
                      label={label}
                      value={form.info[field]}
                      disabled={disabled}
                      onChange={(v) => setGroup("info", field, v)}
                    />
                  ))}
                  <p className="text-muted-foreground">الحقل الفارغ يُخفى من التطبيق</p>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-semibold">زر «تواصل مع الدعم»</Label>
                  {SUPPORT_FIELDS.map(({ field, label }) => (
                    <SupportContactRow
                      key={field}
                      label={label}
                      value={form.support[field]}
                      disabled={disabled}
                      onChange={(v) => setGroup("support", field, v)}
                    />
                  ))}
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-semibold">روابط في تطبيق الزبون</Label>
                  {JOIN_FIELDS.map(({ field, label }) => (
                    <div key={field} className="flex flex-col sm:flex-row sm:items-center gap-2 max-w-2xl">
                      <Label className="text-xs sm:w-20 shrink-0">{label}</Label>
                      <Input
                        dir="ltr"
                        aria-label={label}
                        disabled={disabled}
                        value={form.join[field]}
                        placeholder="https://"
                        onChange={(e) => setGroup("join", field, e.target.value)}
                        className="font-mono text-xs"
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-semibold">روابط السوشيال</Label>
                  {form.links.length === 0 && (
                    <p className="text-muted-foreground">لا توجد روابط</p>
                  )}
                  {form.links.map((l, i) => (
                    <div key={i} className="flex flex-col sm:flex-row sm:items-center gap-2 max-w-2xl">
                      <div className="sm:w-48 shrink-0">
                        <Select
                          value={l.platform || undefined}
                          onValueChange={(v) => setLink(i, { platform: v as SocialLink["platform"] })}
                          disabled={disabled}
                        >
                          <SelectTrigger className="text-xs">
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
                      </div>
                      <Input
                        dir="ltr"
                        disabled={disabled}
                        value={l.url}
                        placeholder="https://"
                        onChange={(e) => setLink(i, { url: e.target.value })}
                        className="font-mono text-xs"
                      />
                      {canEdit && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={disabled}
                          aria-label="حذف الرابط"
                          onClick={() =>
                            setForm({ ...form, links: form.links.filter((_, j) => j !== i) })
                          }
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
                      className="gap-1.5 text-xs"
                      onClick={() =>
                        setForm({ ...form, links: [...form.links, { platform: "", url: "https://" }] })
                      }
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة رابط</span>
                    </Button>
                  )}
                </div>
              </>
            )
          )}
        </CardContent>
      </Card>

      {canEdit && (
        <div className="flex justify-end pt-2">
          <Button type="submit" size="sm" className="gap-1.5 text-xs" disabled={disabled}>
            <Save className="w-4 h-4" />
            <span>حفظ إعدادات «التواصل والروابط»</span>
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
