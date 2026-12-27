import React from "react";
import { Loader2 } from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { DriversLiveMap } from "../features/drivers/components/DriversLiveMap";
import { useDriverPositions } from "../features/drivers/api/driversApi";
import { damascusTime, trackingKind, useNow } from "../features/drivers/utils/tracking";

export const LiveMapPage: React.FC = () => {
  const q = useDriverPositions();
  // يبقي إعادة رسم الصفحة والخريطة كل 5 ثوانٍ كما كانت
  useNow();
  const drivers = q.data ?? [];

  const kinds = drivers.map((d) => ({ d, kind: trackingKind(d) }));
  const onlineCount = kinds.filter((x) => x.d.isOnline).length;
  const busyCount = kinds.filter((x) => x.d.isOnline && x.d.activeOrderId).length;
  const availableCount = kinds.filter((x) => x.d.isOnline && !x.d.activeOrderId).length;
  const staleCount = kinds.filter((x) => x.kind === "stale").length;
  const offlineCount = kinds.filter((x) => !x.d.isOnline).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="الخريطة المباشرة"
        actions={
          <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
            {q.isFetching && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-label="جارٍ التحديث" />}
            <span>
              آخر تحديث: {q.dataUpdatedAt ? damascusTime(q.dataUpdatedAt) : "—"}
            </span>
          </div>
        }
      />

      <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
        <span className="text-foreground font-medium">متصل {onlineCount}</span>
        {" · "}
        <span className="text-foreground font-medium">في طلب {busyCount}</span>
        {" · "}
        <span className="text-foreground font-medium">متاح {availableCount}</span>
        {" · "}
        <span className="text-foreground font-medium">موقع قديم {staleCount}</span>
        {" · "}
        <span>غير متصل {offlineCount}</span>
      </p>

      <DriversLiveMap
        drivers={drivers}
        isLoading={q.isLoading}
        isError={q.isError}
        errorMessage={q.error instanceof Error ? q.error.message : undefined}
        onRetry={() => q.refetch()}
      />
    </div>
  );
};
