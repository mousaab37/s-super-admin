import React, { useEffect, useState } from "react";
import { Loader2, Pencil, PauseCircle, PlayCircle, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Badge } from "../../../components/ui/badge";
import { Switch } from "../../../components/ui/switch";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../components/ui/table";
import { formatDate, toDamascusDateInput } from "../../../lib/utils";
import { getUserFullName } from "../../settings/api/platformSettingsApi";
import {
  createException,
  deleteException,
  orderingErrorMessage,
  updateException,
  updateOrderingHours,
  updateOrderingPause,
  type ExceptionInput,
  type ExceptionWindow,
  type OrderingException,
  type OrderingHours,
} from "../api/orderingApi";
import {
  useInvalidateOrdering,
  useOrderingExceptions,
  useOrderingSettings,
  useOrderingStatus,
} from "../hooks/useOrdering";
import { OrderingStatusBadge } from "./OrderingStatusBadge";

interface Props {
  canEdit: boolean;
  userId: string | null;
  onDirtyChange: (dirty: boolean) => void;
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const END_RE = /^(([01]\d|2[0-3]):[0-5]\d|24:00)$/;
const MAX_WINDOWS = 12;

const emptyException = (): ExceptionInput => ({
  title: "",
  message: "",
  start_date: "",
  end_date: "",
  windows: [{ start: "", end: "" }],
  is_active: true,
});

const windowsText = (ws: ExceptionWindow[]) => ws.map((w) => `${w.start}–${w.end}`).join("، ");

export const OrderingSettingsTab: React.FC<Props> = ({ canEdit, userId, onDirtyChange }) => {
  const invalidate = useInvalidateOrdering();
  const statusQ = useOrderingStatus();
  const settingsQ = useOrderingSettings();
  const exceptionsQ = useOrderingExceptions();

  // ---------- الإيقاف الفوري ----------
  const [pauseMessage, setPauseMessage] = useState("");
  const [pauseMsgInit, setPauseMsgInit] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  const [pauseBusy, setPauseBusy] = useState(false);
  const [pausedByName, setPausedByName] = useState<string | null>(null);

  const pause = settingsQ.data?.pause;
  const hours = settingsQ.data?.hours;

  useEffect(() => {
    if (pause && !pauseMsgInit) {
      setPauseMessage(pause.value.message);
      setPauseMsgInit(true);
    }
  }, [pause, pauseMsgInit]);

  const pausedBy = pause?.updatedBy ?? null;
  const pauseActive = pause?.value.active ?? false;
  useEffect(() => {
    let cancelled = false;
    if (pauseActive && pausedBy) {
      getUserFullName(pausedBy).then((n) => !cancelled && setPausedByName(n));
    } else {
      setPausedByName(null);
    }
    return () => {
      cancelled = true;
    };
  }, [pauseActive, pausedBy]);

  const stopOrdering = async () => {
    if (pauseMessage.trim().length < 3) {
      toast.error("اكتب رسالة للزبائن (3 أحرف على الأقل).");
      setConfirmStop(false);
      return;
    }
    setPauseBusy(true);
    try {
      await updateOrderingPause({ active: true, message: pauseMessage.trim() }, userId);
      toast.success("تم إيقاف استقبال الطلبات");
      setConfirmStop(false);
      await invalidate();
    } catch (e) {
      toast.error(orderingErrorMessage(e));
    } finally {
      setPauseBusy(false);
    }
  };

  const resumeOrdering = async () => {
    setPauseBusy(true);
    try {
      await updateOrderingPause(
        { active: false, message: pause?.value.message ?? pauseMessage },
        userId
      );
      toast.success("أُعيد تشغيل استقبال الطلبات");
      await invalidate();
    } catch (e) {
      toast.error(orderingErrorMessage(e));
    } finally {
      setPauseBusy(false);
    }
  };

  // ---------- الساعات اليومية ----------
  const [hoursForm, setHoursForm] = useState<OrderingHours | null>(null);
  const [confirmHours, setConfirmHours] = useState(false);
  const [hoursBusy, setHoursBusy] = useState(false);

  useEffect(() => {
    if (hours && !hoursForm) setHoursForm({ ...hours.value });
  }, [hours, hoursForm]);

  const hoursDirty =
    !!hours &&
    !!hoursForm &&
    (hours.value.enabled !== hoursForm.enabled ||
      hours.value.open !== hoursForm.open ||
      hours.value.close !== hoursForm.close ||
      hours.value.message !== hoursForm.message);

  useEffect(() => {
    onDirtyChange(hoursDirty);
  }, [hoursDirty, onDirtyChange]);

  const openConfirmHours = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hoursForm) return;
    if (!TIME_RE.test(hoursForm.open) || !TIME_RE.test(hoursForm.close)) {
      toast.error("أدخل وقتي الفتح والإغلاق بصيغة صحيحة.");
      return;
    }
    if (hoursForm.message.trim().length < 3) {
      toast.error("اكتب رسالة خارج الساعات (3 أحرف على الأقل).");
      return;
    }
    if (!hoursDirty) {
      toast.info("لا توجد تغييرات");
      return;
    }
    setConfirmHours(true);
  };

  const saveHours = async () => {
    if (!hoursForm) return;
    setHoursBusy(true);
    try {
      await updateOrderingHours({ ...hoursForm, message: hoursForm.message.trim() }, userId);
      toast.success("تم حفظ ساعات الطلب");
      await invalidate();
      setConfirmHours(false);
      setHoursForm(null); // يُعاد ملؤه من الإعدادات الجديدة
    } catch (e) {
      toast.error(orderingErrorMessage(e));
    } finally {
      setHoursBusy(false);
    }
  };

  const hoursSummary = (h: OrderingHours) =>
    h.enabled ? `مفعّل ${h.open} ← ${h.close}` : "غير مفعّل";

  // ---------- الاستثناءات ----------
  const [editing, setEditing] = useState<OrderingException | "new" | null>(null);
  const [exForm, setExForm] = useState<ExceptionInput>(emptyException());
  const [exBusy, setExBusy] = useState(false);
  const [deleting, setDeleting] = useState<OrderingException | null>(null);

  const openExceptionDialog = (ex: OrderingException | "new") => {
    setEditing(ex);
    setExForm(
      ex === "new"
        ? emptyException()
        : {
            title: ex.title,
            message: ex.message,
            start_date: ex.start_date,
            end_date: ex.end_date,
            windows: ex.windows.map((w) => ({ ...w })),
            is_active: ex.is_active,
          }
    );
  };

  const setWindow = (i: number, patch: Partial<ExceptionWindow>) =>
    setExForm((f) => ({
      ...f,
      windows: f.windows.map((w, idx) => (idx === i ? { ...w, ...patch } : w)),
    }));

  const saveException = async (e: React.FormEvent) => {
    e.preventDefault();
    const f = exForm;
    if (f.title.trim().length === 0) return toast.error("اكتب عنوان الاستثناء.");
    if (f.message.trim().length === 0) return toast.error("اكتب رسالة الزبون.");
    if (!f.start_date || !f.end_date) return toast.error("حدّد تاريخ البداية والنهاية.");
    if (f.end_date < f.start_date) return toast.error("تاريخ النهاية يجب ألا يسبق تاريخ البداية.");
    if (f.windows.length < 1 || f.windows.length > MAX_WINDOWS) {
      return toast.error(`عدد الفترات من 1 إلى ${MAX_WINDOWS}.`);
    }
    if (f.windows.some((w) => !TIME_RE.test(w.start) || !END_RE.test(w.end))) {
      return toast.error("أدخل أوقات كل الفترات بصيغة صحيحة.");
    }
    setExBusy(true);
    try {
      const payload: ExceptionInput = {
        ...f,
        title: f.title.trim(),
        message: f.message.trim(),
      };
      if (editing === "new") await createException(payload);
      else if (editing) await updateException(editing.id, payload);
      toast.success("تم حفظ الاستثناء");
      setEditing(null);
      await invalidate();
    } catch (err) {
      toast.error(orderingErrorMessage(err));
    } finally {
      setExBusy(false);
    }
  };

  const toggleActive = async (ex: OrderingException, value: boolean) => {
    try {
      await updateException(ex.id, { is_active: value });
      await invalidate();
    } catch (err) {
      toast.error(orderingErrorMessage(err));
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setExBusy(true);
    try {
      await deleteException(deleting.id);
      toast.success("تم حذف الاستثناء");
      setDeleting(null);
      await invalidate();
    } catch (err) {
      toast.error(orderingErrorMessage(err));
    } finally {
      setExBusy(false);
    }
  };

  const today = toDamascusDateInput(new Date());
  const exceptionBadge = (ex: OrderingException) => {
    if (ex.end_date < today) return <Badge variant="secondary">منتهٍ</Badge>;
    if (ex.start_date <= today && today <= ex.end_date) return <Badge variant="warning">جارٍ الآن</Badge>;
    return null;
  };

  const loading = settingsQ.isLoading;
  if (loading) {
    return (
      <div className="py-8 flex items-center justify-center gap-2 text-muted-foreground text-xs">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>جارٍ تحميل الإعدادات...</span>
      </div>
    );
  }
  if (settingsQ.isError || !pause || !hours) {
    return (
      <div className="p-3.5 rounded-lg border border-destructive/30 bg-destructive/5 text-xs text-destructive flex items-center justify-between gap-2">
        <span>تعذّر تحميل إعدادات الطلبات</span>
        <Button type="button" variant="outline" size="sm" onClick={() => settingsQ.refetch()} className="gap-1.5 text-xs h-7">
          <RefreshCw className="w-3.5 h-3.5" />
          <span>إعادة المحاولة</span>
        </Button>
      </div>
    );
  }

  const status = statusQ.data;

  return (
    <div className="space-y-4">
      {/* الحالة الحالية */}
      {status && <OrderingStatusBadge status={status} detailed />}

      {/* 1. الإيقاف الفوري */}
      <Card className="border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <PauseCircle className="w-5 h-5 text-primary" />
            الإيقاف الفوري
          </CardTitle>
          <CardDescription className="text-xs">
            يوقف استقبال الطلبات الجديدة فوراً، ويبقى التصفح متاحاً. يُحفظ بزره مباشرة.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {pauseActive ? (
            <>
              <div className="p-3 rounded-lg border border-destructive/30 bg-destructive/5 space-y-1">
                <p className="font-semibold text-destructive">الطلبات موقوفة يدوياً</p>
                <p>الرسالة: {pause.value.message}</p>
                <p className="text-muted-foreground">
                  أوقفها {pausedByName ?? "—"} منذ {pause.updatedAt ? formatDate(pause.updatedAt) : "—"}
                </p>
              </div>
              {canEdit && (
                <Button type="button" size="sm" className="gap-1.5 text-xs" onClick={resumeOrdering} disabled={pauseBusy}>
                  <PlayCircle className="w-4 h-4" />
                  <span>{pauseBusy ? "جارٍ التنفيذ..." : "إعادة تشغيل الطلبات"}</span>
                </Button>
              )}
            </>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label className="text-xs">رسالة للزبائن</Label>
                <Input
                  value={pauseMessage}
                  disabled={!canEdit}
                  onChange={(e) => setPauseMessage(e.target.value)}
                  placeholder="توقفنا عن استقبال الطلبات مؤقتاً"
                  className="text-xs"
                />
              </div>
              {canEdit && (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="gap-1.5 text-xs"
                  onClick={() => setConfirmStop(true)}
                  disabled={pauseBusy}
                >
                  <PauseCircle className="w-4 h-4" />
                  <span>إيقاف استقبال الطلبات الآن</span>
                </Button>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* 2. ساعات الطلب اليومية */}
      <form onSubmit={openConfirmHours} noValidate>
        <Card className="border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">ساعات الطلب اليومية</CardTitle>
            <CardDescription className="text-xs">
              خارج هذه الساعات تتوقف المنصة عن استقبال الطلبات تلقائياً.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {hoursForm && (
              <>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={hoursForm.enabled}
                    disabled={!canEdit}
                    onCheckedChange={(v) => setHoursForm({ ...hoursForm, enabled: v })}
                  />
                  <Label className="text-xs">تفعيل ساعات الطلب</Label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">من</Label>
                    <Input
                      type="time"
                      value={hoursForm.open}
                      disabled={!canEdit}
                      onChange={(e) => setHoursForm({ ...hoursForm, open: e.target.value })}
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">إلى</Label>
                    <Input
                      type="time"
                      value={hoursForm.close}
                      disabled={!canEdit}
                      onChange={(e) => setHoursForm({ ...hoursForm, close: e.target.value })}
                      className="font-mono text-xs"
                    />
                  </div>
                </div>
                <p className="text-muted-foreground">
                  إذا كان وقت الإغلاق قبل وقت الفتح، فالإغلاق في اليوم التالي (مثل 08:00 ← 00:00).
                </p>
                <div className="space-y-1.5">
                  <Label className="text-xs">رسالة خارج الساعات</Label>
                  <Input
                    value={hoursForm.message}
                    disabled={!canEdit}
                    onChange={(e) => setHoursForm({ ...hoursForm, message: e.target.value })}
                    className="text-xs"
                  />
                </div>
              </>
            )}
          </CardContent>
        </Card>
        {canEdit && (
          <div className="flex justify-end pt-2">
            <Button type="submit" size="sm" className="gap-1.5 text-xs" disabled={!hoursForm || hoursBusy}>
              <Save className="w-4 h-4" />
              <span>حفظ ساعات الطلب</span>
            </Button>
          </div>
        )}
      </form>

      {/* 3. الاستثناءات */}
      <Card className="border">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-semibold">الاستثناءات بتاريخ</CardTitle>
              <CardDescription className="text-xs mt-0.5">
                فترات إيقاف يومية خلال مدة محددة (رمضان، صيانة، ...).
              </CardDescription>
            </div>
            {canEdit && (
              <Button type="button" size="sm" className="gap-1.5 text-xs" onClick={() => openExceptionDialog("new")}>
                <Plus className="w-4 h-4" />
                <span>إضافة استثناء</span>
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="text-xs">
          {exceptionsQ.isLoading ? (
            <div className="py-6 flex items-center justify-center gap-2 text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جارٍ التحميل...</span>
            </div>
          ) : exceptionsQ.isError ? (
            <div className="flex items-center justify-between gap-2 text-destructive">
              <span>تعذّر تحميل الاستثناءات</span>
              <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => exceptionsQ.refetch()}>
                إعادة المحاولة
              </Button>
            </div>
          ) : (exceptionsQ.data ?? []).length === 0 ? (
            <p className="py-6 text-center text-muted-foreground">لا توجد استثناءات</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-start">العنوان</TableHead>
                  <TableHead className="text-start">الفترة</TableHead>
                  <TableHead className="text-start">فترات الإيقاف اليومية</TableHead>
                  <TableHead className="text-start">الرسالة</TableHead>
                  <TableHead className="text-start">الحالة</TableHead>
                  {canEdit && <TableHead className="text-start">إجراءات</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(exceptionsQ.data ?? []).map((ex) => (
                  <TableRow key={ex.id}>
                    <TableCell className="font-semibold">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span>{ex.title}</span>
                        {exceptionBadge(ex)}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono">
                      {ex.start_date} ← {ex.end_date}
                    </TableCell>
                    <TableCell className="font-mono" dir="ltr">
                      {windowsText(ex.windows)}
                    </TableCell>
                    <TableCell className="max-w-[220px] truncate" title={ex.message}>
                      {ex.message}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={ex.is_active}
                          disabled={!canEdit}
                          onCheckedChange={(v) => toggleActive(ex, v)}
                        />
                        <span>{ex.is_active ? "مفعّل" : "معطّل"}</span>
                      </div>
                    </TableCell>
                    {canEdit && (
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button type="button" variant="ghost" size="iconSm" aria-label="تعديل" onClick={() => openExceptionDialog(ex)}>
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button type="button" variant="ghost" size="iconSm" aria-label="حذف" className="text-destructive" onClick={() => setDeleting(ex)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* تأكيد الإيقاف */}
      <Dialog open={confirmStop} onOpenChange={(o) => !pauseBusy && setConfirmStop(o)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">إيقاف استقبال الطلبات؟</DialogTitle>
            <DialogDescription className="text-xs">
              لن يستطيع أي زبون إنشاء طلب جديد حتى تعيد التشغيل. الرسالة التي سيراها الزبون: «{pauseMessage.trim()}»
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setConfirmStop(false)} disabled={pauseBusy}>
              إلغاء
            </Button>
            <Button type="button" variant="destructive" size="sm" onClick={stopOrdering} disabled={pauseBusy}>
              {pauseBusy ? "جارٍ الإيقاف..." : "إيقاف الطلبات"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* تأكيد الساعات */}
      <Dialog open={confirmHours} onOpenChange={(o) => !hoursBusy && setConfirmHours(o)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">تأكيد تعديل ساعات الطلب</DialogTitle>
            <DialogDescription className="text-xs">ستُحفظ التغييرات التالية.</DialogDescription>
          </DialogHeader>
          {hours && hoursForm && (
            <ul className="space-y-1.5 text-xs">
              <li className="flex items-center justify-between gap-2 p-2 rounded-lg border bg-muted/20">
                <span className="text-muted-foreground">الساعات</span>
                <span className="font-mono font-semibold">
                  {hoursSummary(hours.value)} ← {hoursSummary(hoursForm)}
                </span>
              </li>
              {hours.value.message !== hoursForm.message && (
                <li className="p-2 rounded-lg border bg-muted/20 space-y-0.5">
                  <span className="text-muted-foreground">الرسالة</span>
                  <p>{hours.value.message || "—"}</p>
                  <p className="font-semibold">← {hoursForm.message}</p>
                </li>
              )}
            </ul>
          )}
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setConfirmHours(false)} disabled={hoursBusy}>
              إلغاء
            </Button>
            <Button type="button" size="sm" onClick={saveHours} disabled={hoursBusy}>
              {hoursBusy ? "جارٍ الحفظ..." : "حفظ"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* إضافة / تعديل استثناء */}
      <Dialog open={editing !== null} onOpenChange={(o) => !exBusy && !o && setEditing(null)}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <form onSubmit={saveException} noValidate className="space-y-3 text-xs">
            <DialogHeader>
              <DialogTitle className="text-base font-bold">
                {editing === "new" ? "إضافة استثناء" : "تعديل الاستثناء"}
              </DialogTitle>
              <DialogDescription className="text-xs">
                تتوقف الطلبات في الفترات المحددة كل يوم خلال المدة.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label className="text-xs">العنوان</Label>
              <Input
                value={exForm.title}
                onChange={(e) => setExForm({ ...exForm, title: e.target.value })}
                placeholder="رمضان"
                className="text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">رسالة الزبون</Label>
              <Input
                value={exForm.message}
                onChange={(e) => setExForm({ ...exForm, message: e.target.value })}
                className="text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">من تاريخ</Label>
                <Input
                  type="date"
                  value={exForm.start_date}
                  onChange={(e) => setExForm({ ...exForm, start_date: e.target.value })}
                  className="font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">إلى تاريخ</Label>
                <Input
                  type="date"
                  value={exForm.end_date}
                  onChange={(e) => setExForm({ ...exForm, end_date: e.target.value })}
                  className="font-mono text-xs"
                />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs">فترات الإيقاف اليومية</Label>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => setExForm({ ...exForm, windows: [{ start: "00:00", end: "24:00" }] })}
                  >
                    اليوم كاملاً
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs gap-1"
                    disabled={exForm.windows.length >= MAX_WINDOWS}
                    onClick={() => setExForm({ ...exForm, windows: [...exForm.windows, { start: "", end: "" }] })}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    إضافة فترة
                  </Button>
                </div>
              </div>
              {exForm.windows.map((w, i) => (
                <div key={i} className="flex items-end gap-2">
                  <div className="flex-1 space-y-1">
                    <Label className="text-xs text-muted-foreground">من</Label>
                    <Input
                      type="time"
                      value={w.start}
                      onChange={(e) => setWindow(i, { start: e.target.value })}
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="flex-1 space-y-1">
                    <Label className="text-xs text-muted-foreground">إلى</Label>
                    {w.end === "24:00" ? (
                      <div className="flex items-center gap-1">
                        <Input readOnly value="24:00" className="font-mono text-xs" />
                        <Button type="button" variant="ghost" size="sm" className="h-9 text-xs" onClick={() => setWindow(i, { end: "23:59" })}>
                          تعديل
                        </Button>
                      </div>
                    ) : (
                      <Input
                        type="time"
                        value={w.end}
                        onChange={(e) => setWindow(i, { end: e.target.value })}
                        className="font-mono text-xs"
                      />
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="iconSm"
                    aria-label="حذف الفترة"
                    className="text-destructive mb-0.5"
                    disabled={exForm.windows.length <= 1}
                    onClick={() => setExForm({ ...exForm, windows: exForm.windows.filter((_, idx) => idx !== i) })}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}
              <p className="text-muted-foreground">
                إذا كان «إلى» قبل «من» فالفترة تعبر منتصف الليل. من 1 إلى {MAX_WINDOWS} فترات.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={exForm.is_active} onCheckedChange={(v) => setExForm({ ...exForm, is_active: v })} />
              <Label className="text-xs">مفعّل</Label>
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditing(null)} disabled={exBusy}>
                إلغاء
              </Button>
              <Button type="submit" size="sm" disabled={exBusy}>
                {exBusy ? "جارٍ الحفظ..." : "حفظ"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* تأكيد الحذف */}
      <Dialog open={deleting !== null} onOpenChange={(o) => !exBusy && !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">حذف الاستثناء؟</DialogTitle>
            <DialogDescription className="text-xs">
              سيُحذف الاستثناء «{deleting?.title}» نهائياً.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setDeleting(null)} disabled={exBusy}>
              إلغاء
            </Button>
            <Button type="button" variant="destructive" size="sm" onClick={confirmDelete} disabled={exBusy}>
              {exBusy ? "جارٍ الحذف..." : "حذف"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
