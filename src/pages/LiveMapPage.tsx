import React from "react";
import { PageHeader } from "../components/shared/PageHeader";
import { DriversLiveMap } from "../features/drivers/components/DriversLiveMap";
import { useMockStore } from "../services/mock/mockStore";
import { Badge } from "../components/ui/badge";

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
        title="الخريطة المباشرة للميدان"
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="success">
              <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
              <span>نظام البث الحي المباشر متصل</span>
            </Badge>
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
