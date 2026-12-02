import React, { useMemo, useState } from "react";
import { PageHeader } from "../components/shared/PageHeader";
import { ErrorState } from "../components/shared/EmptyState";
import { CampaignCostsTable } from "../features/finance/components/CampaignCostsTable";
import { DailyProfitChart } from "../features/finance/components/DailyProfitChart";
import { PlatformProfitCards } from "../features/finance/components/PlatformProfitCards";
import { ProfitBreakdownCard } from "../features/finance/components/ProfitBreakdownCard";
import { ProfitRangeFilter } from "../features/finance/components/ProfitRangeFilter";
import { SettlementsSummaryCard } from "../features/finance/components/SettlementsSummaryCard";
import { usePlatformProfit } from "../features/finance/hooks/useLedger";
import {
  DEFAULT_RANGE_SELECTION,
  isRangeComplete,
  resolveProfitRange,
  type RangeSelection,
} from "../features/finance/profitRange";

export const FinancePage: React.FC = () => {
  const [selection, setSelection] = useState<RangeSelection>(DEFAULT_RANGE_SELECTION);
  const range = useMemo(() => resolveProfitRange(selection), [selection]);
  const rangeReady = isRangeComplete(selection);
  const { data: report, isLoading, isError, error, refetch } = usePlatformProfit(range, rangeReady);

  return (
    <div className="space-y-6">
      <PageHeader
        title="المالية"
        subtitle="كل الأرقام من سجل الحسابات. الطلبات قبل النظام المالي لا تدخل في الحساب"
      />

      <ProfitRangeFilter value={selection} onChange={setSelection} />

      {!rangeReady ? (
        <div className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          اختر تاريخ البداية وتاريخ النهاية لعرض الفترة المخصّصة.
        </div>
      ) : isError ? (
        <ErrorState
          title="تعذّر تحميل ربح المنصة"
          description={error instanceof Error ? error.message : undefined}
          retryLabel="إعادة المحاولة"
          onRetry={() => refetch()}
        />
      ) : isLoading || !report ? (
        <div className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          جارٍ التحميل...
        </div>
      ) : (
        <>
          <PlatformProfitCards report={report} />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <DailyProfitChart daily={report.daily} />
            </div>
            <div className="space-y-6">
              <ProfitBreakdownCard report={report} />
              <SettlementsSummaryCard report={report} />
            </div>
          </div>
        </>
      )}

      {rangeReady && <CampaignCostsTable range={range} />}
    </div>
  );
};
