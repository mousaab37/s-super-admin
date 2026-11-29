import React from "react";
import { PageHeader } from "../components/shared/PageHeader";
import { DriversLiveMap } from "../features/drivers/components/DriversLiveMap";
import { useMockStore } from "../services/mock/mockStore";

export const LiveMapPage: React.FC = () => {
  const { drivers } = useMockStore();

  const onlineCount = drivers.filter((d) => d.isOnline).length;
  const onDeliveryCount = drivers.filter((d) => d.currentStatus === "on_delivery").length;
  const availableCount = drivers.filter((d) => d.currentStatus === "available").length;
  const offlineCount = drivers.filter((d) => !d.isOnline).length;

  return (
    <div className="space-y-6">
      {/* Top Page Header */}
      <PageHeader
        title="الخريطة المباشرة للميدان (Live GPS)"
        subtitle="متابعة كباتن التوصيل والطلبات الجارية لحظياً عبر نظام التتبع المباشر GPS في دير الزور وسوريا."
        actions={
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-semibold border border-emerald-500/20">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>نظام البث الحي المباشر متصل</span>
            </div>
          </div>
        }
      />

      {/* Fleet summary line */}
      <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
        <span className="text-foreground font-medium">متصل {onlineCount}</span>
        {" · "}
        <span className="text-foreground font-medium">في مهمة {onDeliveryCount}</span>
        {" · "}
        <span className="text-foreground font-medium">متاح {availableCount}</span>
        {" · "}
        <span>غير متصل {offlineCount}</span>
      </p>

      {/* Full Live GPS Map Component */}
      <div className="rounded-lg border bg-card p-1">
        <DriversLiveMap />
      </div>
    </div>
  );
};
