import React, { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import {
  Bell,
  Send,
  Users,
  Store,
  Bike,
  Smartphone,
  Sparkles,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
  Volume2,
  VolumeX,
  Loader2,
  ShieldAlert,
  RefreshCw,
} from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Badge } from "../../../components/ui/badge";
import { FilterBar } from "../../../components/shared/FilterBar";
import { ConfirmDialog } from "../../../components/shared/ConfirmDialog";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../../../components/ui/card";
import { Label } from "../../../components/ui/label";
import { Input } from "../../../components/ui/input";
import { Textarea } from "../../../components/ui/textarea";
import { useNotificationsStore } from "../../../store/notificationsStore";
import { useAuthStore } from "../../../store/authStore";
import { isSuperAdmin } from "../../../lib/roles";
import { formatDate, formatTime } from "../../../lib/utils";
import {
  getCampaigns,
  sendPushNotification,
  type DbAudience,
  type NotificationCampaign,
} from "../../notifications/api/notificationsApi";
import type { TargetApp } from "../../../types";

const TITLE_MAX = 100;
const BODY_MAX = 500;

const UI_TO_DB: Record<TargetApp, DbAudience> = {
  all: "all",
  client: "customer",
  restaurant: "vendor",
  delivery: "driver",
};

const DB_TO_UI: Record<NotificationCampaign["audience"], TargetApp> = {
  all: "all",
  customer: "client",
  vendor: "restaurant",
  driver: "delivery",
  users: "all",
};

const APP_LABELS: Record<TargetApp, string> = {
  all: "جميع التطبيقات (الزبائن، المطاعم، والكباتن)",
  client: "تطبيق الزبون",
  restaurant: "تطبيق المطعم",
  delivery: "تطبيق الكابتن والتوصيل",
};

type AudienceFilter = "all_filter" | "all" | "customer" | "vendor" | "driver";

export const NotificationsDashboardTab: React.FC = () => {
  const { playOrderAlertChime, isSoundMuted, toggleSoundMute } = useNotificationsStore();
  const { user } = useAuthStore();
  const canSend = isSuperAdmin(user);

  const [campaigns, setCampaigns] = useState<NotificationCampaign[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const [filterApp, setFilterApp] = useState<AudienceFilter>("all_filter");

  // Form states
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetApp, setTargetApp] = useState<TargetApp>("all");
  const [isSending, setIsSending] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const loadCampaigns = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError(false);
    try {
      setCampaigns(await getCampaigns());
    } catch (err) {
      console.warn("Failed to load notification campaigns:", err);
      setHistoryError(true);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    // الدعم لا يملك قراءة الجدول، فلا نستدعيه أصلاً
    if (canSend) loadCampaigns();
  }, [canSend, loadCampaigns]);

  const trimmedTitle = title.trim();
  const trimmedBody = description.trim();
  const isFormValid =
    trimmedTitle.length > 0 &&
    trimmedTitle.length <= TITLE_MAX &&
    trimmedBody.length > 0 &&
    trimmedBody.length <= BODY_MAX;

  const handleSendNotification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) {
      toast.error("إرسال الإشعارات للمشرف العام فقط");
      return;
    }
    if (!trimmedTitle || trimmedTitle.length > TITLE_MAX) {
      toast.error("العنوان مطلوب (حتى 100 حرف)");
      return;
    }
    if (!trimmedBody || trimmedBody.length > BODY_MAX) {
      toast.error("النص مطلوب (حتى 500 حرف)");
      return;
    }
    setIsConfirmOpen(true);
  };

  const doSend = async () => {
    setIsSending(true);
    try {
      const res = await sendPushNotification({
        audience: UI_TO_DB[targetApp],
        title: trimmedTitle,
        body: trimmedBody,
      });

      if (res.target_devices === 0) {
        toast.info("لا توجد أجهزة مسجّلة لهذا الجمهور");
      } else {
        toast.success(
          `أُرسل إلى ${res.sent} جهاز من ${res.target_devices} (${res.failed} فشل)`
        );
      }

      setTitle("");
      setDescription("");
      setIsConfirmOpen(false);
      loadCampaigns();
    } catch (err: any) {
      setIsConfirmOpen(false);
      toast.error(err?.message || "تعذّر إرسال الإشعار");
    } finally {
      setIsSending(false);
    }
  };

  const handleResend = (record: NotificationCampaign) => {
    setTitle(record.title);
    setDescription(record.body);
    setTargetApp(DB_TO_UI[record.audience] ?? "all");
    toast.info("تم ملء بيانات الإشعار لإعادة الإرسال أو التعديل.");
  };

  const filteredHistory = campaigns.filter((h) => {
    if (filterApp === "all_filter") return true;
    return h.audience === filterApp;
  });

  const getStatusBadge = (c: NotificationCampaign) => {
    if (c.status === "done") {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-mono">
          <CheckCircle2 className="w-3 h-3" />
          <span>تم</span>
        </span>
      );
    }
    if (c.status === "failed") {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] text-rose-600 dark:text-rose-400">
          <XCircle className="w-3 h-3" />
          <span>فشل{c.error ? `: ${c.error}` : ""}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-400">
        <Loader2 className="w-3 h-3 animate-spin" />
        <span>جارٍ</span>
      </span>
    );
  };

  const getTargetAppBadge = (audience: NotificationCampaign["audience"]) => {
    switch (DB_TO_UI[audience]) {
      case "client":
        return (
          <Badge className="bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/30 gap-1 text-[11px]">
            <Smartphone className="w-3 h-3" />
            <span>تطبيق الزبون</span>
          </Badge>
        );
      case "restaurant":
        return (
          <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 gap-1 text-[11px]">
            <Store className="w-3 h-3" />
            <span>تطبيق المطعم</span>
          </Badge>
        );
      case "delivery":
        return (
          <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 gap-1 text-[11px]">
            <Bike className="w-3 h-3" />
            <span>تطبيق الكابتن</span>
          </Badge>
        );
      case "all":
      default:
        return (
          <Badge className="bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/30 gap-1 text-[11px]">
            <Users className="w-3 h-3" />
            <span>كافة التطبيقات معاً</span>
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl bg-gradient-to-r from-blue-500/10 via-indigo-500/5 to-transparent border border-blue-500/20">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-blue-500" />
            <h2 className="text-base font-bold text-foreground">
              مركز بث الإشعارات المباشرة (Push Notifications Hub)
            </h2>
            <Badge variant="outline" className="text-xs bg-blue-500/10 text-blue-600 border-blue-500/30">
              3 تطبيقات متصلة
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            أرسل إشعارات مخصصة وفورية إلى تطبيقات سومبز الثلاثة: تطبيق الزبون، تطبيق المطعم، وتطبيق الكابتن والتوصيل، أو لجميعها بضغطة زر واحدة.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={toggleSoundMute}
            className="text-xs gap-1.5"
            title={isSoundMuted ? "تشغيل صوت التنبيهات" : "كتم صوت التنبيهات"}
          >
            {isSoundMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-500" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-500" />}
            <span>صوت البث: {isSoundMuted ? "مكتوم" : "مفعل"}</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={playOrderAlertChime}
            className="text-xs gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>تجربة النغمة</span>
          </Button>
        </div>
      </div>

      {/* Push Notification Compose Card */}
      <Card className="border shadow-xs">
        <CardHeader className="pb-3 border-b">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Send className="w-4 h-4 text-primary" />
                <span>إنشاء وإرسال إشعار فوري جديد</span>
              </CardTitle>
              <CardDescription className="text-xs">
                حدد التطبيق المستهدف واكتب محتوى الإشعار ليتم إرساله في اللحظة نفسها للأجهزة.
              </CardDescription>
            </CardHeader>

            <CardContent className="pt-4">
              {!canSend && (
                <div className="mb-4 p-3 rounded-lg border border-amber-200 bg-amber-50/50 dark:border-amber-900/40 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600" />
                  <span className="font-semibold">إرسال الإشعارات للمشرف العام فقط</span>
                </div>
              )}
              <form onSubmit={handleSendNotification} className="space-y-4 text-xs">
                <fieldset disabled={!canSend || isSending} className="space-y-4 border-0 p-0 m-0 min-w-0">
                {/* 1. Target App Selector - 4 distinct clickable choices */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">
                    اختر التطبيق المستهدف للإشعار <span className="text-destructive">*</span>
                  </Label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {/* All Apps */}
                    <button
                      type="button"
                      onClick={() => setTargetApp("all")}
                      className={`p-3 rounded-xl border text-start transition-all flex flex-col justify-between gap-2 ${
                        targetApp === "all"
                          ? "border-orange-500 bg-orange-500/10 text-orange-700 dark:text-orange-300 ring-2 ring-orange-500/20"
                          : "border-border hover:border-border/80 bg-card text-muted-foreground"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <Users className="w-4 h-4 text-orange-500" />
                        <span className={`w-2 h-2 rounded-full ${targetApp === "all" ? "bg-orange-500" : "bg-transparent"}`} />
                      </div>
                      <div>
                        <p className="font-bold text-xs text-foreground">الكل معاً</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">3 تطبيقات دفعة واحدة</p>
                      </div>
                    </button>

                    {/* Client App */}
                    <button
                      type="button"
                      onClick={() => setTargetApp("client")}
                      className={`p-3 rounded-xl border text-start transition-all flex flex-col justify-between gap-2 ${
                        targetApp === "client"
                          ? "border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-300 ring-2 ring-sky-500/20"
                          : "border-border hover:border-border/80 bg-card text-muted-foreground"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <Smartphone className="w-4 h-4 text-sky-500" />
                        <span className={`w-2 h-2 rounded-full ${targetApp === "client" ? "bg-sky-500" : "bg-transparent"}`} />
                      </div>
                      <div>
                        <p className="font-bold text-xs text-foreground">تطبيق الزبون</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">عملاء التوصيل</p>
                      </div>
                    </button>

                    {/* Restaurant App */}
                    <button
                      type="button"
                      onClick={() => setTargetApp("restaurant")}
                      className={`p-3 rounded-xl border text-start transition-all flex flex-col justify-between gap-2 ${
                        targetApp === "restaurant"
                          ? "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300 ring-2 ring-amber-500/20"
                          : "border-border hover:border-border/80 bg-card text-muted-foreground"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <Store className="w-4 h-4 text-amber-500" />
                        <span className={`w-2 h-2 rounded-full ${targetApp === "restaurant" ? "bg-amber-500" : "bg-transparent"}`} />
                      </div>
                      <div>
                        <p className="font-bold text-xs text-foreground">تطبيق المطعم</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">أصحاب المطاعم</p>
                      </div>
                    </button>

                    {/* Delivery App */}
                    <button
                      type="button"
                      onClick={() => setTargetApp("delivery")}
                      className={`p-3 rounded-xl border text-start transition-all flex flex-col justify-between gap-2 ${
                        targetApp === "delivery"
                          ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20"
                          : "border-border hover:border-border/80 bg-card text-muted-foreground"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <Bike className="w-4 h-4 text-emerald-500" />
                        <span className={`w-2 h-2 rounded-full ${targetApp === "delivery" ? "bg-emerald-500" : "bg-transparent"}`} />
                      </div>
                      <div>
                        <p className="font-bold text-xs text-foreground">تطبيق الكابتن</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">سائقي التوصيل</p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* 2. Notification Title */}
                <div className="space-y-1.5">
                  <Label htmlFor="notif-title" className="text-xs font-semibold">
                    عنوان الإشعار (Title) <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="notif-title"
                    placeholder="مثال: خصم 25% على كافة طلبات العشاء الليلة!"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    className="text-xs"
                  />
                  <div className="flex justify-end text-[10px] text-muted-foreground">
                    <span className={`font-mono ${title.length > TITLE_MAX ? "text-destructive" : ""}`}>
                      {title.length}/{TITLE_MAX}
                    </span>
                  </div>
                </div>

                {/* 3. Notification Description */}
                <div className="space-y-1.5">
                  <Label htmlFor="notif-desc" className="text-xs font-semibold">
                    نص ومحتوى الإشعار (Description / Message) <span className="text-destructive">*</span>
                  </Label>
                  <Textarea
                    id="notif-desc"
                    placeholder="اكتب رسالة الإشعار التوضيحية التي ستظهر على شاشة الهاتف..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                    rows={3}
                    className="text-xs resize-none"
                  />
                  <div className="flex justify-between items-center text-[10px] text-muted-foreground">
                    <span>يُنصح بأن تكون الرسالة مختصرة ومباشرة</span>
                    <span className={`font-mono ${description.length > BODY_MAX ? "text-destructive" : ""}`}>
                      {description.length}/{BODY_MAX}
                    </span>
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] text-muted-foreground font-semibold">قوالب ونصوص جاهزة سريعة:</span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setTitle("عرض غداء مميز: توصيل مجاني الآن!");
                        setDescription("اطلب وجبتك المفضلة من أرقى المطاعم واستمتع بتوصيل مجاني فوري.");
                        setTargetApp("client");
                      }}
                      className="px-2.5 py-1 rounded-lg border bg-muted/40 hover:bg-muted text-[11px] text-foreground transition-colors"
                    >
                      توصيل مجاني (للزبائن)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTitle("طلب عالي في منطقتك: مكافأة إضافية للكباتن");
                        setDescription("عدد الطلبات مرتفع الآن، افتح التطبيق واستقبل الطلبات لتحقيق أعلى دخل.");
                        setTargetApp("delivery");
                      }}
                      className="px-2.5 py-1 rounded-lg border bg-muted/40 hover:bg-muted text-[11px] text-foreground transition-colors"
                    >
                      مكافأة كباتن (للتوصيل)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTitle("تذكير: فتح استلام الطلبات المسائية");
                        setDescription("يرجى التأكد من تشغيل التابلت واستعداد المطبخ لاستقبال طلبات العشاء.");
                        setTargetApp("restaurant");
                      }}
                      className="px-2.5 py-1 rounded-lg border bg-muted/40 hover:bg-muted text-[11px] text-foreground transition-colors"
                    >
                      تنبيه للمطاعم
                    </button>
                  </div>
                </div>

                {/* Submit Button */}
                <div className="pt-2">
                  <Button
                    type="submit"
                    disabled={isSending || !canSend || !isFormValid}
                    className="w-full text-xs gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 shadow-sm"
                  >
                    {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    <span>
                      {isSending ? "جارٍ إرسال الإشعار..." : "بث وإرسال الإشعار الفوري الآن"}
                    </span>
                  </Button>
                </div>
                </fieldset>
              </form>
            </CardContent>
          </Card>

      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => !isSending && setIsConfirmOpen(false)}
        onConfirm={doSend}
        isLoading={isSending}
        variant="default"
        title="تأكيد إرسال الإشعار"
        description={`سيُرسل إلى ${APP_LABELS[targetApp]}. متابعة؟`}
        confirmLabel="إرسال"
        cancelLabel="إلغاء"
      />

      {/* Bottom Section: Campaigns History */}
      <Card className="border shadow-xs">
        <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Clock className="w-4 h-4 text-muted-foreground" />
              <span>سجل الحملات ({campaigns.length})</span>
            </CardTitle>
            <CardDescription className="text-xs">
              الحملات المرسلة عبر المنصة بالأعداد الفعلية من الخادم.
            </CardDescription>
          </div>

          {canSend && (
            <FilterBar<AudienceFilter>
              value={filterApp}
              onChange={setFilterApp}
              size="sm"
              options={[
                { id: "all_filter", label: "الكل", count: campaigns.length },
                {
                  id: "all",
                  label: "كافة التطبيقات",
                  count: campaigns.filter((h) => h.audience === "all").length,
                },
                {
                  id: "customer",
                  label: "الزبائن",
                  count: campaigns.filter((h) => h.audience === "customer").length,
                },
                {
                  id: "vendor",
                  label: "المطاعم",
                  count: campaigns.filter((h) => h.audience === "vendor").length,
                },
                {
                  id: "driver",
                  label: "الكباتن",
                  count: campaigns.filter((h) => h.audience === "driver").length,
                },
              ]}
            />
          )}
        </CardHeader>

        <CardContent>
          {!canSend ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              السجل متاح للمشرف العام فقط
            </div>
          ) : historyLoading && campaigns.length === 0 ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جارٍ تحميل السجل...</span>
            </div>
          ) : historyError ? (
            <div className="py-12 flex flex-col items-center gap-3 text-xs text-muted-foreground">
              <span>تعذّر تحميل سجل الحملات</span>
              <Button variant="outline" size="sm" onClick={loadCampaigns} className="gap-1.5 text-xs">
                <RefreshCw className="w-3.5 h-3.5" />
                <span>إعادة المحاولة</span>
              </Button>
            </div>
          ) : filteredHistory.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              لا توجد حملات بعد
            </div>
          ) : (
            <div className="divide-y text-xs">
              {filteredHistory.map((item) => (
                <div
                  key={item.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-muted/30 px-2 rounded-xl transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-foreground text-xs">{item.title}</span>
                      {getTargetAppBadge(item.audience)}
                      {getStatusBadge(item)}
                    </div>
                    <p className="text-muted-foreground text-xs leading-relaxed max-w-2xl">
                      {item.body}
                    </p>
                    <p className="text-[10px] text-muted-foreground font-mono">
                      المستخدمون: {item.target_users ?? 0} · أُرسل: {item.sent_count ?? 0} /{" "}
                      {item.target_devices ?? 0} جهاز · فشل: {item.failed_count ?? 0}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0">
                    <div className="text-start sm:text-end text-[11px] text-muted-foreground font-mono">
                      <p>{formatDate(item.created_at)}</p>
                      <p>{formatTime(item.created_at)}</p>
                    </div>

                    <Button
                      variant="ghost"
                      size="iconSm"
                      onClick={() => handleResend(item)}
                      title="إعادة استخدام الإشعار"
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
