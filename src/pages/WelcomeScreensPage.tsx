import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Pencil, Plus, RefreshCw, Smartphone, Trash2, X } from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { SearchInput } from "../components/shared/SearchInput";
import { ConfirmDialog } from "../components/shared/ConfirmDialog";
import { ImageUploadField } from "../components/shared/ImageUploadField";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Card, CardContent } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Switch } from "../components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { uploadOfferImage } from "../lib/storage/imageUpload";
import { formatDamascusDate, formatTime, matchesSearch } from "../lib/utils";
import { useCan } from "../lib/roles";
import {
  TargetPicker,
  TARGET_KIND_LABELS,
  useTargetOptions,
  type TargetKind,
} from "../features/promotions/components/TargetPicker";
import {
  createWelcomeScreen,
  deleteWelcomeScreen,
  setWelcomeScreenActive,
  updateWelcomeScreen,
  type WelcomeActionType,
  type WelcomeScreen,
  type WelcomeShowMode,
} from "../features/welcome/api/welcomeScreensApi";
import { useWelcomeScreens, WELCOME_SCREENS_KEY } from "../features/welcome/hooks/useWelcomeScreens";

const SHOW_MODE_LABELS: Record<WelcomeShowMode, string> = {
  once: "مرة واحدة",
  daily: "مرة في اليوم",
  every_open: "عند كل فتح",
};

/** ISO -> "YYYY-MM-DDTHH:mm" بتوقيت دمشق (لحقل datetime-local) */
function isoToDamascusLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Damascus",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}`;
}

/** "YYYY-MM-DDTHH:mm" بتوقيت دمشق -> ISO */
function damascusLocalToIso(value: string): string | null {
  if (!value) return null;
  const d = new Date(`${value}:00+03:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

type ScreenStatus = "live" | "scheduled" | "ended" | "disabled";

function screenStatus(s: WelcomeScreen): ScreenStatus {
  if (!s.isActive) return "disabled";
  const now = Date.now();
  if (s.startAt && new Date(s.startAt).getTime() > now) return "scheduled";
  if (s.endAt && new Date(s.endAt).getTime() <= now) return "ended";
  return "live";
}

const STATUS_BADGE: Record<ScreenStatus, { label: string; variant: "success" | "info" | "secondary" | "warning" }> = {
  live: { label: "تعرض الآن", variant: "success" },
  scheduled: { label: "مجدولة", variant: "info" },
  ended: { label: "منتهية", variant: "warning" },
  disabled: { label: "معطّلة", variant: "secondary" },
};

const fmtDateTime = (iso: string) => `${formatDamascusDate(iso)} ${formatTime(iso)}`;

const targetIdOf = (s: WelcomeScreen): string => {
  switch (s.actionType) {
    case "restaurant":
      return s.restaurantId ?? "";
    case "category":
      return s.categoryId ?? "";
    case "coupon":
      return s.couponId ?? "";
    case "platform_offer":
      return s.platformOfferId ?? "";
    default:
      return "";
  }
};

export const WelcomeScreensPage: React.FC = () => {
  const qc = useQueryClient();
  const canCreate = useCan("banners.create");
  const canEdit = useCan("banners.edit");
  const canDelete = useCan("banners.delete");
  const { data, isLoading, isError, refetch, isFetching } = useWelcomeScreens();
  const screens = data ?? [];
  const [search, setSearch] = useState("");

  const restaurantsQ = useTargetOptions("restaurant");
  const categoriesQ = useTargetOptions("category");
  const couponsQ = useTargetOptions("coupon");
  const platformQ = useTargetOptions("platform_offer");

  const actionLabel = (s: WelcomeScreen): string => {
    if (s.actionType === "close") return "إغلاق فقط";
    const lists: Record<TargetKind, { id: string; label: string }[] | undefined> = {
      restaurant: restaurantsQ.data,
      category: categoriesQ.data,
      coupon: couponsQ.data,
      platform_offer: platformQ.data,
    };
    const name = lists[s.actionType]?.find((o) => o.id === targetIdOf(s))?.label ?? "غير معروف";
    return `${TARGET_KIND_LABELS[s.actionType]}: ${name}`;
  };

  const visibleScreens = screens.filter((s) => matchesSearch(search, s.title, s.buttonText, actionLabel(s)));

  /** undefined = مغلقة، null = إضافة، غير ذلك = تعديل */
  const [editing, setEditing] = useState<WelcomeScreen | null | undefined>(undefined);
  const [title, setTitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [hasButton, setHasButton] = useState(true);
  const [buttonText, setButtonText] = useState("");
  const [actionType, setActionType] = useState<WelcomeActionType>("close");
  const [targetId, setTargetId] = useState("");
  const [showMode, setShowMode] = useState<WelcomeShowMode>("once");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [priority, setPriority] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [deleting, setDeleting] = useState<WelcomeScreen | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = () => qc.invalidateQueries({ queryKey: WELCOME_SCREENS_KEY });

  const openAdd = () => {
    setTitle("");
    setImageUrl("");
    setImageFile(null);
    setHasButton(true);
    setButtonText("");
    setActionType("close");
    setTargetId("");
    setShowMode("once");
    setStartAt("");
    setEndAt("");
    setPriority("0");
    setIsActive(true);
    setEditing(null);
  };

  const openEdit = (s: WelcomeScreen) => {
    setTitle(s.title);
    setImageUrl(s.imageUrl);
    setImageFile(null);
    setHasButton(s.buttonText !== null);
    setButtonText(s.buttonText ?? "");
    setActionType(s.actionType);
    setTargetId(targetIdOf(s));
    setShowMode(s.showMode);
    setStartAt(isoToDamascusLocal(s.startAt));
    setEndAt(isoToDamascusLocal(s.endAt));
    setPriority(String(s.priority));
    setIsActive(s.isActive);
    setEditing(s);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || editing === undefined) return;
    const trimmedTitle = title.trim();
    if (!trimmedTitle || trimmedTitle.length > 80) {
      toast.error("الاسم الداخلي مطلوب (80 حرفاً كحد أقصى)");
      return;
    }
    if (!imageUrl) {
      toast.error("الصورة إجبارية");
      return;
    }
    const btn = buttonText.trim();
    if (hasButton && (btn.length < 1 || btn.length > 30)) {
      toast.error("نص الزر مطلوب (30 حرفاً كحد أقصى)");
      return;
    }
    const finalAction: WelcomeActionType = hasButton ? actionType : "close";
    if (finalAction !== "close" && !targetId) {
      toast.error("اختر وجهة الزر");
      return;
    }
    const prio = Number(priority);
    if (priority.trim() === "" || !Number.isInteger(prio)) {
      toast.error("الأولوية: أدخل عدداً صحيحاً");
      return;
    }
    const startIso = damascusLocalToIso(startAt);
    const endIso = damascusLocalToIso(endAt);
    if (startIso && endIso && new Date(endIso) <= new Date(startIso)) {
      toast.error("تحقق من الوجهة والتواريخ (النهاية بعد البداية)");
      return;
    }

    setBusy(true);
    try {
      let finalImage = imageUrl;
      if (imageFile) {
        const up = await uploadOfferImage(imageFile, "welcome");
        finalImage = up.url;
      }
      const input = {
        title: trimmedTitle,
        imageUrl: finalImage,
        buttonText: hasButton ? btn : null,
        actionType: finalAction,
        targetId: finalAction === "close" ? null : targetId,
        showMode,
        priority: prio,
        isActive,
        startAt: startIso,
        endAt: endIso,
      };
      if (editing === null) {
        await createWelcomeScreen(input);
        toast.success("تمت إضافة شاشة الترحيب");
      } else {
        await updateWelcomeScreen(editing.id, input);
        toast.success("تم حفظ التعديل");
      }
      setEditing(undefined);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّرت العملية");
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (s: WelcomeScreen, next: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      await setWelcomeScreenActive(s.id, next);
      toast.success(next ? "تم تفعيل الشاشة" : "تم تعطيل الشاشة");
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّرت العملية");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting || busy) return;
    setBusy(true);
    try {
      await deleteWelcomeScreen(deleting.id);
      toast.success("تم حذف الشاشة");
      setDeleting(null);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر الحذف");
    } finally {
      setBusy(false);
    }
  };

  const actionOptions: WelcomeActionType[] = ["close", "restaurant", "category", "coupon", "platform_offer"];

  return (
    <div className="space-y-6">
      <PageHeader
        title="شاشة الترحيب"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching} className="text-xs gap-1.5">
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </Button>
            {canCreate && (
              <Button onClick={openAdd} size="sm" className="text-xs gap-1.5 bg-primary hover:bg-primary/90 text-white">
                <Plus className="w-4 h-4" />
                <span>إضافة شاشة ترحيب</span>
              </Button>
            )}
          </div>
        }
      />

      <p className="text-xs text-muted-foreground">
        يعرض التطبيق شاشة واحدة عند الفتح: المفعّلة ضمن فترتها، والأعلى أولوية ثم الأحدث. وعدد مرات الظهور
        (مرة واحدة، أو يومياً، أو عند كل فتح) يتتبعه التطبيق على جهاز الزبون.
      </p>

      {screens.length > 0 && (
        <SearchInput value={search} onChange={setSearch} placeholder="بحث بالاسم أو الزر أو الوجهة..." />
      )}

      {isLoading ? (
        <div className="py-16 text-center text-xs text-muted-foreground animate-pulse motion-reduce:animate-none border rounded-lg bg-card">
          جارٍ تحميل شاشات الترحيب...
        </div>
      ) : isError ? (
        <Card className="p-8 text-center border-dashed">
          <h4 className="text-sm font-semibold text-destructive">تعذّر تحميل شاشات الترحيب</h4>
          <Button onClick={() => refetch()} size="sm" variant="outline" className="mt-4 gap-1.5 text-xs">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>إعادة المحاولة</span>
          </Button>
        </Card>
      ) : screens.length === 0 ? (
        <Card className="p-8 text-center border-dashed">
          <Smartphone className="w-10 h-10 mx-auto text-muted-foreground/50 mb-3" />
          <h4 className="text-sm font-semibold">لا شاشات ترحيب بعد</h4>
          {canCreate && (
            <Button onClick={openAdd} size="sm" className="mt-4 gap-1.5 text-xs bg-primary text-white">
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة شاشة ترحيب</span>
            </Button>
          )}
        </Card>
      ) : visibleScreens.length === 0 ? (
        <Card className="p-8 text-center border-dashed text-sm text-muted-foreground">لا نتائج</Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleScreens.map((s) => {
            const st = screenStatus(s);
            const badge = STATUS_BADGE[st];
            return (
              <Card key={s.id} className={`overflow-hidden flex flex-col ${st === "live" ? "" : "opacity-80"}`}>
                <div className="relative aspect-[16/9] w-full bg-muted overflow-hidden">
                  <img src={s.imageUrl} alt={s.title} className="w-full h-full object-cover" />
                  <div className="absolute top-2.5 start-2.5">
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </div>
                </div>
                <CardContent className="p-3.5 flex-1 flex flex-col gap-3 text-xs">
                  <h4 className="text-sm font-bold line-clamp-1">{s.title}</h4>
                  <div className="space-y-1 text-muted-foreground">
                    <p>الزر: {s.buttonText ?? "بلا زر"}</p>
                    <p>الوجهة: {actionLabel(s)}</p>
                    <p>الظهور: {SHOW_MODE_LABELS[s.showMode]}</p>
                    <p>
                      الفترة: {s.startAt ? fmtDateTime(s.startAt) : "بلا بداية"} - {s.endAt ? fmtDateTime(s.endAt) : "بلا نهاية"}
                    </p>
                    <p>الأولوية: {s.priority}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t mt-auto">
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={s.isActive}
                        onCheckedChange={(v) => handleToggle(s, v)}
                        disabled={!canEdit || busy}
                        id={`ws-${s.id}`}
                      />
                      <Label htmlFor={`ws-${s.id}`} className="text-xs cursor-pointer text-muted-foreground">
                        {s.isActive ? "مفعّلة" : "معطّلة"}
                      </Label>
                    </div>
                    <div className="flex items-center gap-1">
                      {canEdit && (
                        <Button variant="ghost" size="iconSm" onClick={() => openEdit(s)} title="تعديل">
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          variant="ghost"
                          size="iconSm"
                          onClick={() => setDeleting(s)}
                          title="حذف"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={editing !== undefined} onOpenChange={(o) => !o && !busy && setEditing(undefined)}>
        <DialogContent className="max-w-2xl rounded-lg max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleSave}>
            <DialogHeader>
              <DialogTitle className="text-base font-bold">
                {editing ? "تعديل شاشة الترحيب" : "إضافة شاشة ترحيب"}
              </DialogTitle>
              <DialogDescription className="text-xs">
                الاسم الداخلي للمدير فقط ولا يظهر في التطبيق.
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px] gap-5 py-4 text-xs">
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ws-title" className="text-xs font-semibold">
                    الاسم الداخلي <span className="text-destructive">*</span>
                  </Label>
                  <Input id="ws-title" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} className="text-xs" />
                </div>

                <ImageUploadField
                  label="صورة الشاشة (إلزامية)"
                  currentImageUrl={imageUrl}
                  onImageSelected={(file, previewUrl) => {
                    setImageFile(file);
                    setImageUrl(previewUrl);
                  }}
                  onImageRemoved={() => {
                    setImageFile(null);
                    setImageUrl("");
                  }}
                  maxSizeMb={2}
                />

                <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                  <Label htmlFor="ws-nobtn" className="text-xs font-semibold cursor-pointer">بلا زر</Label>
                  <Switch id="ws-nobtn" checked={!hasButton} onCheckedChange={(v) => setHasButton(!v)} />
                </div>

                {hasButton && (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="ws-btn" className="text-xs font-semibold">نص الزر</Label>
                      <Input id="ws-btn" value={buttonText} maxLength={30} onChange={(e) => setButtonText(e.target.value)} className="text-xs" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">عند الضغط</Label>
                      <Select
                        value={actionType}
                        onValueChange={(v) => {
                          setActionType(v as WelcomeActionType);
                          setTargetId("");
                        }}
                      >
                        <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {actionOptions.map((a) => (
                            <SelectItem key={a} value={a} className="text-xs">
                              {a === "close" ? "إغلاق فقط" : TARGET_KIND_LABELS[a]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {actionType !== "close" && (
                      <TargetPicker kind={actionType} value={targetId} onChange={setTargetId} />
                    )}
                  </>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">كم مرة تظهر للزبون نفسه</Label>
                  <Select value={showMode} onValueChange={(v) => setShowMode(v as WelcomeShowMode)}>
                    <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {(Object.keys(SHOW_MODE_LABELS) as WelcomeShowMode[]).map((m) => (
                        <SelectItem key={m} value={m} className="text-xs">{SHOW_MODE_LABELS[m]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="ws-from" className="text-xs font-semibold">من (دمشق، اختياري)</Label>
                    <Input id="ws-from" type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} className="text-xs" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ws-to" className="text-xs font-semibold">إلى (دمشق، اختياري)</Label>
                    <Input id="ws-to" type="datetime-local" value={endAt} onChange={(e) => setEndAt(e.target.value)} className="text-xs" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ws-prio" className="text-xs font-semibold">الأولوية (الأعلى تظهر أولاً)</Label>
                  <Input id="ws-prio" type="number" value={priority} onChange={(e) => setPriority(e.target.value)} className="text-xs" />
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                  <Label htmlFor="ws-active" className="text-xs font-semibold cursor-pointer">تفعيل الشاشة</Label>
                  <Switch id="ws-active" checked={isActive} onCheckedChange={setIsActive} />
                </div>
              </div>

              {/* معاينة */}
              <div className="flex justify-center">
                <div className="w-[160px] h-[300px] rounded-[24px] border-4 border-foreground/80 bg-black relative overflow-hidden flex flex-col">
                  <div className="absolute top-2 end-2 z-10 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center">
                    <X className="w-3 h-3" />
                  </div>
                  <div className="flex-1 bg-muted flex items-center justify-center overflow-hidden">
                    {imageUrl ? (
                      <img src={imageUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[10px] text-muted-foreground">لا صورة</span>
                    )}
                  </div>
                  {hasButton && (
                    <div className="p-2 bg-black">
                      <div className="rounded-md bg-primary text-white text-[11px] text-center py-1.5 truncate">
                        {buttonText || "نص الزر"}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditing(undefined)} disabled={busy} className="text-xs">
                إلغاء
              </Button>
              <Button type="submit" size="sm" disabled={busy} className="text-xs bg-primary hover:bg-primary/90 text-white gap-1.5">
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {editing ? "حفظ التعديلات" : "إضافة"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="حذف شاشة الترحيب"
        description={`هل أنت متأكد من حذف "${deleting?.title ?? ""}" نهائياً؟`}
        confirmLabel="نعم، حذف"
        cancelLabel="إلغاء"
        variant="destructive"
      />
    </div>
  );
};
