import React, { useCallback, useEffect, useState } from "react";
import { Contact, Loader2, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { toLatinDigits } from "../../../lib/utils";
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

interface Props {
  canEdit: boolean;
  userId: string | null;
  onDirtyChange: (dirty: boolean) => void;
}

interface FormState {
  email: string;
  phones: string[];
  links: SocialLink[];
}

const toForm = (s: ContactSettings): FormState => ({
  email: s.supportEmail ?? "",
  phones: [...s.supportPhones],
  links: s.socialLinks.map((l) => ({ ...l })),
});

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
    const email = form.email.trim() === "" ? null : form.email.trim();
    if (email !== saved.supportEmail) changes.supportEmail = email;
    const phones = form.phones.map((p) => toLatinDigits(p).trim());
    if (JSON.stringify(phones) !== JSON.stringify(saved.supportPhones)) {
      changes.supportPhones = phones;
    }
    const links = form.links.map((l) => ({ platform: l.platform, url: l.url.trim() }));
    if (JSON.stringify(links) !== JSON.stringify(saved.socialLinks)) {
      changes.socialLinks = links;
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
    const email = form.email.trim();
    if (email !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return "صيغة بريد الدعم غير صحيحة";
    }
    for (const p of form.phones) {
      if (!PHONE_PATTERN.test(toLatinDigits(p).trim())) {
        return `الرقم «${p || "فارغ"}» يجب أن يكون بصيغة +963 ثم 8 إلى 9 أرقام`;
      }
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

  const setPhone = (i: number, v: string) =>
    setForm((f) => (f ? { ...f, phones: f.phones.map((p, j) => (j === i ? v : p)) } : f));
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
                تظهر في صفحة "تواصل معنا" في تطبيقات الزبون والمطعم والكابتن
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
                <div className="space-y-1.5 max-w-md">
                  <Label className="text-xs">بريد الدعم</Label>
                  <Input
                    type="email"
                    dir="ltr"
                    disabled={disabled}
                    value={form.email}
                    placeholder="support@example.com"
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="font-mono text-xs"
                  />
                  <p className="text-xs text-muted-foreground">اتركه فارغاً لإخفائه</p>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs">أرقام الدعم</Label>
                  {form.phones.length === 0 && (
                    <p className="text-muted-foreground">لا توجد أرقام</p>
                  )}
                  {form.phones.map((p, i) => (
                    <div key={i} className="flex items-center gap-2 max-w-md">
                      <Input
                        dir="ltr"
                        disabled={disabled}
                        value={p}
                        placeholder="+963912345678"
                        onChange={(e) => setPhone(i, e.target.value)}
                        className="font-mono text-xs"
                      />
                      {canEdit && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={disabled}
                          aria-label="حذف الرقم"
                          onClick={() =>
                            setForm({ ...form, phones: form.phones.filter((_, j) => j !== i) })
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
                      onClick={() => setForm({ ...form, phones: [...form.phones, "+963"] })}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة رقم</span>
                    </Button>
                  )}
                </div>

                <div className="space-y-2">
                  <Label className="text-xs">روابط التواصل</Label>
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
              ستظهر هذه التغييرات في تطبيقات الزبون والمطعم والكابتن.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 pt-2 text-xs">
            {"supportEmail" in changes && saved && (
              <div className="p-2 rounded-lg border bg-muted/20 space-y-1">
                <p className="text-muted-foreground">بريد الدعم</p>
                <p className="font-mono" dir="ltr">
                  {saved.supportEmail ?? "—"} ← {changes.supportEmail ?? "—"}
                </p>
              </div>
            )}
            {"supportPhones" in changes && saved && (
              <div className="p-2 rounded-lg border bg-muted/20 space-y-1">
                <p className="text-muted-foreground">أرقام الدعم</p>
                <p className="font-mono" dir="ltr">
                  قبل: {saved.supportPhones.join("، ") || "—"}
                </p>
                <p className="font-mono" dir="ltr">
                  بعد: {changes.supportPhones?.join("، ") || "—"}
                </p>
              </div>
            )}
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
