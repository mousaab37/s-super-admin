import React, { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Textarea } from "../../../components/ui/textarea";
import { Card, CardContent } from "../../../components/ui/card";
import { cn } from "../../../lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import {
  VERSION_APPS,
  VERSION_PATTERN,
  VERSION_PLATFORMS,
  compareVersions,
  getAppVersions,
  updateAppVersion,
  versionErrorMessage,
  type AppVersion,
  type VersionApp,
  type VersionPlatform,
} from "../api/appVersionsApi";

interface Props {
  canEdit: boolean;
  onDirtyChange: (dirty: boolean) => void;
}

interface RowForm {
  minVersion: string;
  latestVersion: string;
  updateMessage: string;
  storeUrl: string;
}

const rowKey = (app: VersionApp, platform: VersionPlatform) => `${app}:${platform}`;
const appLabel = (app: VersionApp) => VERSION_APPS.find((a) => a.id === app)?.label ?? app;
const platformLabel = (p: VersionPlatform) =>
  VERSION_PLATFORMS.find((x) => x.id === p)?.label ?? p;

const toRow = (v: AppVersion): RowForm => ({
  minVersion: v.minVersion,
  latestVersion: v.latestVersion,
  updateMessage: v.updateMessage,
  storeUrl: v.storeUrl ?? "",
});

const FIELD_NAMES: Record<keyof RowForm, string> = {
  minVersion: "أقل إصدار",
  latestVersion: "أحدث إصدار",
  updateMessage: "رسالة التحديث",
  storeUrl: "رابط المتجر",
};

export const AppVersionsTab: React.FC<Props> = ({ canEdit, onDirtyChange }) => {
  const [saved, setSaved] = useState<Record<string, RowForm> | null>(null);
  const [form, setForm] = useState<Record<string, RowForm> | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [app, setApp] = useState<VersionApp>(VERSION_APPS[0].id);

  /** onlyKeys: صفوف تُعاد ضبط نموذجها من القاعدة؛ بدونها كلها */
  const load = useCallback(async (onlyKeys?: string[]) => {
    setLoading(true);
    setLoadError(false);
    const { data, error } = await getAppVersions();
    if (error) {
      if (onlyKeys) toast.error("تعذّر تحديث الإصدارات بعد الحفظ");
      else {
        setLoadError(true);
        setSaved(null);
        setForm(null);
      }
    } else {
      const fresh: Record<string, RowForm> = {};
      for (const v of data) fresh[rowKey(v.app, v.platform)] = toRow(v);
      setSaved((prev) => {
        if (!onlyKeys || !prev) return fresh;
        const next = { ...prev };
        for (const k of onlyKeys) if (fresh[k]) next[k] = fresh[k];
        return next;
      });
      setForm((prev) => {
        if (!onlyKeys || !prev) return fresh;
        const next = { ...prev };
        for (const k of onlyKeys) if (fresh[k]) next[k] = fresh[k];
        return next;
      });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const changedKeys = (): string[] => {
    if (!saved || !form) return [];
    return Object.keys(form).filter((k) => {
      const a = form[k];
      const b = saved[k];
      return (
        !b ||
        a.minVersion.trim() !== b.minVersion ||
        a.latestVersion.trim() !== b.latestVersion ||
        a.updateMessage.trim() !== b.updateMessage ||
        a.storeUrl.trim() !== b.storeUrl
      );
    });
  };

  const changed = changedKeys();
  const dirty = changed.length > 0;
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  const disabled = !canEdit || loading || loadError || !form;

  const setRow = (k: string, patch: Partial<RowForm>) =>
    setForm((f) => (f ? { ...f, [k]: { ...f[k], ...patch } } : f));

  const validate = (): string | null => {
    if (!form) return "لا بيانات";
    for (const app of VERSION_APPS) {
      for (const pl of VERSION_PLATFORMS) {
        const r = form[rowKey(app.id, pl.id)];
        if (!r) continue;
        const where = `${app.label} · ${pl.label}`;
        const min = r.minVersion.trim();
        const latest = r.latestVersion.trim();
        if (!VERSION_PATTERN.test(min)) return `${where}: صيغة أقل إصدار غير صحيحة (مثل 1.2.0)`;
        if (!VERSION_PATTERN.test(latest)) return `${where}: صيغة أحدث إصدار غير صحيحة (مثل 1.2.0)`;
        if (compareVersions(min, latest) > 0) {
          return `${where}: أقل إصدار لا يمكن أن يكون أكبر من أحدث إصدار`;
        }
        if (r.updateMessage.trim() === "") return `${where}: رسالة التحديث مطلوبة`;
        const url = r.storeUrl.trim();
        if (url !== "" && !/^https?:\/\//i.test(url)) {
          return `${where}: رابط المتجر يجب أن يبدأ بـ http:// أو https://`;
        }
      }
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
      // show the app the error is about, since only one app is visible at a time
      const bad = VERSION_APPS.find((a) => err.startsWith(a.label));
      if (bad) setApp(bad.id);
      toast.error(err);
      return;
    }
    if (!dirty) {
      toast.info("لا توجد تغييرات");
      return;
    }
    setConfirmOpen(true);
  };

  const confirmLines: { key: string; text: string }[] = [];
  if (confirmOpen && saved && form) {
    for (const k of changed) {
      const [app, platform] = k.split(":") as [VersionApp, VersionPlatform];
      for (const f of Object.keys(FIELD_NAMES) as (keyof RowForm)[]) {
        const before = saved[k]?.[f] ?? "";
        const after = form[k][f].trim();
        if (before !== after) {
          confirmLines.push({
            key: `${k}:${f}`,
            text: `${appLabel(app)} · ${platformLabel(platform)}: ${FIELD_NAMES[f]} ${before || "—"} ← ${after || "—"}`,
          });
        }
      }
    }
  }

  const handleConfirm = async () => {
    if (!form || !saved) return;
    setIsSaving(true);
    try {
      const okKeys: string[] = [];
      const failedNames: string[] = [];
      let firstError: any = null;
      for (const k of changed) {
        const [app, platform] = k.split(":") as [VersionApp, VersionPlatform];
        const r = form[k];
        const { error } = await updateAppVersion(app, platform, {
          minVersion: r.minVersion.trim(),
          latestVersion: r.latestVersion.trim(),
          updateMessage: r.updateMessage.trim(),
          storeUrl: r.storeUrl.trim() === "" ? null : r.storeUrl.trim(),
        });
        if (error) {
          failedNames.push(`${appLabel(app)} · ${platformLabel(platform)}`);
          firstError ??= error;
        } else {
          okKeys.push(k);
        }
      }
      if (failedNames.length === 0) {
        toast.success("تم حفظ إصدارات التطبيقات");
      } else {
        toast.error(`فشل حفظ: ${failedNames.join("، ")}. ${versionErrorMessage(firstError)}`);
      }
      setConfirmOpen(false);
      if (okKeys.length > 0) await load(okKeys);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {/* تطبيق واحد في كل مرة بدل عرض الستة معاً */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="التطبيق">
        {VERSION_APPS.map((a) => {
          const appDirty = changed.some((k) => k.startsWith(`${a.id}:`));
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => setApp(a.id)}
              aria-pressed={app === a.id}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
                app === a.id
                  ? "border-primary bg-primary-light text-primary"
                  : "border-border text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              {a.label}
              {appDirty && (
                <span className="h-2 w-2 rounded-full bg-warning" aria-label="تغييرات غير محفوظة" />
              )}
            </button>
          );
        })}
      </div>

      <p className="text-sm text-muted-foreground">
        من يملك إصداراً أقدم من «أقل إصدار» يُجبَر على التحديث، ومن هو دون «أحدث إصدار» يُقترح عليه فقط.
      </p>

      {loadError && (
        <div className="p-3 rounded-lg border border-destructive/30 bg-destructive/5 text-sm text-destructive flex items-center justify-between gap-2">
          <span>تعذّر تحميل الإصدارات</span>
          <Button type="button" variant="outline" size="sm" onClick={() => load()} className="gap-1.5 h-8">
            <RefreshCw className="w-4 h-4" />
            <span>إعادة المحاولة</span>
          </Button>
        </div>
      )}

      {loading && !form ? (
        <div className="py-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>جارٍ التحميل...</span>
        </div>
      ) : (
        form &&
        VERSION_PLATFORMS.map((pl) => {
          const k = rowKey(app, pl.id);
          const r = form[k];
          if (!r) return null;
          return (
            <Card key={k} className="border">
              <CardContent className="space-y-4 p-5">
                <h3 className="text-base font-semibold">{pl.label}</h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor={`${k}-min`}>أقل إصدار</Label>
                    <Input
                      id={`${k}-min`}
                      dir="ltr"
                      disabled={disabled}
                      value={r.minVersion}
                      placeholder="1.0.0"
                      onChange={(e) => setRow(k, { minVersion: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`${k}-latest`}>أحدث إصدار</Label>
                    <Input
                      id={`${k}-latest`}
                      dir="ltr"
                      disabled={disabled}
                      value={r.latestVersion}
                      placeholder="1.0.0"
                      onChange={(e) => setRow(k, { latestVersion: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`${k}-url`}>رابط المتجر</Label>
                    <Input
                      id={`${k}-url`}
                      dir="ltr"
                      disabled={disabled}
                      value={r.storeUrl}
                      placeholder="https://"
                      onChange={(e) => setRow(k, { storeUrl: e.target.value })}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`${k}-msg`}>رسالة التحديث</Label>
                  <Textarea
                    id={`${k}-msg`}
                    rows={2}
                    disabled={disabled}
                    value={r.updateMessage}
                    onChange={(e) => setRow(k, { updateMessage: e.target.value })}
                  />
                </div>
              </CardContent>
            </Card>
          );
        })
      )}

      {canEdit && (
        <div className="flex justify-end pt-2">
          <Button type="submit" className="gap-1.5" disabled={disabled}>
            <Save className="w-4 h-4" />
            <span>حفظ الإصدارات</span>
          </Button>
        </div>
      )}

      <Dialog open={confirmOpen} onOpenChange={(o) => !isSaving && setConfirmOpen(o)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">تأكيد تعديل «إصدارات التطبيقات»</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              تسري التغييرات فور الحفظ على كل مستخدمي التطبيقات.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 pt-2 text-xs">
            <ul className="space-y-1.5 max-h-72 overflow-y-auto">
              {confirmLines.map((l) => (
                <li key={l.key} className="p-2 rounded-lg border bg-muted/20 break-words">
                  {l.text}
                </li>
              ))}
            </ul>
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
